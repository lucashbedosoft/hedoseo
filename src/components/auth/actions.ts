"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { langOf, type Lang } from "@/lib/lang";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { authError } from "@/lib/supabase/auth-errors";

/*
 * Login, cadastro e senha nova, para /entrar (português) e /en/login (inglês).
 * O formulário manda um campo escondido "lang"; mensagens e redirecionamentos seguem o idioma.
 */

type Mode = "entrar" | "criar" | "senha";

const PATHS = {
  pt: { login: "/entrar", password: "/entrar/senha", dashboard: "/painel", home: "/", err: "erro", mode: "modo", modes: { entrar: "", criar: "criar", senha: "senha" } },
  en: { login: "/en/login", password: "/en/login/password", dashboard: "/en/dashboard", home: "/en", err: "error", mode: "mode", modes: { entrar: "", criar: "signup", senha: "reset" } },
} as const;

const MSG = {
  pt: {
    loginDown: "Login indisponível no momento.",
    signupDown: "Cadastro indisponível no momento.",
    down: "Indisponível no momento.",
    short: "A senha precisa ter pelo menos 8 caracteres.",
    mismatch: "As duas senhas não são iguais.",
    confirm: "Conta criada. Confirme pelo link que enviamos ao seu e-mail.",
    typeEmail: "Digite o seu e-mail.",
    resetSent: "Se existir uma conta com esse e-mail, enviamos um link para criar uma senha nova. Use o link do e-mail mais recente.",
  },
  en: {
    loginDown: "Login is unavailable right now.",
    signupDown: "Sign-up is unavailable right now.",
    down: "Unavailable right now.",
    short: "Your password needs at least 8 characters.",
    mismatch: "The two passwords don't match.",
    confirm: "Account created. Confirm it with the link we sent to your email.",
    typeEmail: "Enter your email.",
    resetSent: "If an account exists for that email, we sent a link to create a new password. Use the link in the most recent email.",
  },
} as const;

/** Só aceita caminhos internos em ?next= para não virar redirecionamento aberto. */
function safeNext(next: FormDataEntryValue | null, lang: Lang): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : PATHS[lang].dashboard;
}

function back(
  lang: Lang,
  msg: string,
  next: string,
  opts: { kind?: "erro" | "info"; modo?: Mode; email?: string } = {},
): never {
  const p = PATHS[lang];
  const q = new URLSearchParams({ [opts.kind === "info" ? "info" : p.err]: msg, next });
  if (opts.modo && opts.modo !== "entrar") q.set(p.mode, p.modes[opts.modo]);
  if (opts.email) q.set("email", opts.email);
  redirect(`${p.login}?${q}`);
}

function readForm(form: FormData) {
  const lang = langOf(form.get("lang"));
  return {
    lang,
    next: safeNext(form.get("next"), lang),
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
  const { lang, next, email, password } = readForm(form);
  const supabase = await createSupabaseServer();
  if (!supabase) back(lang, MSG[lang].loginDown, next, { email });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) back(lang, authError(error, lang), next, { email });
  redirect(next);
}

/**
 * Cria a conta já confirmada e entra direto, sem depender de e-mail.
 * O remetente padrão do Supabase só manda poucos e-mails por hora e o link de confirmação
 * quebra quando é aberto em outro navegador, então o cadastro não passa mais por ele.
 * Sem a chave secreta no servidor, cai para o cadastro comum (com e-mail de confirmação).
 */
export async function signUp(form: FormData) {
  const { lang, next, email, password } = readForm(form);
  const m = MSG[lang];
  const opts = { modo: "criar" as const, email };
  if (password.length < 8) back(lang, m.short, next, opts);
  if (password !== String(form.get("password2") ?? password)) back(lang, m.mismatch, next, opts);
  const supabase = await createSupabaseServer();
  if (!supabase) back(lang, m.signupDown, next, opts);

  if (hasAdmin()) {
    const { error } = await createSupabaseAdmin().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      // idioma dos e-mails do Supabase Auth (os modelos em supabase/templates leem .Data.lang)
      user_metadata: { lang },
    });
    if (error) {
      const exists = error.code === "email_exists" || /already/i.test(error.message);
      if (!exists) back(lang, authError(error, lang), next, opts);
      // Já tem conta: se a senha bate, só entra.
      const login = await supabase.auth.signInWithPassword({ email, password });
      if (login.error) back(lang, authError({ code: "email_exists" }, lang), next, { email });
      redirect(next);
    }
    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
    if (loginError) back(lang, authError(loginError, lang), next, { email });
    redirect(next);
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`, data: { lang } },
  });
  if (error) back(lang, authError(error, lang), next, opts);
  if (!data.session) back(lang, m.confirm, next, { kind: "info", email });
  redirect(next);
}

/** Manda o link para criar uma senha nova. A resposta é a mesma exista ou não a conta. */
export async function forgotPassword(form: FormData) {
  const { lang, next, email } = readForm(form);
  const m = MSG[lang];
  const opts = { modo: "senha" as const, email };
  if (!email) back(lang, m.typeEmail, next, opts);
  const supabase = await createSupabaseServer();
  if (!supabase) back(lang, m.down, next, opts);
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(PATHS[lang].password)}`,
  });
  if (error && (error.status === 429 || /rate limit/i.test(error.message))) back(lang, authError(error, lang), next, opts);
  back(lang, m.resetSent, next, { kind: "info", email });
}

/** Grava a senha nova depois que o link do e-mail abriu a sessão. */
export async function updatePassword(form: FormData) {
  const lang = langOf(form.get("lang"));
  const p = PATHS[lang];
  const m = MSG[lang];
  const password = String(form.get("password") ?? "");
  const fail = (msg: string): never => redirect(`${p.password}?${p.err}=${encodeURIComponent(msg)}`);
  if (password.length < 8) fail(m.short);
  if (password !== String(form.get("password2") ?? "")) fail(m.mismatch);
  const supabase = await createSupabaseServer();
  if (!supabase) fail(m.down);
  const { error } = await supabase!.auth.updateUser({ password });
  if (error) fail(authError(error, lang));
  redirect(p.dashboard);
}

export async function signOut(form?: FormData) {
  const lang = langOf(form?.get?.("lang"));
  const supabase = await createSupabaseServer();
  await supabase?.auth.signOut();
  redirect(PATHS[lang].home);
}
