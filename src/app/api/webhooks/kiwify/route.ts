import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing";
import { parseKiwifyEvent, verifyKiwifySignature } from "@/lib/billing/kiwify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook de vendas da Kiwify. Na Kiwify: Apps > Webhooks > Criar webhook, com a URL
 * https://hedoseo.com.br/api/webhooks/kiwify e os eventos Compra aprovada, Assinatura renovada,
 * Reembolso, Chargeback e Assinatura cancelada. O token que a Kiwify mostra vai em KIWIFY_WEBHOOK_TOKEN.
 *
 * Respostas: 200 = recebido (inclusive eventos que ignoramos, para a Kiwify não reenviar à toa),
 * 401 = assinatura inválida, 500 = falha temporária (a Kiwify tenta de novo).
 */
export async function POST(req: Request) {
  const token = process.env.KIWIFY_WEBHOOK_TOKEN;
  if (!token) {
    console.error("[kiwify] KIWIFY_WEBHOOK_TOKEN não configurado");
    return NextResponse.json({ error: "webhook não configurado" }, { status: 500 });
  }

  const raw = await req.text();
  const signature = new URL(req.url).searchParams.get("signature");
  if (!verifyKiwifySignature(raw, signature, token)) {
    console.warn("[kiwify] assinatura inválida");
    return NextResponse.json({ error: "assinatura inválida" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: true, ignored: "corpo não é JSON" });
  }
  const ev = parseKiwifyEvent(payload);
  if (!ev) return NextResponse.json({ ok: true, ignored: "sem order_id ou tipo de evento" });
  if (ev.kind === "paid" && !ev.plan) console.error(`[kiwify] pedido ${ev.orderId} pago sem plano reconhecido`);

  try {
    const result = await getBilling().handleKiwifyEvent(ev, payload);
    console.info(`[kiwify] ${ev.eventType} ${ev.orderId}: ${result.detail}`);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error(`[kiwify] erro processando ${ev.eventType} ${ev.orderId}`, err);
    return NextResponse.json({ error: "falha temporária" }, { status: 500 });
  }
}
