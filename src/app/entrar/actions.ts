"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Só aceita caminhos internos em ?next= para não virar redirecionamento aberto. */
function safeNext(next: FormDataEntryValue | null): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/painel";
}

function back(msg: string, next: string, kind: "erro" | "info" = "erro"): never {
  redirect(`/entrar?${kind}=${encodeURIComponent(msg)}&next=${encodeURIComponent(next)}`);
}

export async function signIn(form: FormData) {
  const next = safeNext(form.get("next"));
  const supabase = await createSupabaseServer();
  if (!supabase) back("Login indisponível: Supabase não configurado", next);
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  if (error) back(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos" : error.message, next);
  redirect(next);
}

export async function signUp(form: FormData) {
  const next = safeNext(form.get("next"));
  const supabase = await createSupabaseServer();
  if (!supabase) back("Cadastro indisponível: Supabase não configurado", next);
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const { data, error } = await supabase.auth.signUp({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) back(error.message, next);
  // Com confirmação de e-mail ligada no Supabase, não há sessão até o usuário clicar no link.
  if (!data.session) back("Conta criada. Confirme pelo link que enviamos ao seu e-mail.", next, "info");
  redirect(next);
}

export async function signOut() {
  const supabase = await createSupabaseServer();
  await supabase?.auth.signOut();
  redirect("/");
}
