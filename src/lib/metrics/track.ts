import "server-only";
import { metricsSql } from "./sql";

export const FUNNEL_EVENTS = ["audit_free", "audit", "lead", "unlock_click", "checkout_click"] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

/**
 * Registra um passo do funil. Nunca lança e nunca atrasa mais que 1,5 s: se o banco estiver
 * fora, sem a tabela ou lento, o evento se perde e a auditoria ou o checkout seguem normalmente.
 */
export async function track(event: FunnelEvent, meta: Record<string, string> = {}): Promise<void> {
  const sql = metricsSql();
  if (!sql) return;
  try {
    await Promise.race([
      sql`insert into hedoseo_funnel_events (event, meta) values (${event}, ${sql.json(meta)})`,
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch (err) {
    console.error(`[metrics] evento ${event} não registrado`, err instanceof Error ? err.message : err);
  }
}
