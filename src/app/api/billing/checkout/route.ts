import { NextResponse } from "next/server";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { pixEnabled } from "@/lib/billing/plans";
import { getSessionUser } from "@/lib/billing/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  plan: z.enum(["starter", "pro", "agency"]),
  method: z.enum(["card", "pix"]),
  interval: z.enum(["month", "year"]).default("month"),
  /** "en": o Mercado Pago devolve o cliente para /en/subscription/return */
  lang: z.enum(["pt", "en"]).default("pt"),
});

/**
 * Inicia a assinatura.
 * - card: devolve { checkoutUrl } (página do Mercado Pago; renova sozinho a cada mês ou a cada ano)
 * - pix:  devolve { pix: { qrCode, qrCodeBase64, ticketUrl } } (libera 30 ou 365 dias, sem renovação automática)
 * interval "year" cobra o ano à vista (Starter e Pro).
 */
export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  const errLang = raw && typeof raw === "object" && "lang" in raw && raw.lang === "en" ? "en" : "pt";
  if (!parsed.success) {
    const shape = '{ plan: "starter"|"pro"|"agency", method: "card"|"pix", interval?: "month"|"year", lang?: "pt"|"en" }';
    return NextResponse.json({ error: errLang === "en" ? `Send ${shape}` : `Envie ${shape}` }, { status: 400 });
  }
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    const { plan, method, interval, lang } = parsed.data;
    if (method === "pix" && !pixEnabled()) {
      return NextResponse.json({ error: "O Pix está indisponível no momento. Pague com cartão." }, { status: 409 });
    }
    const result =
      method === "card"
        ? await billing.startCardCheckout(account.id, plan, account.email, interval, lang)
        : await billing.startPixPayment(account.id, plan, account.email, interval);
    return NextResponse.json({ method, plan, interval, ...result }, { status: 201 });
  } catch (err) {
    return billingErrorResponse(err, parsed.data.lang);
  }
}
