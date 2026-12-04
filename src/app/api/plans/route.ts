import { NextResponse } from "next/server";
import { PRICES_USD, annualSavingUsd } from "@/lib/billing/prices-usd";
import { annualSaving, PAID_PLAN_IDS, PIX_PERIOD_DAYS, PIX_YEAR_DAYS, PLANS } from "@/lib/billing/plans";

export const dynamic = "force-static";

/** Lista pública de planos (para a página de preços). */
export function GET() {
  return NextResponse.json({
    /** Brasil: reais, pela Kiwify (Pix ou cartão). Os campos priceBRL, annualPriceBRL e pix valem para esta cobrança. */
    currency: "BRL",
    provider: "kiwify",
    /** Site em inglês e compradores de fora: dólar, pelo Stripe (só cartão), renovação automática e portal do cliente para cancelar. */
    international: {
      currency: "USD",
      provider: "stripe",
      paymentMethods: ["card"],
      prices: Object.fromEntries(
        PAID_PLAN_IDS.map((id) => [id, { month: PRICES_USD[id].month, year: PRICES_USD[id].year, annualSavingPercent: annualSavingUsd(id) }]),
      ),
      autoRenew: true,
      frequency: ["monthly", "yearly"],
      cancel: "stripe-customer-portal",
    },
    plans: Object.values(PLANS).map((p) => ({
      id: p.id,
      name: p.name,
      priceBRL: p.priceBRL,
      annualPriceBRL: p.annualPriceBRL,
      annualSaving: annualSaving(p.id),
      limits: p.limits,
      comingSoon: p.comingSoon,
      paymentMethods: PAID_PLAN_IDS.includes(p.id as never) ? ["card", "pix"] : [],
    })),
    pix: { periodDays: PIX_PERIOD_DAYS, yearDays: PIX_YEAR_DAYS, autoRenew: false },
    card: { autoRenew: true, frequency: ["monthly", "yearly"] },
  });
}
