import type { Lang } from "@/lib/lang";
import { PLANS, type PaidPlanId } from "./plans";
import { PRICES_USD } from "./prices-usd";

/** Preço de lista no idioma da página: reais em português (PLANS), dólar em inglês (PRICES_USD). Anual = ano à vista. */
export function displayPrices(plan: PaidPlanId, lang: Lang): { month: number; year: number | null } {
  if (lang === "en") return PRICES_USD[plan];
  return { month: PLANS[plan].priceBRL, year: PLANS[plan].annualPriceBRL };
}
