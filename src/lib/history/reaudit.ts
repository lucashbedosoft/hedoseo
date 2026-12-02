import type { SupabaseClient } from "@supabase/supabase-js";
import { runAudit } from "../audit";
import type { CrawlOptions } from "../crawler/types";
import { track } from "../events";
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
 * Sites com reauditoria ligada e vencidos, os mais antigos primeiro.
 * O monitoramento semanal é do Pro: só entram sites de contas com plano pago (`payingUserIds`).
 * Sem a lista (undefined), não filtra por plano (uso em testes e scripts).
 */
export async function dueSites(
  db: SupabaseClient,
  limit: number,
  now = new Date(),
  payingUserIds?: string[],
): Promise<SiteRow[]> {
  if (payingUserIds && payingUserIds.length === 0) return [];
  const cutoff = new Date(now.getTime() - REAUDIT_INTERVAL_DAYS * 86_400_000).toISOString();
  let query = db.from("sites").select("*").eq("weekly_enabled", true);
  // [SUPOSIÇÃO] até alguns milhares de assinantes a lista cabe no filtro; acima disso, trocar por uma view
  if (payingUserIds) query = query.in("user_id", payingUserIds);
  const { data, error } = await query
    .or(`last_audited_at.is.null,last_audited_at.lte.${cutoff}`)
    .order("last_audited_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  if (error) throw new Error(`Falha ao listar sites: ${error.message}`);
  return (data ?? []) as SiteRow[];
}

/** Reaudita um site, salva no histórico e manda alerta se piorou. */
export async function reauditSite(
  db: SupabaseClient,
  site: SiteRow,
  appUrl: string,
  opts: { crawl?: Partial<CrawlOptions> } = {},
): Promise<ReauditResult> {
  try {
    const previous = await latestAudit(db, site.id);
    const started = Date.now();
    // mantém o idioma da última auditoria do site (feita em /painel ou em /en/dashboard)
    const lang = previous?.report.lang === "en" ? "en" : "pt";
    const report = await runAudit(site.url, opts.crawl, {}, lang);
    await saveAudit(db, { userId: site.user_id, siteId: site.id, report, trigger: "scheduled" });
    await track("audit_run", {
      accountId: site.user_id,
      host: new URL(site.url).hostname,
      props: { trigger: "scheduled", pages: report.pagesCrawled, ms: Date.now() - started, score: report.score },
    });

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
  opts: {
    appUrl: string;
    maxSites: number;
    concurrency: number;
    budgetMs: number;
    /** contas com plano pago; os demais sites não são reauditados */
    payingUserIds?: string[];
    crawl?: Partial<CrawlOptions>;
  },
): Promise<ReauditResult[]> {
  const started = Date.now();
  const queue = await dueSites(db, opts.maxSites, new Date(), opts.payingUserIds);
  const results: ReauditResult[] = [];
  // Cada auditoria leva até ~45s; só começa uma nova se ainda cabe no orçamento.
  const PER_AUDIT_MS = 50_000;
  async function worker() {
    while (queue.length && Date.now() - started + PER_AUDIT_MS < opts.budgetMs) {
      const site = queue.shift()!;
      results.push(await reauditSite(db, site, opts.appUrl, { crawl: opts.crawl }));
    }
  }
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  return results;
}
