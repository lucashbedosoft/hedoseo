import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeInputUrl } from "../crawler/url";
import type { AuditReport } from "../report-types";
import { countBySeverity } from "./compare";

export type AuditTrigger = "manual" | "scheduled";

export interface SiteRow {
  id: string;
  user_id: string;
  url: string;
  weekly_enabled: boolean;
  email_alerts: boolean;
  created_at: string;
  last_audited_at: string | null;
}

export interface AuditRow {
  id: string;
  site_id: string;
  user_id: string;
  trigger: AuditTrigger;
  score: number;
  pages_crawled: number;
  critical_count: number;
  warning_count: number;
  notice_count: number;
  report: AuditReport;
  share_token?: string | null;
  shared_at?: string | null;
  created_at: string;
}

/** Chave do site: origem normalizada ("https://exemplo.com.br/"), uma por usuário. */
export function siteKey(input: string): string {
  const u = normalizeInputUrl(input);
  return `${u.protocol}//${u.host.toLowerCase()}/`;
}

/** Garante que o site existe para o usuário e devolve o id. */
export async function upsertSite(db: SupabaseClient, userId: string, url: string): Promise<string> {
  const { data, error } = await db
    .from("sites")
    .upsert({ user_id: userId, url: siteKey(url) }, { onConflict: "user_id,url" })
    .select("id")
    .single();
  if (error) throw new Error(`Falha ao salvar site: ${error.message}`);
  return data.id as string;
}

/** Salva uma auditoria no histórico do site e atualiza last_audited_at. */
export async function saveAudit(
  db: SupabaseClient,
  params: { userId: string; siteId: string; report: AuditReport; trigger: AuditTrigger },
): Promise<string> {
  const { userId, siteId, report, trigger } = params;
  const counts = countBySeverity(report.issues);
  const { data, error } = await db
    .from("audits")
    .insert({
      site_id: siteId,
      user_id: userId,
      trigger,
      score: report.score,
      pages_crawled: report.pagesCrawled,
      critical_count: counts.critical,
      warning_count: counts.warning,
      notice_count: counts.notice,
      report,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Falha ao salvar auditoria: ${error.message}`);
  await db.from("sites").update({ last_audited_at: report.scannedAt }).eq("id", siteId);
  return data.id as string;
}

/** Auditoria mais recente de um site (para comparar com a nova); com `trigger`, só desse tipo. */
export async function latestAudit(db: SupabaseClient, siteId: string, trigger?: AuditTrigger): Promise<AuditRow | null> {
  let q = db.from("audits").select("*").eq("site_id", siteId);
  if (trigger) q = q.eq("trigger", trigger);
  const { data, error } = await q
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler histórico: ${error.message}`);
  return (data as AuditRow) ?? null;
}
