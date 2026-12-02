import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * Destino dos links que o Supabase manda por e-mail (confirmação e senha nova).
 * Aceita os dois formatos: ?code= (PKCE, precisa ser o mesmo navegador) e
 * ?token_hash=&type= (funciona em qualquer navegador, se o modelo do e-mail usar esse formato).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const nextParam = url.searchParams.get("next") ?? (type === "recovery" ? "/entrar/senha" : "/painel");
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/painel";
  const en = next === "/en" || next.startsWith("/en/");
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
  if (en) {
    const msg = "This link expired or was opened in another browser. Request a new one under “Forgot password”.";
    return NextResponse.redirect(new URL(`/en/login?mode=reset&error=${encodeURIComponent(msg)}`, url.origin));
  }
  const msg = "Esse link expirou ou foi aberto em outro navegador. Peça um novo em “Esqueci minha senha”.";
  return NextResponse.redirect(new URL(`/entrar?modo=senha&erro=${encodeURIComponent(msg)}`, url.origin));
}
