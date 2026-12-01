"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { authErrorPt } from "@/lib/supabase/auth-errors";

/** Só aceita caminhos internos em ?next= para não virar redirecionamento aberto. */
function safeNext(next: FormDataEntryValue | null): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/painel";
}

type Mode = "entrar" | "criar" | "senha";

function back(msg: string, next: string, opts: { kind?: "erro" | "info"; modo?: Mode; email?: string } = {}): never {
  const q = new URLSearchParams({ [opts.kind ?? "erro"]: msg, next });
  if (opts.modo && opts.modo !== "entrar") q.set("modo", opts.modo);
  if (opts.email) q.set("email", opts.email);
  redirect(`/entrar?${q}`);
}

function readForm(form: FormData) {
  return {
    next: safeNext(form.get("next")),
    email: String(form.get("email") ?? "").trim().toLowerCase(),
    password: String(form.get("password") ?? ""),
  };
}

async function origin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_APP_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

function hasAdmin() {
  return Boolean(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function signIn(form: FormData) {
  const { next, email, password } = readForm(form);
  const supabase = await createSupabaseServer();
  if (!supabase) back("Login indisponível no momento.", next, { email });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) back(authErrorPt(error), next, { email });
  redirect(next);
}

/**
 * Cria a conta já confirmada e entra direto, sem depender de e-mail.
 * O remetente padrão do Supabase só manda poucos e-mails por hora e o link de confirmação
 * quebra quando é aberto em outro navegador, então o cadastro não passa mais por ele.
 * Sem a chave secreta no servidor, cai para o cadastro comum (com e-mail de confirmação).
 */
export async function signUp(form: FormData) {
  const { next, email, password } = readForm(form);
  const opts = { modo: "criar" as const, email };
  if (password.length < 8) back("A senha precisa ter pelo menos 8 caracteres.", next, opts);
  if (password !== String(form.get("password2") ?? password)) back("As duas senhas não são iguais.", next, opts);
  const supabase = await createSupabaseServer();
  if (!supabase) back("Cadastro indisponível no momento.", next, opts);

  if (hasAdmin()) {
    const { error } = await createSupabaseAdmin().auth.admin.createUser({ email, password, email_confirm: true });
    if (error) {
      const exists = error.code === "email_exists" || /already/i.test(error.message);
      if (!exists) back(authErrorPt(error), next, opts);
      // Já tem conta: se a senha bate, só entra.
      const login = await supabase.auth.signInWithPassword({ email, password });
      if (login.error) back(authErrorPt({ code: "email_exists" }), next, { email });
      redirect(next);
    }
    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
    if (loginError) back(authErrorPt(loginError), next, { email });
    redirect(next);
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) back(authErrorPt(error), next, opts);
  if (!data.session) back("Conta criada. Confirme pelo link que enviamos ao seu e-mail.", next, { kind: "info", email });
  redirect(next);
}

/** Manda o link para criar uma senha nova. A resposta é a mesma exista ou não a conta. */
export async function forgotPassword(form: FormData) {
  const { next, email } = readForm(form);
  const opts = { modo: "senha" as const, email };
  if (!email) back("Digite o seu e-mail.", next, opts);
  const supabase = await createSupabaseServer();
  if (!supabase) back("Indisponível no momento.", next, opts);
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent("/entrar/senha")}`,
  });
  if (error && (error.status === 429 || /rate limit/i.test(error.message))) back(authErrorPt(error), next, opts);
  back("Se existir uma conta com esse e-mail, enviamos um link para criar uma senha nova. Abra o link neste mesmo navegador.", next, {
    kind: "info",
    email,
  });
}

/** Grava a senha nova depois que o link do e-mail abriu a sessão. */
export async function updatePassword(form: FormData) {
  const password = String(form.get("password") ?? "");
  const fail = (msg: string): never => redirect(`/entrar/senha?erro=${encodeURIComponent(msg)}`);
  if (password.length < 8) fail("A senha precisa ter pelo menos 8 caracteres.");
  if (password !== String(form.get("password2") ?? "")) fail("As duas senhas não são iguais.");
  const supabase = await createSupabaseServer();
  if (!supabase) fail("Indisponível no momento.");
  const { error } = await supabase!.auth.updateUser({ password });
  if (error) fail(authErrorPt(error));
  redirect("/painel");
}

export async function signOut() {
  const supabase = await createSupabaseServer();
  await supabase?.auth.signOut();
  redirect("/");
}
