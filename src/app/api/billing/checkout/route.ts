import { NextResponse } from "next/server";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { getSessionUser } from "@/lib/billing/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  plan: z.enum(["pro", "agency"]),
  method: z.enum(["card", "pix"]),
});

/**
 * Inicia a assinatura.
 * - card: devolve { checkoutUrl } (página do Mercado Pago; renova todo mês sozinho)
 * - pix:  devolve { pix: { qrCode, qrCodeBase64, ticketUrl } } (libera 30 dias, sem renovação automática)
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Envie { plan: "pro"|"agency", method: "card"|"pix" }' }, { status: 400 });
  }
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    const { plan, method } = parsed.data;
    const result =
      method === "card"
        ? await billing.startCardCheckout(account.id, plan, account.email)
        : await billing.startPixPayment(account.id, plan, account.email);
    return NextResponse.json({ method, plan, ...result }, { status: 201 });
  } catch (err) {
    return billingErrorResponse(err);
  }
}
