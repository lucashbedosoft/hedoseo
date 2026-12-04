import type { Lang } from "@/lib/lang";
import { annualSaving, PLANS, type PaidPlanId } from "./plans";
import { annualSavingUsd, PRICES_USD } from "./prices-usd";

/** Preço de lista no idioma da página: reais em português (PLANS), dólar em inglês (PRICES_USD). Anual = ano à vista. */
export function displayPrices(plan: PaidPlanId, lang: Lang): { month: number; year: number | null } {
  if (lang === "en") return PRICES_USD[plan];
  return { month: PLANS[plan].priceBRL, year: PLANS[plan].annualPriceBRL };
}

/** Desconto do ano à vista contra 12 mensalidades, em % inteiro, na moeda da página. Calculado da configuração. */
export function annualDiscount(plan: PaidPlanId, lang: Lang): number {
  if (lang === "en") return annualSavingUsd(plan);
  return annualSaving(plan)?.percent ?? 0;
}

/** O maior desconto anual entre os planos pagos ("até X%" no seletor Mensal | Anual). */
export function maxAnnualDiscount(plans: PaidPlanId[], lang: Lang): number {
  return Math.max(...plans.map((id) => annualDiscount(id, lang)));
}
