import type { SupabaseClient } from "@supabase/supabase-js";
import { runAudit } from "../audit";
import { isPaidPlan, PLANS } from "../billing/plans";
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
 * Contas com plano em vigor cujo plano inclui a reauditoria semanal (PLANS[plan].limits.weeklyReaudit;
 * accounts.id é o mesmo id do usuário do login). Quem cai para o Grátis sai da fila sozinho e volta
 * quando assinar de novo, sem perder o histórico. Desligar a opção num plano em plans.ts tira esse plano da fila.
 */
export async function paidUserIds(db: SupabaseClient, now = new Date()): Promise<string[]> {
  const { data, error } = await db
    .from("subscriptions")
    .select("account_id, plan")
    .neq("status", "pending")
    .gt("current_period_end", now.toISOString());
  if (error) throw new Error(`Falha ao listar assinaturas: ${error.message}`);
  const rows = (data ?? []) as { account_id: string; plan: string }[];
  return [...new Set(rows.filter((r) => isPaidPlan(r.plan) && PLANS[r.plan].limits.weeklyReaudit).map((r) => r.account_id))];
}

/** Sites de assinantes com reauditoria ligada e vencidos, os mais antigos primeiro. */
export async function dueSites(db: SupabaseClient, limit: number, now = new Date()): Promise<SiteRow[]> {
  const paid = await paidUserIds(db, now);
  if (paid.length === 0) return [];
  const cutoff = new Date(now.getTime() - REAUDIT_INTERVAL_DAYS * 86_400_000).toISOString();
  const { data, error } = await db
    .from("sites")
    .select("*")
    .eq("weekly_enabled", true)
    .in("user_id", paid)
    .or(`last_audited_at.is.null,last_audited_at.lte.${cutoff}`)
    .order("last_audited_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  if (error) throw new Error(`Falha ao listar sites: ${error.message}`);
  return (data ?? []) as SiteRow[];
}

/** Reaudita um site, salva no histórico e manda alerta se piorou. */
export async function reauditSite(db: SupabaseClient, site: SiteRow, appUrl: string): Promise<ReauditResult> {
  try {
    const previous = await latestAudit(db, site.id);
    // mantém o idioma da última auditoria do site (feita em /painel ou em /en/dashboard)
    const lang = previous?.report.lang === "en" ? "en" : "pt";
    const report = await runAudit(site.url, {}, {}, lang);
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
