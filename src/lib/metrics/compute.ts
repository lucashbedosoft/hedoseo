/**
 * Contas do painel /admin/metrics. Funções puras: recebem as linhas do banco e devolvem os
 * números da tela, para dar para testar sem banco.
 */
import { PLANS, type BillingInterval, type PaidPlanId } from "../billing/plans";
import type { PaymentMethod, SubscriptionStatus } from "../billing/types";

const DAY = 86_400_000;
export const WINDOW_DAYS = 30;

export interface SubRow {
  accountId: string;
  plan: PaidPlanId;
  interval: BillingInterval;
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
}

export interface PaymentRow {
  method: PaymentMethod;
  amountBRL: number;
}

/** Taxas do Mercado Pago em % sobre cada pagamento. Mudam por conta e prazo: ajuste por variável de ambiente. */
export interface FeeRates {
  pix: number;
  card: number;
}
export const DEFAULT_FEES: FeeRates = { pix: 0.99, card: 4.98 };

export function feeRatesFromEnv(env: Record<string, string | undefined> = process.env): FeeRates {
  const num = (v: string | undefined, fallback: number) => {
    const n = Number(v?.replace(",", "."));
    return v && Number.isFinite(n) && n >= 0 && n < 100 ? n : fallback;
  };
  return { pix: num(env.MP_FEE_PIX_PERCENT, DEFAULT_FEES.pix), card: num(env.MP_FEE_CARD_PERCENT, DEFAULT_FEES.card) };
}

/** Quanto uma assinatura vale por mês: a mensalidade, ou o ano dividido por 12. */
export function monthlyValue(plan: PaidPlanId, interval: BillingInterval): number {
  const p = PLANS[plan];
  return interval === "year" && p.annualPriceBRL ? p.annualPriceBRL / 12 : p.priceBRL;
}

export interface SubscriptionMetrics {
  /** receita mensal recorrente: assinaturas ativas e pagas, uma por conta */
  mrrBRL: number;
  /** contas com plano pago em vigor (inclui quem cancelou mas ainda tem período pago) */
  payingAccounts: number;
  byPlan: Record<PaidPlanId, number>;
  /** contas cujo plano venceu nos últimos 30 dias e que não têm outro em vigor */
  churnedAccounts: number;
  /** churned / (churned + pagantes de hoje). null = ainda não há base para calcular */
  churnRate: number | null;
}

export function subscriptionMetrics(subs: SubRow[], now = new Date()): SubscriptionMetrics {
  const t = now.getTime();
  const valid = new Map<string, SubRow[]>();
  const lapsed = new Set<string>();
  for (const s of subs) {
    if (s.status === "pending" || !s.currentPeriodEnd) continue;
    const end = s.currentPeriodEnd.getTime();
    if (end > t) valid.set(s.accountId, [...(valid.get(s.accountId) ?? []), s]);
    else if (end > t - WINDOW_DAYS * DAY) lapsed.add(s.accountId);
  }
  const byPlan: Record<PaidPlanId, number> = { starter: 0, pro: 0, agency: 0 };
  let mrr = 0;
  for (const list of valid.values()) {
    // Conta com duas assinaturas (ex.: Pix e cartão): vale a de maior valor, sem somar em dobro.
    const best = [...list].sort((a, b) => monthlyValue(b.plan, b.interval) - monthlyValue(a.plan, a.interval))[0];
    byPlan[best.plan]++;
    // Cancelada ou pausada ainda tem acesso até o fim do período, mas não é receita recorrente.
    const recurring = list.filter((s) => s.status === "active");
    if (recurring.length) mrr += Math.max(...recurring.map((s) => monthlyValue(s.plan, s.interval)));
  }
  const churned = [...lapsed].filter((id) => !valid.has(id)).length;
  const base = churned + valid.size;
  return {
    mrrBRL: Math.round(mrr * 100) / 100,
    payingAccounts: valid.size,
    byPlan,
    churnedAccounts: churned,
    churnRate: base ? churned / base : null,
  };
}

export interface CashMetrics {
  grossBRL: number;
  feesBRL: number;
  netBRL: number;
  payments: number;
}

/** Caixa do mês: o que foi aprovado menos a taxa estimada do Mercado Pago. */
export function cashMetrics(payments: PaymentRow[], fees: FeeRates = DEFAULT_FEES): CashMetrics {
  let gross = 0;
  let fee = 0;
  for (const p of payments) {
    gross += p.amountBRL;
    fee += (p.amountBRL * (p.method === "pix" ? fees.pix : fees.card)) / 100;
  }
  const round = (v: number) => Math.round(v * 100) / 100;
  return { grossBRL: round(gross), feesBRL: round(fee), netBRL: round(gross - fee), payments: payments.length };
}

export interface FunnelStep {
  id: string;
  label: string;
  count: number;
  /** quanto do passo anterior chegou aqui (0-1). null no primeiro passo ou sem base */
  fromPrevious: number | null;
}

/** Funil dos últimos 30 dias, na ordem em que a pessoa passa por ele. */
export function funnel(counts: { audits: number; unlockClicks: number; checkoutClicks: number; newPaying: number }): FunnelStep[] {
  const steps: [string, string, number][] = [
    ["audits", "URLs auditadas", counts.audits],
    ["unlock", "Cliques em desbloquear correções", counts.unlockClicks],
    ["checkout", "Cliques no checkout", counts.checkoutClicks],
    ["paid", "Novas assinaturas pagas", counts.newPaying],
  ];
  return steps.map(([id, label, count], i) => ({
    id,
    label,
    count,
    fromPrevious: i === 0 || steps[i - 1][2] === 0 ? null : count / steps[i - 1][2],
  }));
}

/** Lista de e-mails que podem abrir o painel (variável ADMIN_EMAILS, separada por vírgula). */
export function isAdminEmail(email: string | null | undefined, env: Record<string, string | undefined> = process.env): boolean {
  if (!email) return false;
  const allowed = (env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}
