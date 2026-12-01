import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing";
import { verifyMercadoPagoSignature } from "@/lib/billing/signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook do Mercado Pago (configurar em Suas integrações > Webhooks com os eventos
 * "Pagamentos", "Planos e assinaturas" e a mesma URL).
 *
 * Respostas: 200 = recebido (inclusive eventos que ignoramos, para o MP não reenviar à toa),
 * 401 = assinatura inválida, 500 = falha temporária (o MP tenta de novo).
 */
export async function POST(req: Request) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[webhook] MERCADOPAGO_WEBHOOK_SECRET não configurado");
    return NextResponse.json({ error: "webhook não configurado" }, { status: 500 });
  }

  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; topic?: string; data?: { id?: string | number } };
  // data.id da query é o que entra na assinatura; o corpo é só fallback para o tipo
  const dataId = url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? (body.data?.id != null ? String(body.data.id) : null);
  const type = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? body.type ?? body.topic ?? "";

  const sig = verifyMercadoPagoSignature({
    xSignature: req.headers.get("x-signature"),
    xRequestId: req.headers.get("x-request-id"),
    dataId: url.searchParams.get("data.id"),
    secret,
    maxAgeMs: 10 * 60_000,
  });
  if (!sig.ok) {
    console.warn(`[webhook] recusado: ${sig.reason}`);
    return NextResponse.json({ error: "assinatura inválida" }, { status: 401 });
  }
  if (!dataId) return NextResponse.json({ ok: true, ignored: "sem data.id" });

  try {
    const result = await getBilling().handleNotification(type, dataId);
    console.info(`[webhook] ${type} ${dataId}: ${result.detail}`);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error(`[webhook] erro processando ${type} ${dataId}`, err);
    return NextResponse.json({ error: "falha temporária" }, { status: 500 });
  }
}
