import { getSql } from "./db/sql";

/**
 * Eventos de produto, gravados na tabela `events` (ver supabase/migrations/20261202000000_anual_eventos.sql).
 * Base do funil e da retenção no /admin/metrics.
 *
 * - scan: análise grátis concluída (URL testada)
 * - scan_error: análise grátis que falhou (props.code diz o motivo)
 * - result_view: o visitante rolou até o fim do resultado (viu o diagnóstico completo)
 * - prompt_copy: copiou o prompt de correção grátis
 * - unlock_click: clicou em "Desbloquear prompts" (paywall)
 * - checkout_start: abriu o checkout (props: plan, method, cycle)
 * - audit_run: auditoria completa de uma conta (props: trigger manual/scheduled, pages, ms)
 */
export const EVENT_NAMES = ["scan", "scan_error", "result_view", "prompt_copy", "unlock_click", "checkout_start", "audit_run"] as const;
export type EventName = (typeof EVENT_NAMES)[number];
/** Eventos que o navegador pode mandar por POST /api/events. */
export const CLIENT_EVENTS: EventName[] = ["result_view", "prompt_copy", "unlock_click"];

export interface EventInput {
  visitorId?: string | null;
  accountId?: string | null;
  host?: string | null;
  props?: Record<string, unknown>;
}

export interface StoredEvent extends Required<Omit<EventInput, "props">> {
  name: EventName;
  props: Record<string, unknown>;
  createdAt: Date;
}

/** Sem banco (dev e testes), os eventos ficam aqui. */
const memory: StoredEvent[] = [];
export const memoryEvents = () => memory;

const clean = (v: string | null | undefined, max: number) => (v ? v.slice(0, max) : null);

/** Grava um evento. Nunca lança: métrica não pode derrubar a requisição do usuário. */
export async function track(name: EventName, input: EventInput = {}): Promise<void> {
  const row = {
    name,
    visitorId: clean(input.visitorId, 64),
    accountId: input.accountId ?? null,
    host: clean(input.host, 253),
    props: input.props ?? {},
    createdAt: new Date(),
  };
  const sql = getSql();
  if (!sql) {
    memory.push(row);
    if (memory.length > 5_000) memory.splice(0, memory.length - 5_000);
    return;
  }
  try {
    await sql`
      insert into events (name, visitor_id, account_id, host, props)
      values (${row.name}, ${row.visitorId}, ${row.accountId}, ${row.host}, ${sql.json(row.props as never)})`;
  } catch (err) {
    console.error(`[events] falha ao gravar ${name}`, err);
  }
}
