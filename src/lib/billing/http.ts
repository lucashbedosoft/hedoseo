import { NextResponse } from "next/server";
import type { Lang } from "@/lib/lang";
import { BillingError } from "./billing";
import { MercadoPagoError } from "./mercadopago";

/** Converte erros de cobrança em respostas HTTP sem vazar detalhes internos, no idioma da tela. */
export function billingErrorResponse(err: unknown, lang: Lang = "pt") {
  const en = lang === "en";
  if (err instanceof BillingError) {
    return NextResponse.json({ error: en && err.messageEn ? err.messageEn : err.message }, { status: err.status });
  }
  if (err instanceof MercadoPagoError) {
    console.error("[billing]", err.message, JSON.stringify(err.body));
    return NextResponse.json(
      { error: en ? "We couldn't reach Mercado Pago. Try again." : "Falha ao falar com o Mercado Pago. Tente de novo." },
      { status: 502 },
    );
  }
  console.error("[billing]", err);
  return NextResponse.json({ error: en ? "Internal error" : "Erro interno" }, { status: 500 });
}
