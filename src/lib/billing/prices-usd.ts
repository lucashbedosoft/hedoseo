import type { BillingInterval, PaidPlanId } from "./plans";

/**
 * PREÇOS EM DÓLAR (USD) do site em inglês, cobrados pelo Stripe. Fonte única: a página /en/pricing, a home em
 * inglês (public/landing-en.html, que repete estes números e tem teste de conferência), os e-mails e o painel leem
 * daqui. Para mudar um preço: altere aqui, crie o Price correspondente no Stripe (ver .env.example) e publique.
 *
 * month = por mês; year = ano à vista (inteiro, em dólar). Mesma estrutura de planos de PLANS (em reais).
 * Referência: Starter ≈ R$ 50, Pro ≈ R$ 127, Agency ≈ R$ 297 pela cotação de 0,18, arredondados para cima
 * (e o anual com ~35% de desconto, ~44% no Agency, como no Brasil).
 */
export const PRICES_USD: Record<PaidPlanId, { month: number; year: number }> = {
  starter: { month: 9, year: 70 },
  pro: { month: 24, year: 189 },
  agency: { month: 59, year: 399 },
};

export const priceUsd = (plan: PaidPlanId, interval: BillingInterval): number => PRICES_USD[plan][interval];

/** Desconto do anual contra 12 mensalidades, em % inteiro (arredondado para baixo). */
export function annualSavingUsd(plan: PaidPlanId): number {
  const full = PRICES_USD[plan].month * 12;
  return Math.floor(((full - PRICES_USD[plan].year) / full) * 100);
}
