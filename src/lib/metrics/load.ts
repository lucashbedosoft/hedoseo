import "server-only";
import { getMemoryBillingStore } from "@/lib/billing";
import { getSql } from "@/lib/db/sql";
import { memoryEvents } from "@/lib/events";
import {
  funnelFromEvents,
  monthRangeSP,
  RETENTION_WINDOW_DAYS,
  type AccountActivity,
  type CostKind,
  type CostRow,
  type FunnelCounts,
  type PaymentRow,
  type SubRow,
} from "./compute";

const DAY = 24 * 3600_000;

/** Tudo o que o /admin/metrics precisa, lido de uma vez. */
export interface MetricsData {
  source: "postgres" | "memory";
  subs: SubRow[];
  payments: PaymentRow[];
  costs: CostRow[];
  funnel: { today: FunnelCounts; d7: FunnelCounts; d30: FunnelCounts };
  activity: AccountActivity[];
  /** auditorias completas e páginas rastreadas no mês escolhido */
  usage: { audits: number; pages: number };
}

export interface LoadRanges {
  now: Date;
  today: Date;
  month: string;
}

/** Custos lançados em desenvolvimento (sem banco). */
const memoryCosts: CostRow[] = [];
let memoryCostId = 0;

export async function loadMetrics(r: LoadRanges): Promise<MetricsData> {
  const sql = getSql();
  return sql ? loadPostgres(sql, r) : loadMemory(r);
}

type Sql = NonNullable<ReturnType<typeof getSql>>;

async function loadPostgres(sql: Sql, r: LoadRanges): Promise<MetricsData> {
  const { from: monthFrom, to: monthTo } = monthRangeSP(r.month);
  const since6m = new Date(monthFrom.getTime() - 190 * DAY);
  const d7 = new Date(r.now.getTime() - 7 * DAY);
  const d30 = new Date(r.now.getTime() - 30 * DAY);
  const d14 = new Date(r.now.getTime() - RETENTION_WINDOW_DAYS * DAY);

  const funnelAt = async (from: Date): Promise<FunnelCounts> => {
    const [f] = await sql<Record<string, string>[]>`
      select
        count(*) filter (where name = 'scan') as scans,
        count(*) filter (where name = 'scan_error') as scan_errors,
        count(distinct coalesce(visitor_id, account_id::text)) filter (where name = 'scan') as scan_visitors,
        count(distinct coalesce(visitor_id, account_id::text)) filter (where name = 'result_view') as result_views,
        count(distinct coalesce(visitor_id, account_id::text)) filter (where name = 'prompt_copy') as prompt_copies,
        count(distinct coalesce(visitor_id, account_id::text)) filter (where name = 'unlock_click') as unlock_clicks,
        count(distinct coalesce(visitor_id, account_id::text)) filter (where name = 'checkout_start') as checkout_starts
      from events
      where created_at >= ${from}
        and name in ('scan', 'scan_error', 'result_view', 'prompt_copy', 'unlock_click', 'checkout_start')`;
    return {
      scans: Number(f.scans),
      scanErrors: Number(f.scan_errors),
      scanVisitors: Number(f.scan_visitors),
      resultViews: Number(f.result_views),
      promptCopies: Number(f.prompt_copies),
      unlockClicks: Number(f.unlock_clicks),
      checkoutStarts: Number(f.checkout_starts),
    };
  };

  const [subs, payments, costs, today, f7, f30, activity, [usage]] = await Promise.all([
    sql<
      {
        id: string;
        account_id: string;
        email: string | null;
        plan: SubRow["plan"];
        cycle: SubRow["cycle"] | null;
        status: SubRow["status"];
        current_period_end: Date | null;
        started_at: Date | null;
        cancelled_at: Date | null;
        created_at: Date;
      }[]
    >`
      select s.id, s.account_id, a.email, s.plan, s.cycle, s.status, s.current_period_end,
             s.started_at, s.cancelled_at, s.created_at
      from subscriptions s left join accounts a on a.id = s.account_id
      where s.status <> 'pending' or s.started_at is not null`,
    sql<{ amount_brl: string; status: string; approved_at: Date | null }[]>`
      select amount_brl, status, approved_at from payments where approved_at >= ${since6m}`,
    sql<{ id: string; month: Date | string; kind: CostKind; label: string; amount_brl: string }[]>`
      select id, to_char(month, 'YYYY-MM') as month, kind, label, amount_brl from costs
      where month >= ${since6m.toISOString().slice(0, 10)} order by month desc, id`,
    funnelAt(r.today),
    funnelAt(d7),
    funnelAt(d30),
    sql<{ account_id: string; manual: string; scheduled: string; last_at: Date | null }[]>`
      select account_id,
             count(*) filter (where props->>'trigger' = 'manual') as manual,
             count(*) filter (where props->>'trigger' = 'scheduled') as scheduled,
             max(created_at) as last_at
      from events
      where name = 'audit_run' and account_id is not null and created_at >= ${d14}
      group by account_id`,
    sql<{ audits: string; pages: string }[]>`
      select count(*) as audits, coalesce(sum((props->>'pages')::int), 0) as pages
      from events where name = 'audit_run' and created_at >= ${monthFrom} and created_at < ${monthTo}`,
  ]);

  return {
    source: "postgres",
    subs: subs.map((s) => ({
      id: s.id,
      accountId: s.account_id,
      email: s.email,
      plan: s.plan,
      cycle: s.cycle ?? "monthly",
      status: s.status,
      currentPeriodEnd: s.current_period_end,
      startedAt: s.started_at,
      cancelledAt: s.cancelled_at,
      createdAt: s.created_at,
    })),
    payments: payments.map((p) => ({ amountBRL: Number(p.amount_brl), status: p.status, approvedAt: p.approved_at })),
    costs: costs.map((c) => ({ id: String(c.id), month: String(c.month), kind: c.kind, label: c.label, amountBRL: Number(c.amount_brl) })),
    funnel: { today, d7: f7, d30: f30 },
    activity: activity.map((a) => ({
      accountId: a.account_id,
      manual: Number(a.manual),
      scheduled: Number(a.scheduled),
      lastAt: a.last_at,
    })),
    usage: { audits: Number(usage.audits), pages: Number(usage.pages) },
  };
}

function loadMemory(r: LoadRanges): MetricsData {
  const store = getMemoryBillingStore();
  const emails = new Map((store?.allAccounts() ?? []).map((a) => [a.id, a.email]));
  const events = memoryEvents();
  const { from: monthFrom, to: monthTo } = monthRangeSP(r.month);
  const d14 = new Date(r.now.getTime() - RETENTION_WINDOW_DAYS * DAY);

  const activity = new Map<string, AccountActivity>();
  let audits = 0;
  let pages = 0;
  for (const e of events) {
    if (e.name !== "audit_run") continue;
    if (e.createdAt >= monthFrom && e.createdAt < monthTo) {
      audits++;
      pages += Number(e.props.pages) || 0;
    }
    if (!e.accountId || e.createdAt < d14) continue;
    const a = activity.get(e.accountId) ?? { accountId: e.accountId, manual: 0, scheduled: 0, lastAt: null };
    if (e.props.trigger === "scheduled") a.scheduled++;
    else a.manual++;
    if (!a.lastAt || e.createdAt > a.lastAt) a.lastAt = e.createdAt;
    activity.set(e.accountId, a);
  }

  return {
    source: "memory",
    subs: (store?.allSubscriptions() ?? [])
      .filter((s) => s.status !== "pending" || s.startedAt)
      .map((s) => ({
        id: s.id,
        accountId: s.accountId,
        email: emails.get(s.accountId) ?? null,
        plan: s.plan,
        cycle: s.cycle,
        status: s.status,
        currentPeriodEnd: s.currentPeriodEnd,
        startedAt: s.startedAt ?? null,
        cancelledAt: s.cancelledAt ?? null,
        createdAt: s.createdAt,
      })),
    payments: (store?.allPayments() ?? []).map((p) => ({ amountBRL: p.amountBRL, status: p.status, approvedAt: p.approvedAt })),
    costs: [...memoryCosts],
    funnel: {
      today: funnelFromEvents(events, r.today),
      d7: funnelFromEvents(events, new Date(r.now.getTime() - 7 * DAY)),
      d30: funnelFromEvents(events, new Date(r.now.getTime() - 30 * DAY)),
    },
    activity: [...activity.values()],
    usage: { audits, pages },
  };
}

// ---------- custos (lançados pelo admin) ----------

export async function addCost(c: Omit<CostRow, "id">): Promise<void> {
  const sql = getSql();
  if (!sql) {
    memoryCosts.push({ ...c, id: String(++memoryCostId) });
    return;
  }
  await sql`insert into costs (month, kind, label, amount_brl) values (${`${c.month}-01`}, ${c.kind}, ${c.label}, ${c.amountBRL})`;
}

export async function deleteCost(id: string): Promise<void> {
  const sql = getSql();
  if (!sql) {
    const i = memoryCosts.findIndex((c) => c.id === id);
    if (i >= 0) memoryCosts.splice(i, 1);
    return;
  }
  if (!/^\d+$/.test(id)) return;
  await sql`delete from costs where id = ${id}`;
}
