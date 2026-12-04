import type Stripe from "stripe";
import { BillingError } from "./billing";
import type { BillingInterval, PaidPlanId } from "./plans";
import { getStripe, stripePriceId } from "./stripe";

/** Endereço público para as páginas de volta do Stripe: NEXT_PUBLIC_APP_URL, depois APP_URL, depois o da própria requisição. */
export function publicBaseUrl(req: Request): string {
  const env = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.APP_URL?.trim();
  return (env || new URL(req.url).origin).replace(/\/+$/, "");
}

/**
 * Checkout de assinatura em dólar. O id do usuário logado vai em client_reference_id (e nos metadados, que o
 * Stripe repete na assinatura): é por ele que o webhook acha a conta. Sem login, vale o e-mail.
 */
export async function createStripeCheckoutSession(
  input: { plan: PaidPlanId; interval: BillingInterval; accountId: string | null; email: string | null; baseUrl: string },
  stripe: Stripe = getStripe(),
): Promise<{ url: string; id: string }> {
  const price = stripePriceId(input.plan, input.interval);
  if (!price) throw new BillingError("Stripe não configurado", 503, "Card payments in USD aren't available right now.");
  const metadata: Record<string, string> = { plan: input.plan, interval: input.interval };
  if (input.accountId) metadata.account_id = input.accountId;
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    ...(input.accountId ? { client_reference_id: input.accountId } : {}),
    ...(input.email ? { customer_email: input.email } : {}),
    allow_promotion_codes: true,
    metadata,
    subscription_data: { metadata },
    success_url: `${input.baseUrl}/en/subscription/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.baseUrl}/en/pricing`,
  });
  if (!session.url) throw new BillingError("Stripe não devolveu o link de checkout", 502, "Stripe didn't return a checkout link. Try again.");
  return { url: session.url, id: session.id };
}

/** Portal de cobrança do Stripe: trocar cartão, ver faturas e cancelar. Precisa do portal ativado no painel do Stripe. */
export async function createStripePortalSession(
  input: { stripeSubscriptionId: string; returnUrl: string },
  stripe: Stripe = getStripe(),
): Promise<{ url: string }> {
  const sub = await stripe.subscriptions.retrieve(input.stripeSubscriptionId);
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const portal = await stripe.billingPortal.sessions.create({ customer, return_url: input.returnUrl });
  return { url: portal.url };
}
