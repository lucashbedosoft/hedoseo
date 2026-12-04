import { NextResponse } from "next/server";
import { isStripeConfigured } from "@/lib/billing/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A cobrança em dólar (Stripe) está ligada? A home em inglês é HTML estático e pergunta aqui. */
export function GET() {
  return NextResponse.json({ enabled: isStripeConfigured() }, { headers: { "cache-control": "public, max-age=60" } });
}
