import "server-only";
import { cashMetrics, feeRatesFromEnv, funnel, subscriptionMetrics, WINDOW_DAYS, type PaymentRow, type SubRow } from "./compute";
import { metricsSql } from "./sql";
import { recentLeads } from "../leads-store";

/** Lê o banco e monta tudo que o painel mostra. Lança se o banco não responder. */
export async function loadMetrics(now = new Date()) {
  const sql = metricsSql();
  if (!sql) throw new Error("DATABASE_URL não configurada");
  const since = new Date(now.getTime() - WINDOW_DAYS * 86_400_000);

  const [events, newPaying, subs, monthPayments, leads] = await Promise.all([
    // Tabela do funil: se a migração ainda não rodou, o painel mostra zero e avisa, sem cair.
    sql<{ event: string; n: number }[]>`
      select event, count(*)::int as n from hedoseo_funnel_events where created_at > ${since} group by event`.then(
      (rows) => ({ ok: true as const, rows }),
      () => ({ ok: false as const, rows: [] as { event: string; n: number }[] }),
    ),
    sql<{ n: number }[]>`
      select count(*)::int as n from (
        select account_id, min(approved_at) as first_paid from payments where approved_at is not null group by account_id
      ) t where first_paid > ${since}`,
    sql<{ account_id: string; plan: SubRow["plan"]; billing_interval: SubRow["interval"]; status: SubRow["status"]; current_period_end: Date | null }[]>`
      select account_id, plan, billing_interval, status, current_period_end from subscriptions where status <> 'pending'`,
    sql<{ method: PaymentRow["method"]; amount_brl: string }[]>`
      select method, amount_brl from payments
      where status = 'approved' and approved_at >= (date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')`,
    recentLeads(50),
  ]);

  const count = (e: string) => events.rows.find((r) => r.event === e)?.n ?? 0;
  const fees = feeRatesFromEnv();
  return {
    generatedAt: now,
    eventsTableReady: events.ok,
    fees,
    funnel: funnel({
      audits: count("audit_free") + count("audit"),
      unlockClicks: count("unlock_click"),
      checkoutClicks: count("checkout_click"),
      newPaying: newPaying[0]?.n ?? 0,
    }),
    leads,
    auditsFree: count("audit_free"),
    auditsLogged: count("audit"),
    subscriptions: subscriptionMetrics(
      subs.map((s) => ({ accountId: s.account_id, plan: s.plan, interval: s.billing_interval, status: s.status, currentPeriodEnd: s.current_period_end })),
      now,
    ),
    cash: cashMetrics(monthPayments.map((p) => ({ method: p.method, amountBRL: Number(p.amount_brl) })), fees),
  };
}

export type Metrics = Awaited<ReturnType<typeof loadMetrics>>;
