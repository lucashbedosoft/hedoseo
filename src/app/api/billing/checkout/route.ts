import { NextResponse } from "next/server";
import { z } from "zod";
import { kiwifyCheckoutUrl } from "@/lib/billing/plans";
import { getSessionUser } from "@/lib/billing/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  plan: z.enum(["starter", "pro", "agency"]),
  interval: z.enum(["month", "year"]).default("month"),
});

/**
 * Os pagamentos agora são pela Kiwify (Pix ou cartão, no checkout dela). Esta rota antiga do
 * Mercado Pago só devolve o link certo, para integrações que ainda chamem o endereço.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Envie { plan: "starter"|"pro"|"agency", interval?: "month"|"year" }' }, { status: 400 });
  }
  const user = await getSessionUser();
  const checkoutUrl = kiwifyCheckoutUrl(parsed.data.plan, parsed.data.interval, user?.email);
  return NextResponse.json({ checkoutUrl, provider: "kiwify" }, { status: 200 });
}
