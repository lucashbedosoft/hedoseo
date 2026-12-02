import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/billing/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * E-mail de quem está logado, ou null. A home é HTML estático: ela chama esta rota para
 * preencher o e-mail no checkout da Kiwify. Só responde o e-mail da própria sessão.
 */
export async function GET() {
  const user = await getSessionUser().catch(() => null);
  return NextResponse.json({ email: user?.email ?? null }, { headers: { "cache-control": "private, no-store" } });
}
