/*
 * Códigos e mensagens do login, do cadastro e da senha nova, em português e inglês.
 *
 * A tela nunca mostra texto vindo da URL ou do Supabase: só um código desta lista, que vira uma
 * mensagem fixa. Assim um link como /entrar?erro=<texto qualquer> não consegue pôr uma frase falsa
 * dentro da página.
 */

type Msg = { pt: string; en: string };

const MESSAGES = {
  // Erros do Supabase Auth (traduzidos por authErrorCode)
  invalid_credentials: { pt: "E-mail ou senha incorretos.", en: "Wrong email or password." },
  email_not_confirmed: {
    pt: "Seu e-mail ainda não foi confirmado. Use “Esqueci minha senha” para receber um link e entrar.",
    en: "Your email isn't confirmed yet. Use “Forgot password” to get a link and log in.",
  },
  email_exists: {
    pt: "Esse e-mail já tem conta. Entre com a sua senha ou use “Esqueci minha senha”.",
    en: "This email already has an account. Log in with your password or use “Forgot password”.",
  },
  same_password: {
    pt: "A senha nova precisa ser diferente da atual. Se você lembra da senha atual, pode só entrar com ela.",
    en: "Your new password must be different from the current one. If you remember the current one, just log in with it.",
  },
  weak_password: {
    pt: "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.",
    en: "Weak password. Use at least 8 characters, mixing letters and numbers.",
  },
  invalid_email: { pt: "Esse e-mail não parece válido. Confira se digitou certo.", en: "That email doesn't look valid. Check for typos." },
  rate_limited: {
    pt: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
    en: "Too many attempts in a row. Wait a few minutes and try again.",
  },
  signup_disabled: { pt: "Cadastro fechado no momento.", en: "Sign-ups are closed right now." },
  network: {
    pt: "Não conseguimos falar com o servidor de login. Tente de novo em instantes.",
    en: "We couldn't reach the login server. Try again in a moment.",
  },
  failed: { pt: "Não deu certo. Tente de novo em instantes.", en: "That didn't work. Try again in a moment." },

  // Erros do próprio site
  unavailable: { pt: "O login está indisponível no momento.", en: "Login is unavailable right now." },
  email_required: { pt: "Digite o seu e-mail.", en: "Enter your email." },
  password_required: { pt: "Digite a sua senha.", en: "Enter your password." },
  password_short: { pt: "A senha precisa ter pelo menos 8 caracteres.", en: "Your password needs at least 8 characters." },
  password_mismatch: { pt: "As duas senhas não são iguais.", en: "The two passwords don't match." },
  link_expired: {
    pt: "Esse link expirou ou foi aberto em outro navegador. Peça um novo em “Esqueci minha senha”.",
    en: "This link expired or was opened in another browser. Request a new one under “Forgot password”.",
  },
  oauth_failed: {
    pt: "Não deu para entrar com o Google. Tente de novo ou use e-mail e senha.",
    en: "We couldn't log you in with Google. Try again or use email and password.",
  },

  // Avisos (não são erro)
  confirm_email: {
    pt: "Conta criada. Confirme pelo link que enviamos ao seu e-mail.",
    en: "Account created. Confirm it with the link we sent to your email.",
  },
  reset_sent: {
    pt: "Se existir uma conta com esse e-mail, enviamos um link para criar uma senha nova. Use o link do e-mail mais recente.",
    en: "If an account exists for that email, we sent a link to create a new password. Use the link in the most recent email.",
  },
} satisfies Record<string, Msg>;

export type AuthCode = keyof typeof MESSAGES;

const INFO: ReadonlySet<AuthCode> = new Set<AuthCode>(["confirm_email", "reset_sent"]);

/** Códigos que podem chegar pela URL (?erro= / ?error=): só os que o próprio site manda assim. */
const FROM_URL: ReadonlySet<AuthCode> = new Set<AuthCode>(["link_expired", "oauth_failed"]);

export function isAuthCode(x: unknown): x is AuthCode {
  return typeof x === "string" && Object.prototype.hasOwnProperty.call(MESSAGES, x);
}

/** Mensagem fixa do código, no idioma da página. Código desconhecido: null (não mostra nada). */
export function authMessage(code: unknown, lang: "pt" | "en" = "pt"): string | null {
  return isAuthCode(code) ? MESSAGES[code][lang] : null;
}

export const isInfoCode = (code: AuthCode) => INFO.has(code);

/** Código lido da URL. Qualquer coisa fora da lista curta vira null. */
export function urlAuthCode(raw: unknown): AuthCode | null {
  return isAuthCode(raw) && FROM_URL.has(raw) ? raw : null;
}

/** Campo do formulário a que o erro se refere (para ligar a mensagem ao campo), ou null se é do formulário todo. */
export function authCodeField(code: AuthCode | null | undefined): "email" | "password" | "password2" | null {
  switch (code) {
    case "invalid_email":
    case "email_required":
    case "email_exists":
      return "email";
    case "password_required":
    case "password_short":
    case "weak_password":
    case "same_password":
      return "password";
    case "password_mismatch":
      return "password2";
    default:
      return null;
  }
}

type AuthErr = { code?: string; message?: string; status?: number } | null | undefined;

/** Traduz um erro do Supabase Auth em código. Usa error.code e cai para o texto em inglês nas versões antigas. */
export function authErrorCode(err: AuthErr): AuthCode {
  if (!err) return "failed";
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "invalid_credentials";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) return "email_not_confirmed";
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered") || msg.includes("already been registered"))
    return "email_exists";
  // "New password should be different..." também tem "password should": a senha repetida vem antes da fraca
  if (code === "same_password" || msg.includes("different from the old password")) return "same_password";
  if (code === "weak_password" || msg.includes("password should")) return "weak_password";
  if (code === "email_address_invalid" || code === "validation_failed" || msg.includes("invalid format") || msg.includes("is invalid"))
    return "invalid_email";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || err.status === 429 || msg.includes("rate limit"))
    return "rate_limited";
  if (code === "signup_disabled" || msg.includes("signups not allowed")) return "signup_disabled";
  if (msg.includes("fetch failed") || msg.includes("network")) return "network";
  return "failed";
}

/** Erro do Supabase em português. */
export const authErrorPt = (err: AuthErr): string => MESSAGES[authErrorCode(err)].pt;

/** O mesmo, em inglês. */
export const authErrorEn = (err: AuthErr): string => MESSAGES[authErrorCode(err)].en;

export const authError = (err: AuthErr, lang: "pt" | "en" = "pt") => (lang === "en" ? authErrorEn(err) : authErrorPt(err));
