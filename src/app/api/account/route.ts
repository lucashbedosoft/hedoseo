import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { getSessionUser } from "@/lib/billing/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Gera (ou troca) a chave de API `hk_...` da conta logada, para usar a API sem o navegador.
 * A conta em si nasce do login (Supabase); a chave aparece só nesta resposta.
 */
export async function POST(req: Request) {
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    const apiKey = await billing.rotateApiKey(account.id);
    return NextResponse.json({ accountId: account.id, email: account.email, apiKey }, { status: 201 });
  } catch (err) {
    return billingErrorResponse(err);
  }
}
