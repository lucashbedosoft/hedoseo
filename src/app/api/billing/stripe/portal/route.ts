import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing";
import { BillingError } from "@/lib/billing/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { getSessionUser } from "@/lib/billing/session";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { createStripePortalSession, publicBaseUrl } from "@/lib/billing/stripe-sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Abre o portal de cobrança do Stripe (cancelar, trocar cartão, faturas) para quem assina por ele. */
export async function POST(req: Request) {
  if (!isStripeConfigured()) return NextResponse.json({ error: "Stripe não configurado" }, { status: 503 });
  const lang = new URL(req.url).searchParams.get("lang") === "pt" ? "pt" : "en";
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    const found = await billing.findStripeSubscription(account.id);
    if (!found) throw new BillingError("Nenhuma assinatura do Stripe nesta conta", 404, "No Stripe subscription on this account");
    const base = publicBaseUrl(req);
    const portal = await createStripePortalSession({
      stripeSubscriptionId: found.stripeSubscriptionId,
      returnUrl: `${base}${lang === "en" ? "/en/dashboard" : "/painel"}`,
    });
    return NextResponse.json({ url: portal.url });
  } catch (err) {
    return billingErrorResponse(err, lang);
  }
}
