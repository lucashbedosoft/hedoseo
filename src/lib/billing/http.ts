import { NextResponse } from "next/server";
import { BillingError } from "./billing";
import { MercadoPagoError } from "./mercadopago";

/** Converte erros de cobrança em respostas HTTP sem vazar detalhes internos. */
export function billingErrorResponse(err: unknown) {
  if (err instanceof BillingError) return NextResponse.json({ error: err.message }, { status: err.status });
  if (err instanceof MercadoPagoError) {
    console.error("[billing]", err.message, JSON.stringify(err.body));
    return NextResponse.json({ error: "Falha ao falar com o Mercado Pago. Tente de novo." }, { status: 502 });
  }
  console.error("[billing]", err);
  return NextResponse.json({ error: "Erro interno" }, { status: 500 });
}
