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
  // Falta de configuração (variável de ambiente): o visitante vê que o serviço está indisponível, não "erro interno".
  if (err instanceof Error && /obrigat[oó]ri[oa] em produ[cç][aã]o/i.test(err.message)) {
    return NextResponse.json(
      {
        error: en
          ? "Accounts and full audits are temporarily unavailable. The free audit on the home page still works."
          : "Contas e auditorias completas estão temporariamente indisponíveis. A auditoria grátis da home continua funcionando.",
      },
      { status: 503 },
    );
  }
  return NextResponse.json({ error: en ? "Internal error" : "Erro interno" }, { status: 500 });
}
