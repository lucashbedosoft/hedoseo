import "server-only";
import { sendEmail } from "./email";
import { buildLeadEmail, type LeadSummary } from "./leads";
import { metricsSql } from "./metrics/sql";

export interface LeadRow {
  email: string;
  url: string | null;
  lang: string;
  score: number | null;
  emailed_at: Date | null;
  created_at: Date;
}

/**
 * Grava o contato e, se houver resumo confiável e e-mail configurado, manda o relatório.
 * Nunca lança: se o banco ou o e-mail falharem, a pessoa segue para o cadastro do mesmo jeito.
 */
export async function saveLead(input: { email: string; url: string | null; lang: "pt" | "en"; summary: LeadSummary | null }): Promise<{ saved: boolean; emailed: boolean }> {
  const sql = metricsSql();
  if (!sql) {
    console.info(JSON.stringify({ event: "lead", email: input.email, url: input.url, at: new Date().toISOString() }));
    return { saved: false, emailed: false };
  }
  const s = input.summary;
  try {
    const recent = await sql`
      select 1 from hedoseo_leads where email = ${input.email} and emailed_at > now() - interval '1 day' limit 1`;
    const [row] = await sql<{ id: number }[]>`
      insert into hedoseo_leads (email, url, lang, score, summary)
      values (${input.email}, ${s?.url ?? input.url}, ${input.lang}, ${s?.score ?? null}, ${s ? sql.json(JSON.parse(JSON.stringify(s))) : null})
      returning id`;

    // Um e-mail por endereço por dia, no máximo: evita usar o formulário para lotar a caixa de alguém.
    if (!s || recent.length > 0) return { saved: true, emailed: false };
    const appUrl = (process.env.APP_URL ?? "https://hedoseo.com.br").replace(/\/$/, "");
    const msg = buildLeadEmail(s, appUrl);
    const emailed = await Promise.race([
      sendEmail({ to: input.email, ...msg }).catch(() => false),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 4_000)),
    ]);
    if (emailed) await sql`update hedoseo_leads set emailed_at = now() where id = ${row.id}`;
    return { saved: true, emailed };
  } catch (err) {
    console.error("[leads] não gravado", err instanceof Error ? err.message : err);
    return { saved: false, emailed: false };
  }
}

/** Últimos contatos para o painel /admin/metrics. */
export async function recentLeads(limit = 50): Promise<{ ok: boolean; rows: LeadRow[]; last30: number }> {
  const sql = metricsSql();
  if (!sql) return { ok: false, rows: [], last30: 0 };
  try {
    const [rows, [c]] = await Promise.all([
      sql<LeadRow[]>`select email, url, lang, score, emailed_at, created_at from hedoseo_leads order by created_at desc limit ${limit}`,
      sql<{ n: number }[]>`select count(distinct email)::int as n from hedoseo_leads where created_at > now() - interval '30 days'`,
    ]);
    return { ok: true, rows, last30: c?.n ?? 0 };
  } catch {
    return { ok: false, rows: [], last30: 0 };
  }
}
