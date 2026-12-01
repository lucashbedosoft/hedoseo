import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { getSessionUser } from "@/lib/billing/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Plano atual, assinatura e uso do mês (conta ou visitante). */
export async function GET(req: Request) {
  try {
    const billing = getBilling();
    return NextResponse.json(await billing.status(await billing.resolveSubject(req, await getSessionUser())));
  } catch (err) {
    return billingErrorResponse(err);
  }
}
