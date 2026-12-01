import { NextResponse } from "next/server";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { getSessionUser } from "@/lib/billing/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ subscriptionId: z.uuid() });

/** Cancela a renovação. O acesso continua até o fim do período já pago. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Envie { subscriptionId }" }, { status: 400 });
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    const sub = await billing.cancel(account.id, parsed.data.subscriptionId);
    return NextResponse.json({
      id: sub.id,
      status: sub.status,
      accessUntil: sub.currentPeriodEnd?.toISOString() ?? null,
    });
  } catch (err) {
    return billingErrorResponse(err);
  }
}
