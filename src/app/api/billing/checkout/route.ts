import { NextResponse } from "next/server";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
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
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Envie { plan: "starter"|"pro"|"agency", method: "card"|"pix", interval?: "month"|"year" }' }, { status: 400 });
  }
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    const { plan, method, interval, lang } = parsed.data;
    const result =
      method === "card"
        ? await billing.startCardCheckout(account.id, plan, account.email, interval, lang)
        : await billing.startPixPayment(account.id, plan, account.email, interval);
    return NextResponse.json({ method, plan, interval, ...result }, { status: 201 });
  } catch (err) {
    return billingErrorResponse(err);
  }
}
