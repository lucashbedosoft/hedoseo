import { NextResponse } from "next/server";
import { annualSaving, PAID_PLAN_IDS, PIX_PERIOD_DAYS, PIX_YEAR_DAYS, PLANS } from "@/lib/billing/plans";

export const dynamic = "force-static";

/** Lista pública de planos (para a página de preços). */
export function GET() {
  return NextResponse.json({
    currency: "BRL",
    plans: Object.values(PLANS).map((p) => ({
      id: p.id,
      name: p.name,
      priceBRL: p.priceBRL,
      annualPriceBRL: p.annualPriceBRL,
      annualSaving: annualSaving(p.id),
      limits: p.limits,
      paymentMethods: PAID_PLAN_IDS.includes(p.id as never) ? ["card", "pix"] : [],
    })),
    pix: { periodDays: PIX_PERIOD_DAYS, yearDays: PIX_YEAR_DAYS, autoRenew: false },
    card: { autoRenew: true, frequency: ["monthly", "yearly"] },
  });
}
