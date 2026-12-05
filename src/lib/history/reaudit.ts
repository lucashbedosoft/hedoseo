import type { SupabaseClient } from "@supabase/supabase-js";
import { runAudit } from "../audit";
import { isPaidPlan, PLAN_RANK, PLANS, type PaidPlanId } from "../billing/plans";
import { buildAlertEmail, sendEmail } from "../email";
import { compareAudits, shouldAlert } from "./compare";
import { latestAudit, saveAudit, type SiteRow } from "./save";

/** Um site entra na reauditoria quando a última auditoria tem 7 dias ou mais. */
export const REAUDIT_INTERVAL_DAYS = 7;

export interface ReauditResult {
  siteId: string;
  url: string;
  ok: boolean;
  score?: number;
  alerted?: boolean;
  error?: string;
}

/**
 * Melhor plano em vigor de cada conta cujo plano inclui a reauditoria semanal (PLANS[plan].limits.weeklyReaudit;
 * accounts.id é o mesmo id do usuário do login). Quem cai para o Grátis sai da fila sozinho e volta
 * quando assinar de novo, sem perder o histórico. Desligar a opção num plano em plans.ts tira esse plano da fila.
 */
export async function paidPlans(db: SupabaseClient, now = new Date()): Promise<Map<string, PaidPlanId>> {
  const { data, error } = await db
    .from("subscriptions")
    .select("account_id, plan")
    .neq("status", "pending")
    .gt("current_period_end", now.toISOString());
  if (error) throw new Error(`Falha ao listar assinaturas: ${error.message}`);
  const best = new Map<string, PaidPlanId>();
  for (const r of (data ?? []) as { account_id: string; plan: string }[]) {
    if (!isPaidPlan(r.plan) || !PLANS[r.plan].limits.weeklyReaudit) continue;
    const cur = best.get(r.account_id);
    if (!cur || PLAN_RANK[r.plan] > PLAN_RANK[cur]) best.set(r.account_id, r.plan);
  }
  return best;
}

/**
 * Sites de assinantes com reauditoria ligada e vencidos, os mais antigos primeiro.
 * Cada conta entra com no máximo maxSitesPerMonth sites do plano (os cadastrados primeiro): o usuário
 * consegue criar linhas em "sites" direto pela API do Supabase, e sem o teto um só assinante lotaria a fila.
 */
export async function dueSites(db: SupabaseClient, limit: number, now = new Date()): Promise<SiteRow[]> {
  const plans = await paidPlans(db, now);
  if (plans.size === 0) return [];
  const cutoff = now.getTime() - REAUDIT_INTERVAL_DAYS * 86_400_000;
  const perUser = await Promise.all(
    [...plans].map(async ([userId, plan]) => {
      const { data, error } = await db
        .from("sites")
        .select("*")
        .eq("user_id", userId)
        .eq("weekly_enabled", true)
        .order("created_at", { ascending: true })
        .limit(PLANS[plan].limits.maxSitesPerMonth);
      if (error) throw new Error(`Falha ao listar sites: ${error.message}`);
      return (data ?? []) as SiteRow[];
    }),
  );
  const lastAudit = (s: SiteRow) => (s.last_audited_at ? Date.parse(s.last_audited_at) : 0);
  return perUser
    .flat()
    .filter((s) => lastAudit(s) <= cutoff)
    .sort((a, b) => lastAudit(a) - lastAudit(b))
    .slice(0, limit);
}

/** Reaudita um site, salva no histórico e manda alerta se piorou. */
export async function reauditSite(db: SupabaseClient, site: SiteRow, appUrl: string): Promise<ReauditResult> {
  try {
    // Compara só com a última reauditoria: a manual usa o limite de páginas do plano e daria alerta falso.
    const [latest, previous] = await Promise.all([latestAudit(db, site.id), latestAudit(db, site.id, "scheduled")]);
    // mantém o idioma da última auditoria do site (feita em /painel ou em /en/dashboard)
    const lang = latest?.report.lang === "en" ? "en" : "pt";
    // Sem PageSpeed: a consulta ao Google é a parte mais lenta e o cron precisa caber em 300 s.
    const report = await runAudit(site.url, { pageSpeed: false }, {}, lang);
    await saveAudit(db, { userId: site.user_id, siteId: site.id, report, trigger: "scheduled" });

    let alerted = false;
    if (site.email_alerts && previous) {
      const comparison = compareAudits(previous.report, report);
      if (shouldAlert(comparison)) {
        const { data } = await db.auth.admin.getUserById(site.user_id);
        const to = data.user?.email;
        if (to) {
          const email = buildAlertEmail({
            siteUrl: site.url,
            comparison,
            historyUrl: `${appUrl.replace(/\/$/, "")}${lang === "en" ? "/en/dashboard" : "/painel"}/sites/${site.id}`,
            lang,
          });
          alerted = await sendEmail({ to, ...email });
        }
      }
    }
    return { siteId: site.id, url: site.url, ok: true, score: report.score, alerted };
  } catch (err) {
    // Site fora do ar: marca como auditado para não travar a fila. [SUPOSIÇÃO]
    // Não salvamos auditoria vazia; o usuário vê a data da última que deu certo.
    await db.from("sites").update({ last_audited_at: new Date().toISOString() }).eq("id", site.id);
    return { siteId: site.id, url: site.url, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Roda sites em paralelo (limitado) até acabar a fila ou o orçamento de tempo. */
export async function runReauditBatch(
  db: SupabaseClient,
  opts: { appUrl: string; maxSites: number; concurrency: number; budgetMs: number },
): Promise<ReauditResult[]> {
  const started = Date.now();
  const queue = await dueSites(db, opts.maxSites);
  const results: ReauditResult[] = [];
  // Cada auditoria leva até ~45s; só começa uma nova se ainda cabe no orçamento.
  const PER_AUDIT_MS = 50_000;
  async function worker() {
    while (queue.length && Date.now() - started + PER_AUDIT_MS < opts.budgetMs) {
      const site = queue.shift()!;
      results.push(await reauditSite(db, site, opts.appUrl));
    }
  }
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  return results;
}
