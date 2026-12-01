import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Destino do link de confirmação de e-mail do Supabase (fluxo PKCE). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/painel";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/painel";
  const supabase = await createSupabaseServer();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL(`/entrar?erro=${encodeURIComponent("Link inválido ou expirado")}`, url.origin));
}
