"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { langOf } from "@/lib/lang";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { getBilling } from "@/lib/billing";
import { isAdminEmail } from "@/lib/metrics/compute";
import { authErrorCode, type AuthCode } from "@/lib/supabase/auth-errors";
import { AUTH_PATHS, authDestination, googleLoginEnabled } from "./paths";

/*
 * Login, cadastro e senha nova, para /entrar (português) e /en/login (inglês).
 * O formulário manda campos escondidos "lang", "next" e "url". Quando dá certo, a ação redireciona;
 * quando não dá, devolve só um código (AuthCode), que a tela troca por uma mensagem fixa no idioma dela.
 * Nenhum texto livre volta pela URL.
 */

/** O que a tela recebe de volta (useActionState). */
export type AuthState = { code: AuthCode | null };

const done = (code: AuthCode | null): AuthState => ({ code });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readForm(form: FormData) {
  const lang = langOf(form.get("lang"));
  return {
    lang,
    // Para onde ir depois: ?next= seguro, ou a auditoria do site de ?url=, ou o painel.
    dest: authDestination(lang, form.get("next"), form.get("url")),
    email: String(form.get("email") ?? "").trim().toLowerCase(),
    password: String(form.get("password") ?? ""),
  };
}

/** Confere e-mail e senha antes de ir ao Supabase (o navegador já confere, isto vale sem JavaScript). */
function checkFields(email: string, password: string | null, minLength = 0): AuthCode | null {
  if (!email) return "email_required";
  if (!EMAIL.test(email)) return "invalid_email";
  if (password === null) return null;
  if (!password) return "password_required";
  if (password.length < minLength) return "password_short";
  return null;
}

async function origin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

function hasAdmin() {
  return Boolean(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * E-mail de admin ou com compra esperando o primeiro login: o cadastro passa pelo link de confirmação,
 * senão quem cadastrar o e-mail de outra pessoa levaria o plano pago (ou o painel /admin) dela.
 * Na dúvida (banco fora do ar), exige a confirmação.
 */
async function needsEmailProof(email: string): Promise<boolean> {
  if (isAdminEmail(email)) return true;
  try {
    return await getBilling().hasPendingPurchase(email);
  } catch {
    return true;
  }
}

export async function signIn(_prev: AuthState, form: FormData): Promise<AuthState> {
  const { dest, email, password } = readForm(form);
  const invalid = checkFields(email, password);
  if (invalid) return done(invalid);
  const supabase = await createSupabaseServer();
  if (!supabase) return done("unavailable");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return done(authErrorCode(error));
  redirect(dest);
}

/**
 * Cria a conta já confirmada e entra direto, sem depender de e-mail.
 * O remetente padrão do Supabase só manda poucos e-mails por hora e o link de confirmação
 * quebra quando é aberto em outro navegador, então o cadastro não passa mais por ele.
 * Sem a chave secreta no servidor, ou quando needsEmailProof pede, cai para o cadastro comum (com e-mail de confirmação).
 */
export async function signUp(_prev: AuthState, form: FormData): Promise<AuthState> {
  const { lang, dest, email, password } = readForm(form);
  const invalid = checkFields(email, password, 8);
  if (invalid) return done(invalid);
  if (password !== String(form.get("password2") ?? password)) return done("password_mismatch");
  const supabase = await createSupabaseServer();
  if (!supabase) return done("unavailable");

  if (hasAdmin() && !(await needsEmailProof(email))) {
    const { error } = await createSupabaseAdmin().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      // idioma dos e-mails do Supabase Auth (os modelos em supabase/templates leem .Data.lang)
      user_metadata: { lang },
    });
    if (error) {
      const exists = error.code === "email_exists" || /already/i.test(error.message);
      if (!exists) return done(authErrorCode(error));
      // Já tem conta: se a senha bate, só entra.
      const login = await supabase.auth.signInWithPassword({ email, password });
      if (login.error) return done("email_exists");
      redirect(dest);
    }
    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
    if (loginError) return done(authErrorCode(loginError));
    redirect(dest);
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(dest)}`, data: { lang } },
  });
  if (error) return done(authErrorCode(error));
  if (!data.session) return done("confirm_email");
  redirect(dest);
}

/** Manda o link para criar uma senha nova. A resposta é a mesma exista ou não a conta. */
export async function forgotPassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  const { lang, email } = readForm(form);
  const invalid = checkFields(email, null);
  if (invalid) return done(invalid);
  const supabase = await createSupabaseServer();
  if (!supabase) return done("unavailable");
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(AUTH_PATHS[lang].password)}`,
  });
  // Só o limite de envios aparece; qualquer outro erro dá a mesma resposta, para não revelar se a conta existe.
  if (error && authErrorCode(error) === "rate_limited") return done("rate_limited");
  return done("reset_sent");
}

/** Grava a senha nova depois que o link do e-mail abriu a sessão. */
export async function updatePassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  const lang = langOf(form.get("lang"));
  const password = String(form.get("password") ?? "");
  if (!password) return done("password_required");
  if (password.length < 8) return done("password_short");
  if (password !== String(form.get("password2") ?? "")) return done("password_mismatch");
  const supabase = await createSupabaseServer();
  if (!supabase) return done("unavailable");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return done(authErrorCode(error));
  redirect(AUTH_PATHS[lang].dashboard);
}

/**
 * "Entrar com o Google". Desligado por padrão (AUTH_GOOGLE_ENABLED=1 liga, depois de configurar o
 * provedor no Supabase). O Google devolve a pessoa em /auth/callback, que abre a sessão.
 */
export async function signInWithGoogle(_prev: AuthState, form: FormData): Promise<AuthState> {
  const { lang, dest } = readForm(form);
  const p = AUTH_PATHS[lang];
  if (!googleLoginEnabled()) redirect(p.login);
  const failed = `${p.login}?${p.errParam}=oauth_failed`;
  const supabase = await createSupabaseServer();
  if (!supabase) redirect(failed);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(dest)}` },
  });
  if (error || !data.url) redirect(failed);
  redirect(data.url);
}

export async function signOut(form?: FormData) {
  const lang = langOf(form?.get?.("lang"));
  const supabase = await createSupabaseServer();
  await supabase?.auth.signOut();
  redirect(AUTH_PATHS[lang].home);
}
