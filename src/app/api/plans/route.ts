import { NextResponse } from "next/server";
import { PAID_PLAN_IDS, PIX_PERIOD_DAYS, PLANS } from "@/lib/billing/plans";

export const dynamic = "force-static";

/** Lista pública de planos (para a página de preços). */
export function GET() {
  return NextResponse.json({
    currency: "BRL",
    plans: Object.values(PLANS).map((p) => ({
      id: p.id,
      name: p.name,
      priceBRL: p.priceBRL,
      limits: p.limits,
      paymentMethods: PAID_PLAN_IDS.includes(p.id as never) ? ["card", "pix"] : [],
    })),
    pix: { periodDays: PIX_PERIOD_DAYS, autoRenew: false },
    card: { autoRenew: true, frequency: "monthly" },
  });
}
