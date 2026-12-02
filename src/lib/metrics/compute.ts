/**
 * Métricas do /admin/metrics, em funções puras (testáveis) sobre linhas já lidas do banco.
 * Datas de "hoje" e "mês" seguem o fuso de São Paulo (UTC-3, sem horário de verão).
 */
import { monthlyValue, PLANS, type BillingCycle, type PaidPlanId } from "@/lib/billing/plans";

const SP_OFFSET_MS = 3 * 3600_000;
const DAY = 24 * 3600_000;

/** Início do dia em São Paulo, em UTC. */
export function startOfDaySP(now: Date): Date {
  const local = new Date(now.getTime() - SP_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + SP_OFFSET_MS);
}

/** "YYYY-MM" do mês em São Paulo. */
export function monthKeySP(d: Date): string {
  return new Date(d.getTime() - SP_OFFSET_MS).toISOString().slice(0, 7);
}

/** Início e fim (exclusivo) de um mês "YYYY-MM" em São Paulo, em UTC. */
export function monthRangeSP(key: string): { from: Date; to: Date } {
  const [y, m] = key.split("-").map(Number);
  return { from: new Date(Date.UTC(y, m - 1, 1) + SP_OFFSET_MS), to: new Date(Date.UTC(y, m, 1) + SP_OFFSET_MS) };
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

// ---------- entradas ----------

export interface SubRow {
  id: string;
  accountId: string;
  email: string | null;
  plan: PaidPlanId;
  cycle: BillingCycle;
  status: "pending" | "active" | "paused" | "cancelled";
  currentPeriodEnd: Date | null;
  startedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
}

export interface PaymentRow {
  amountBRL: number;
  status: string;
  approvedAt: Date | null;
}

export type CostKind = "api" | "infra" | "marketing" | "other";
export interface CostRow {
  id: string;
  /** "YYYY-MM" */
  month: string;
  kind: CostKind;
  label: string;
  amountBRL: number;
}

/** Contagens do funil num período (visitantes distintos por etapa). */
export interface FunnelCounts {
  scans: number;
  scanErrors: number;
  scanVisitors: number;
  resultViews: number;
  promptCopies: number;
  unlockClicks: number;
  checkoutStarts: number;
}

/** Auditorias por conta nos últimos 14 dias. */
export interface AccountActivity {
  accountId: string;
  /** feitas pela pessoa (painel ou API) */
  manual: number;
  /** reauditorias semanais automáticas */
  scheduled: number;
  lastAt: Date | null;
}

// ---------- receita ----------

const mrrOf = (s: SubRow) => monthlyValue(PLANS[s.plan], s.cycle);
const isPaying = (s: SubRow, now: Date) => s.status !== "pending" && !!s.currentPeriodEnd && s.currentPeriodEnd > now;
/** Gera receita recorrente: ativa e dentro do período pago (cancelada/pausada não renova). */
const isRecurring = (s: SubRow, now: Date) => s.status === "active" && !!s.currentPeriodEnd && s.currentPeriodEnd > now;

/** Uma assinatura por conta: a de maior valor (conta com Pix e cartão do mesmo plano não conta duas vezes). */
function bestByAccount(subs: SubRow[]): Map<string, SubRow> {
  const best = new Map<string, SubRow>();
  for (const s of subs) {
    const cur = best.get(s.accountId);
    if (!cur || mrrOf(s) > mrrOf(cur)) best.set(s.accountId, s);
  }
  return best;
}

export interface RevenueMetrics {
  month: string;
  mrr: number;
  arr: number;
  /** contas com acesso pago agora (inclui canceladas que ainda têm período) */
  subscribers: number;
  /** contas que vão renovar (entram no MRR) */
  recurringAccounts: number;
  byPlan: { plan: PaidPlanId; cycle: BillingCycle; accounts: number; mrr: number }[];
  newMrr: number;
  newCount: number;
  churnedMrr: number;
  churnedCount: number;
  netNewMrr: number;
  /** churn de contas no mês: perdidas / (pagantes no início do mês). null = sem base */
  logoChurnRate: number | null;
  /** churn de receita no mês: MRR perdido / MRR do início do mês */
  revenueChurnRate: number | null;
}

/**
 * MRR agora e o movimento do mês (novo e perdido). Anual entra como 1/12 por mês.
 * Perdido = assinatura que foi cancelada/pausada no mês, ou Pix que venceu no mês sem renovar,
 * de conta que não tem outra assinatura recorrente hoje.
 */
export function revenueMetrics(subs: SubRow[], now: Date, month = monthKeySP(now)): RevenueMetrics {
  const { from, to } = monthRangeSP(month);
  const end = to < now ? to : now;
  const recurring = bestByAccount(subs.filter((s) => isRecurring(s, now)));
  const paying = new Set(subs.filter((s) => isPaying(s, now)).map((s) => s.accountId));

  const mrr = sum([...recurring.values()].map(mrrOf));
  const planKey = (s: SubRow) => `${s.plan}|${s.cycle}`;
  const byPlanMap = new Map<string, { plan: PaidPlanId; cycle: BillingCycle; accounts: number; mrr: number }>();
  for (const s of recurring.values()) {
    const row = byPlanMap.get(planKey(s)) ?? { plan: s.plan, cycle: s.cycle, accounts: 0, mrr: 0 };
    row.accounts += 1;
    row.mrr += mrrOf(s);
    byPlanMap.set(planKey(s), row);
  }

  const inMonth = (d: Date | null) => !!d && d >= from && d < end;
  const fresh = bestByAccount(subs.filter((s) => inMonth(s.startedAt)));
  const lost = bestByAccount(
    subs.filter(
      (s) =>
        s.startedAt &&
        !recurring.has(s.accountId) &&
        (inMonth(s.cancelledAt) || (s.status === "active" && inMonth(s.currentPeriodEnd))),
    ),
  );
  for (const id of fresh.keys()) if (lost.has(id)) lost.delete(id); // entrou e saiu no mesmo mês: não é base

  const newMrr = sum([...fresh.values()].map(mrrOf));
  const churnedMrr = sum([...lost.values()].map(mrrOf));
  // base do início do mês ≈ hoje − novos + perdidos (só vale para o mês corrente)
  const current = month === monthKeySP(now);
  const startCount = recurring.size - countIn(fresh, recurring) + lost.size;
  const startMrr = mrr - sum([...fresh.values()].filter((s) => recurring.has(s.accountId)).map(mrrOf)) + churnedMrr;

  return {
    month,
    mrr: round2(mrr),
    arr: round2(mrr * 12),
    subscribers: paying.size,
    recurringAccounts: recurring.size,
    byPlan: [...byPlanMap.values()].map((r) => ({ ...r, mrr: round2(r.mrr) })).sort((a, b) => b.mrr - a.mrr),
    newMrr: round2(newMrr),
    newCount: fresh.size,
    churnedMrr: round2(churnedMrr),
    churnedCount: lost.size,
    netNewMrr: round2(newMrr - churnedMrr),
    logoChurnRate: current && startCount > 0 ? lost.size / startCount : null,
    revenueChurnRate: current && startMrr > 0 ? churnedMrr / startMrr : null,
  };
}

function countIn(a: Map<string, SubRow>, b: Map<string, SubRow>) {
  let n = 0;
  for (const k of a.keys()) if (b.has(k)) n++;
  return n;
}

// ---------- caixa ----------

export interface CashFlow {
  month: string;
  /** dinheiro que entrou: pagamentos aprovados no mês (cartão e Pix, anual à vista inteiro) */
  cashIn: number;
  payments: number;
  costs: Record<CostKind, number>;
  cashOut: number;
  net: number;
}

export function cashFlow(payments: PaymentRow[], costs: CostRow[], month: string): CashFlow {
  const { from, to } = monthRangeSP(month);
  const paid = payments.filter((p) => p.status === "approved" && p.approvedAt && p.approvedAt >= from && p.approvedAt < to);
  const byKind: Record<CostKind, number> = { api: 0, infra: 0, marketing: 0, other: 0 };
  for (const c of costs) if (c.month === month) byKind[c.kind] += c.amountBRL;
  const cashIn = sum(paid.map((p) => p.amountBRL));
  const cashOut = sum(Object.values(byKind));
  return {
    month,
    cashIn: round2(cashIn),
    payments: paid.length,
    costs: mapValues(byKind, round2),
    cashOut: round2(cashOut),
    net: round2(cashIn - cashOut),
  };
}

// ---------- funil ----------

export interface FunnelStep {
  key: string;
  label: string;
  count: number;
  /** % em relação à etapa anterior */
  fromPrev: number | null;
}

export function funnelSteps(c: FunnelCounts, subscribed: number): FunnelStep[] {
  const steps: [string, string, number][] = [
    ["scan", "Testaram uma URL", c.scanVisitors],
    ["result_view", "Viram o resultado completo", c.resultViews],
    ["unlock_click", "Clicaram em Desbloquear prompts", c.unlockClicks],
    ["checkout_start", "Abriram o checkout", c.checkoutStarts],
    ["subscribed", "Assinaram", subscribed],
  ];
  return steps.map(([key, label, count], i) => {
    const prev = i ? steps[i - 1][2] : null;
    return { key, label, count, fromPrev: prev ? count / prev : null };
  });
}

/** Funil a partir de eventos crus (memória em dev; em produção a mesma conta é feita em SQL). */
export function funnelFromEvents(
  events: { name: string; visitorId: string | null; accountId: string | null; createdAt: Date }[],
  from: Date,
): FunnelCounts {
  const inRange = events.filter((e) => e.createdAt >= from);
  const who = (e: (typeof inRange)[number]) => e.visitorId ?? e.accountId ?? "";
  const uniq = (name: string) => new Set(inRange.filter((e) => e.name === name).map(who)).size;
  const count = (name: string) => inRange.filter((e) => e.name === name).length;
  return {
    scans: count("scan"),
    scanErrors: count("scan_error"),
    scanVisitors: uniq("scan"),
    resultViews: uniq("result_view"),
    promptCopies: uniq("prompt_copy"),
    unlockClicks: uniq("unlock_click"),
    checkoutStarts: uniq("checkout_start"),
  };
}

/** Assinaturas que começaram a pagar desde `from`. */
export const subscribedSince = (subs: SubRow[], from: Date) =>
  new Set(subs.filter((s) => s.startedAt && s.startedAt >= from).map((s) => s.accountId)).size;

// ---------- retenção ----------

/** "Engajado" = pelo menos este número de auditorias feitas pela pessoa nos últimos 14 dias. */
export const ENGAGED_MIN_AUDITS = 2;
export const RETENTION_WINDOW_DAYS = 14;

export interface RetentionRow {
  accountId: string;
  email: string | null;
  plan: PaidPlanId;
  cycle: BillingCycle;
  manualAudits: number;
  scheduledAudits: number;
  lastAuditAt: Date | null;
  periodEnd: Date | null;
  /** assinou há menos de 14 dias: ainda não dá para julgar */
  isNew: boolean;
  /** cancelou ou pausou, mas o acesso ainda vale */
  cancelling: boolean;
}

export interface Retention {
  engaged: RetentionRow[];
  atRisk: RetentionRow[];
  /** engajados / (engajados + em risco), sem contar os novos */
  engagedRate: number | null;
}

export function retention(subs: SubRow[], activity: AccountActivity[], now: Date): Retention {
  const paying = bestByAccount(subs.filter((s) => isPaying(s, now)));
  const act = new Map(activity.map((a) => [a.accountId, a]));
  const rows: RetentionRow[] = [...paying.values()].map((s) => {
    const a = act.get(s.accountId);
    return {
      accountId: s.accountId,
      email: s.email,
      plan: s.plan,
      cycle: s.cycle,
      manualAudits: a?.manual ?? 0,
      scheduledAudits: a?.scheduled ?? 0,
      lastAuditAt: a?.lastAt ?? null,
      periodEnd: s.currentPeriodEnd,
      isNew: !!s.startedAt && now.getTime() - s.startedAt.getTime() < RETENTION_WINDOW_DAYS * DAY,
      cancelling: s.status !== "active",
    };
  });
  const engaged = rows.filter((r) => r.manualAudits >= ENGAGED_MIN_AUDITS);
  // em risco: pouco uso, ou já cancelou e o acesso está acabando; os mais urgentes primeiro
  const atRisk = rows
    .filter((r) => r.manualAudits < ENGAGED_MIN_AUDITS)
    .sort((a, b) => Number(b.cancelling) - Number(a.cancelling) || (a.periodEnd?.getTime() ?? 0) - (b.periodEnd?.getTime() ?? 0));
  const judged = rows.filter((r) => !r.isNew);
  const judgedEngaged = judged.filter((r) => r.manualAudits >= ENGAGED_MIN_AUDITS).length;
  return { engaged, atRisk, engagedRate: judged.length ? judgedEngaged / judged.length : null };
}

// ---------- custo por assinante ----------

export interface UnitCost {
  /** custos de API e infraestrutura lançados no mês */
  apiCost: number;
  subscribers: number;
  /** custo de API e infra por assinante ativo; null = sem assinante */
  perSubscriber: number | null;
  /** páginas rastreadas no mês (todas as auditorias completas) */
  pages: number;
  audits: number;
  /** custo por 1.000 páginas rastreadas */
  per1kPages: number | null;
}

export function unitCost(costs: CostRow[], month: string, subscribers: number, usage: { pages: number; audits: number }): UnitCost {
  const apiCost = sum(costs.filter((c) => c.month === month && (c.kind === "api" || c.kind === "infra")).map((c) => c.amountBRL));
  return {
    apiCost: round2(apiCost),
    subscribers,
    perSubscriber: subscribers ? round2(apiCost / subscribers) : null,
    pages: usage.pages,
    audits: usage.audits,
    per1kPages: usage.pages ? round2((apiCost / usage.pages) * 1000) : null,
  };
}

// ---------- CAC, LTV e payback ----------

export interface UnitEconomicsInput {
  /** gasto de marketing e vendas no período */
  marketingSpend: number;
  /** clientes novos no mesmo período */
  newCustomers: number;
  /** receita média mensal por conta (ARPA) */
  arpa: number;
  /** margem bruta 0-1 */
  grossMargin: number;
  /** churn mensal de contas 0-1 */
  monthlyChurn: number;
}

export type AlertLevel = "ok" | "warn" | "bad";
export interface UnitEconomics {
  cac: number | null;
  ltv: number | null;
  ltvToCac: number | null;
  /** meses para recuperar o CAC com a margem de cada mês */
  paybackMonths: number | null;
  /** vida média esperada do cliente, em meses */
  lifetimeMonths: number | null;
  alerts: { level: AlertLevel; text: string }[];
}

export const LTV_CAC_TARGET = 3;
export const PAYBACK_MAX_MONTHS = 12;

export function unitEconomics(i: UnitEconomicsInput): UnitEconomics {
  const alerts: UnitEconomics["alerts"] = [];
  const cac = i.newCustomers > 0 ? i.marketingSpend / i.newCustomers : null;
  const monthlyMargin = i.arpa * i.grossMargin;
  const ltv = i.monthlyChurn > 0 ? monthlyMargin / i.monthlyChurn : null;
  const ltvToCac = ltv !== null && cac ? ltv / cac : null;
  const paybackMonths = cac !== null && monthlyMargin > 0 ? cac / monthlyMargin : null;

  if (cac === null) alerts.push({ level: "warn", text: "Sem clientes novos no período: não dá para calcular o CAC." });
  if (ltv === null) alerts.push({ level: "warn", text: "Informe um churn mensal acima de 0% para estimar o LTV." });
  if (ltvToCac !== null) {
    if (ltvToCac < 1)
      alerts.push({ level: "bad", text: `LTV:CAC de ${ltvToCac.toFixed(1)}x: cada cliente custa mais do que devolve. Pare de escalar a aquisição.` });
    else if (ltvToCac < LTV_CAC_TARGET)
      alerts.push({ level: "bad", text: `LTV:CAC de ${ltvToCac.toFixed(1)}x, abaixo da meta de ${LTV_CAC_TARGET}x. Reduza o CAC ou o churn antes de investir mais.` });
    else alerts.push({ level: "ok", text: `LTV:CAC de ${ltvToCac.toFixed(1)}x, dentro da meta (≥ ${LTV_CAC_TARGET}x).` });
  }
  if (paybackMonths !== null) {
    if (paybackMonths > PAYBACK_MAX_MONTHS)
      alerts.push({ level: "bad", text: `Payback de ${paybackMonths.toFixed(1)} meses: acima de ${PAYBACK_MAX_MONTHS}, o caixa demora demais para voltar.` });
    else if (i.monthlyChurn > 0 && paybackMonths > 1 / i.monthlyChurn)
      alerts.push({ level: "bad", text: "O cliente médio cancela antes de pagar o próprio CAC." });
  }
  if (i.grossMargin < 0.7) alerts.push({ level: "warn", text: `Margem bruta de ${Math.round(i.grossMargin * 100)}%: SaaS saudável fica acima de 70%.` });
  if (i.monthlyChurn > 0.05) alerts.push({ level: "bad", text: `Churn mensal de ${(i.monthlyChurn * 100).toFixed(1)}%: acima de 5% ao mês, metade da base some em um ano.` });

  return {
    cac: cac === null ? null : round2(cac),
    ltv: ltv === null ? null : round2(ltv),
    ltvToCac: ltvToCac === null ? null : Math.round(ltvToCac * 100) / 100,
    paybackMonths: paybackMonths === null ? null : Math.round(paybackMonths * 10) / 10,
    lifetimeMonths: i.monthlyChurn > 0 ? Math.round((1 / i.monthlyChurn) * 10) / 10 : null,
    alerts,
  };
}

// ---------- util ----------

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round2 = (n: number) => Math.round(n * 100) / 100;
function mapValues<K extends string, V, W>(o: Record<K, V>, f: (v: V) => W): Record<K, W> {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v as V)])) as Record<K, W>;
}
