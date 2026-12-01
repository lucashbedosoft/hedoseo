import { NextResponse } from "next/server";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ email: z.email().max(254) });

/**
 * Cria uma conta no plano Grátis e devolve a chave de API UMA vez.
 * [SUPOSIÇÃO] provisório até existir login de verdade (ver docs/DECISIONS.md).
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Envie { email } válido" }, { status: 400 });
  try {
    const { account, apiKey } = await getBilling().createAccount(parsed.data.email);
    return NextResponse.json({ accountId: account.id, email: account.email, apiKey }, { status: 201 });
  } catch (err) {
    return billingErrorResponse(err);
  }
}
