/**
 * Traduz os erros do Supabase Auth para mensagens curtas em português.
 * Usa o código (error.code) quando existe e cai para o texto em inglês nas versões antigas.
 */
export function authErrorPt(err: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!err) return "Não deu certo. Tente de novo.";
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed"))
    return "Seu e-mail ainda não foi confirmado. Use “Esqueci minha senha” para receber um link e entrar.";
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered") || msg.includes("already been registered"))
    return "Esse e-mail já tem conta. Entre com a sua senha ou use “Esqueci minha senha”.";
  // "New password should be different..." também tem "password should": a senha repetida vem antes da fraca
  if (code === "same_password" || msg.includes("different from the old password"))
    return "A senha nova precisa ser diferente da atual. Se você lembra da senha atual, pode só entrar com ela.";
  if (code === "weak_password" || msg.includes("password should"))
    return "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.";
  if (code === "email_address_invalid" || code === "validation_failed" || msg.includes("invalid format") || msg.includes("is invalid"))
    return "Esse e-mail não parece válido. Confira se digitou certo.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || err.status === 429 || msg.includes("rate limit"))
    return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
  if (code === "signup_disabled" || msg.includes("signups not allowed")) return "Cadastro fechado no momento.";
  if (msg.includes("fetch failed") || msg.includes("network")) return "Não conseguimos falar com o servidor de login. Tente de novo em instantes.";
  return "Não deu certo. Tente de novo em instantes.";
}

/** O mesmo, em inglês. */
export function authErrorEn(err: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!err) return "That didn't work. Please try again.";
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "Wrong email or password.";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed"))
    return "Your email isn't confirmed yet. Use “Forgot password” to get a link and log in.";
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered") || msg.includes("already been registered"))
    return "This email already has an account. Log in with your password or use “Forgot password”.";
  // "New password should be different..." also contains "password should": the repeated password goes first
  if (code === "same_password" || msg.includes("different from the old password"))
    return "Your new password must be different from the current one. If you remember the current one, just log in with it.";
  if (code === "weak_password" || msg.includes("password should")) return "Weak password. Use at least 8 characters, mixing letters and numbers.";
  if (code === "email_address_invalid" || code === "validation_failed" || msg.includes("invalid format") || msg.includes("is invalid"))
    return "That email doesn't look valid. Check for typos.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || err.status === 429 || msg.includes("rate limit"))
    return "Too many attempts in a row. Wait a few minutes and try again.";
  if (code === "signup_disabled" || msg.includes("signups not allowed")) return "Sign-ups are closed right now.";
  if (msg.includes("fetch failed") || msg.includes("network")) return "We couldn't reach the login server. Try again in a moment.";
  return "That didn't work. Try again in a moment.";
}

export const authError = (err: Parameters<typeof authErrorPt>[0], lang: "pt" | "en" = "pt") =>
  lang === "en" ? authErrorEn(err) : authErrorPt(err);
