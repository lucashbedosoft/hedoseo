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
  if (code === "weak_password" || msg.includes("password should"))
    return "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.";
  if (code === "email_address_invalid" || code === "validation_failed" || msg.includes("invalid format") || msg.includes("is invalid"))
    return "Esse e-mail não parece válido. Confira se digitou certo.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || err.status === 429 || msg.includes("rate limit"))
    return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
  if (code === "signup_disabled" || msg.includes("signups not allowed")) return "Cadastro fechado no momento.";
  if (code === "same_password") return "A nova senha precisa ser diferente da anterior.";
  if (msg.includes("fetch failed") || msg.includes("network")) return "Não conseguimos falar com o servidor de login. Tente de novo em instantes.";
  return "Não deu certo. Tente de novo em instantes.";
}
