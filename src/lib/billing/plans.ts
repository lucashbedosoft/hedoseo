/**
 * Planos e limites. Fonte única: a API, o webhook e a cota leem daqui.
 * Estrutura de 02/12/2026: Grátis, Starter (entrada), Pro e Agência, com ciclo mensal ou anual
 * (ver docs/DECISIONS.md).
 */

export type PlanId = "free" | "starter" | "pro" | "agency";
export type PaidPlanId = Exclude<PlanId, "free">;
/** Ciclo de cobrança: mensal ou anual à vista. */
export type BillingInterval = "month" | "year";

/** Cota que a tela mostra como "ilimitadas" (uso justo; o teto existe só para barrar abuso). */
export const UNLIMITED_AUDITS = 100_000;

export interface PlanLimits {
  /** auditorias por mês-calendário (fuso America/Sao_Paulo) */
  auditsPerMonth: number;
  /** páginas rastreadas por auditoria (repassado ao crawler como maxPages) */
  maxPagesPerAudit: number;
  /** domínios diferentes auditados no mês */
  maxSitesPerMonth: number;
  /** relatórios sem a marca Hedoseo. false até o recurso existir: nada no código gera esse relatório hoje */
  whiteLabel: boolean;
  /** reauditoria semanal com alerta por e-mail (só planos pagos) */
  weeklyReaudit: boolean;
  /** exportar os problemas de uma auditoria em CSV (só planos pagos) */
  csvExport: boolean;
  /** profundidade do crawl: quanto tempo e quantas requisições simultâneas o plano ganha */
  crawl: { budgetMs: number; concurrency: number; maxDepth: number; maxLinkChecks: number };
}

export interface Plan {
  id: PlanId;
  name: string;
  /** preço mensal em reais (BRL). 0 = grátis */
  priceBRL: number;
  /** preço do ano pago à vista. null = o plano não tem ciclo anual */
  annualPriceBRL: number | null;
  limits: PlanLimits;
  /** recursos prometidos como "em breve" que ainda NÃO existem (nem no acesso, nem em limits). Some quando entregar. */
  comingSoon: { whiteLabel: boolean };
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Grátis",
    priceBRL: 0,
    annualPriceBRL: null,
    limits: {
      auditsPerMonth: 5,
      maxPagesPerAudit: 25,
      maxSitesPerMonth: 1,
      whiteLabel: false,
      weeklyReaudit: false,
      csvExport: false,
      crawl: { budgetMs: 45_000, concurrency: 4, maxDepth: 4, maxLinkChecks: 60 },
    },
    comingSoon: { whiteLabel: false },
  },
  starter: {
    id: "starter",
    name: "Starter",
    priceBRL: 50,
    annualPriceBRL: 390,
    limits: {
      auditsPerMonth: UNLIMITED_AUDITS,
      maxPagesPerAudit: 250,
      maxSitesPerMonth: 1,
      whiteLabel: false,
      weeklyReaudit: true,
      csvExport: true,
      crawl: { budgetMs: 120_000, concurrency: 6, maxDepth: 6, maxLinkChecks: 200 },
    },
    comingSoon: { whiteLabel: false },
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceBRL: 127,
    annualPriceBRL: 990,
    limits: {
      auditsPerMonth: 200,
      maxPagesPerAudit: 1_000,
      maxSitesPerMonth: 10,
      whiteLabel: false,
      weeklyReaudit: true,
      csvExport: true,
      crawl: { budgetMs: 240_000, concurrency: 8, maxDepth: 8, maxLinkChecks: 500 },
    },
    comingSoon: { whiteLabel: false },
  },
  agency: {
    id: "agency",
    name: "Agência",
    priceBRL: 297,
    annualPriceBRL: 1_990,
    limits: {
      auditsPerMonth: 1_000,
      maxPagesPerAudit: 2_500,
      maxSitesPerMonth: 50,
      whiteLabel: false,
      weeklyReaudit: true,
      csvExport: true,
      crawl: { budgetMs: 270_000, concurrency: 12, maxDepth: 12, maxLinkChecks: 1_500 },
    },
    comingSoon: { whiteLabel: true },
  },
};

export const PAID_PLAN_IDS: PaidPlanId[] = ["starter", "pro", "agency"];

/** Dias de acesso que um pagamento Pix avulso libera no ciclo mensal. */
export const PIX_PERIOD_DAYS = 30;
/** Dias de acesso que o Pix do plano anual libera. */
export const PIX_YEAR_DAYS = 365;

/** Preço cobrado no ciclo escolhido. null = o plano não vende esse ciclo. */
export function priceFor(plan: PlanId, interval: BillingInterval): number | null {
  return interval === "year" ? PLANS[plan].annualPriceBRL : PLANS[plan].priceBRL;
}

export const pixDaysFor = (interval: BillingInterval) => (interval === "year" ? PIX_YEAR_DAYS : PIX_PERIOD_DAYS);

/** Quanto o ano à vista economiza contra 12 mensalidades. */
export function annualSaving(plan: PlanId): { brl: number; percent: number } | null {
  const { priceBRL, annualPriceBRL } = PLANS[plan];
  if (!annualPriceBRL) return null;
  const full = priceBRL * 12;
  return { brl: full - annualPriceBRL, percent: Math.floor(((full - annualPriceBRL) / full) * 100) };
}

/** Ordem para escolher o melhor plano quando a conta tem mais de uma assinatura ativa. */
export const PLAN_RANK: Record<PlanId, number> = { free: 0, starter: 1, pro: 2, agency: 3 };

export function isPaidPlan(id: string): id is PaidPlanId {
  return (PAID_PLAN_IDS as string[]).includes(id);
}

/**
 * Checkout da Kiwify: um link por plano e ciclo. Pix e cartão são escolhidos lá.
 * O webhook (/api/webhooks/kiwify) reconhece o plano também pelo código no fim do link.
 */
export const KIWIFY_CHECKOUT: Record<PaidPlanId, Record<BillingInterval, string>> = {
  starter: { month: "https://pay.kiwify.com.br/0b2QuaB", year: "https://pay.kiwify.com.br/2xZqE2c" },
  pro: { month: "https://pay.kiwify.com.br/8MnImGG", year: "https://pay.kiwify.com.br/UpFoMLT" },
  agency: { month: "https://pay.kiwify.com.br/Ec6va2V", year: "https://pay.kiwify.com.br/deofi3Y" },
};

/** Link de checkout com o e-mail já preenchido quando a pessoa está logada. */
export function kiwifyCheckoutUrl(plan: PaidPlanId, interval: BillingInterval, email?: string | null): string {
  const base = KIWIFY_CHECKOUT[plan][interval];
  return email ? `${base}?email=${encodeURIComponent(email)}` : base;
}
