import { NextResponse } from "next/server";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { getSessionUser } from "@/lib/billing/session";
import { track } from "@/lib/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  plan: z.enum(["pro", "agency"]),
  method: z.enum(["card", "pix"]),
  cycle: z.enum(["monthly", "annual"]).default("monthly"),
  lang: z.enum(["pt", "en"]).default("pt"),
});

/**
 * Inicia a assinatura.
 * - card: devolve { checkoutUrl } (página do Mercado Pago; renova sozinho todo mês, ou todo ano no anual)
 * - pix:  devolve { pix: { qrCode, qrCodeBase64, ticketUrl } } (libera 30 dias, ou 365 no anual; sem renovação)
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Envie { plan: "pro"|"agency", method: "card"|"pix", cycle?: "monthly"|"annual" }' },
      { status: 400 },
    );
  }
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    const { plan, method, cycle, lang } = parsed.data;
    const result =
      method === "card"
        ? await billing.startCardCheckout(account.id, plan, account.email, cycle, lang)
        : await billing.startPixPayment(account.id, plan, account.email, cycle);
    await track("checkout_start", { accountId: account.id, props: { plan, method, cycle, lang } });
    return NextResponse.json({ method, plan, cycle, ...result }, { status: 201 });
  } catch (err) {
    return billingErrorResponse(err);
  }
}
