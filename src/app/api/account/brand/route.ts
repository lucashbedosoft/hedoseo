import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing";
import { validateBrandInput } from "@/lib/branding";
import { getCurrentUser } from "@/lib/supabase/server";

export async function GET() {
  const { user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const brand = await getBilling().getBrand(user.id);
  return NextResponse.json({ brand });
}

export async function PUT(req: Request) {
  const { user } = await getCurrentUser();
  if (!user?.email) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const billing = getBilling();
  await billing.ensureAccount(user.id, user.email);
  const { plan } = await billing.planFor({ kind: "account", accountId: user.id });
  if (plan.id !== "agency") {
    return NextResponse.json({ error: "Disponível apenas no plano Agência" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = validateBrandInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const brand = await billing.setBrand(user.id, parsed.brand);
  return NextResponse.json({ ok: true, brand });
}
