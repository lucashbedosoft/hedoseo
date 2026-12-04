import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing";
import { parseStripeEvent, verifyStripeEvent } from "@/lib/billing/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook do Stripe (cobrança em dólar do site em inglês). No Stripe: Developers > Webhooks > Add endpoint, com a URL
 * <NEXT_PUBLIC_APP_URL>/api/webhooks/stripe e os eventos checkout.session.completed,
 * customer.subscription.updated e customer.subscription.deleted. O segredo `whsec_...` vai em STRIPE_WEBHOOK_SECRET.
 *
 * Respostas: 200 = recebido (inclusive eventos que ignoramos, para o Stripe não reenviar à toa),
 * 400 = assinatura inválida, 503 = Stripe não configurado, 500 = falha temporária (o Stripe tenta de novo).
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    console.error("[stripe] STRIPE_WEBHOOK_SECRET não configurado");
    return NextResponse.json({ error: "Stripe não configurado" }, { status: 503 });
  }

  // A assinatura vale para o corpo CRU: não passar por req.json().
  const raw = await req.text();
  let event;
  try {
    event = verifyStripeEvent(raw, req.headers.get("stripe-signature"), secret);
  } catch {
    console.warn("[stripe] assinatura inválida");
    return NextResponse.json({ error: "assinatura inválida" }, { status: 400 });
  }

  const ev = parseStripeEvent(event);
  if (!ev) return NextResponse.json({ ok: true, ignored: "evento sem id ou tipo" });

  try {
    const result = await getBilling().handleStripeEvent(ev);
    console.info(`[stripe] ${ev.eventType} ${ev.eventId}: ${result.detail}`);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error(`[stripe] erro processando ${ev.eventType} ${ev.eventId}`, err);
    return NextResponse.json({ error: "falha temporária" }, { status: 500 });
  }
}
