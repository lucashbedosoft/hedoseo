import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-redirect";

/**
 * Destino dos links que o Supabase manda por e-mail (confirmação e senha nova) e da volta do
 * "Entrar com o Google". Aceita os dois formatos: ?code= (PKCE, precisa ser o mesmo navegador) e
 * ?token_hash=&type= (funciona em qualquer navegador, se o modelo do e-mail usar esse formato).
 * ?next= só vale se for um caminho deste site (safeNext); o erro volta como código, nunca como texto.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(url.searchParams.get("next"), type === "recovery" ? "/entrar/senha" : "/painel");
  const en = next === "/en" || next.startsWith("/en/") || next.startsWith("/en?");
  const supabase = await createSupabaseServer();
  if (supabase) {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(next, url.origin));
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (!error) return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  // O Google (ou a pessoa, ao cancelar) devolve ?error=...: volta para o login comum.
  if (url.searchParams.has("error")) {
    return NextResponse.redirect(new URL(en ? "/en/login?error=oauth_failed" : "/entrar?erro=oauth_failed", url.origin));
  }
  return NextResponse.redirect(new URL(en ? "/en/login?mode=reset&error=link_expired" : "/entrar?modo=senha&erro=link_expired", url.origin));
}
