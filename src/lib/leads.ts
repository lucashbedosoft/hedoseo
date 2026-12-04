import { createHmac, timingSafeEqual } from "node:crypto";
import { PRICES_USD } from "./billing/prices-usd";
import { SITE_HOST } from "./site";
import type { FreeAuditPreview, Impact, Severity } from "./report-types";

/**
 * Contatos (leads) da auditoria grátis.
 *
 * A auditoria grátis não é gravada no banco. Para o e-mail do relatório usar dados confiáveis,
 * o servidor devolve junto com a prévia um resumo assinado (HMAC). O navegador manda esse
 * resumo de volta com o e-mail: se a assinatura não bate, o contato é salvo sem resumo e
 * nenhum e-mail sai. Assim ninguém usa o formulário para mandar texto próprio a terceiros.
 */

export interface LeadSummary {
  url: string;
  score: number;
  lang: "pt" | "en";
  totals: { issues: number; critical: number; warning: number; notice: number; advisory?: number };
  /** quantos problemas há de cada impacto (ausente em resumos antigos) */
  impact?: Record<Impact, number>;
  /** só existe quando a pessoa informou os números do negócio */
  loss?: { minBRL: number; maxBRL: number };
  /** Até 8 problemas (dicas fora), os mais urgentes primeiro: só gravidade e nome. */
  issues: { severity: Severity; title: string }[];
  /** quando a auditoria rodou (ms desde 1970), para o resumo expirar */
  at: number;
}

/** Depois de 24 h o resumo não vale mais: a pessoa precisa rodar a auditoria de novo. */
export const LEAD_TOKEN_MAX_AGE_MS = 24 * 3_600_000;

export function leadSummaryOf(p: FreeAuditPreview, now = Date.now()): LeadSummary {
  return {
    url: p.url,
    score: p.score,
    lang: p.lang ?? "pt",
    totals: p.totals,
    ...(p.impact && { impact: p.impact }),
    loss: p.loss && p.loss.maxBRL > 0 ? { minBRL: p.loss.minBRL, maxBRL: p.loss.maxBRL } : undefined,
    issues: [
      ...p.topIssues.map((i) => ({ severity: i.severity, title: i.title })),
      ...p.otherIssues.filter((i) => !i.advisory).map((i) => ({ severity: i.severity, title: i.title })),
    ].slice(0, 8),
    at: now,
  };
}

/** Chave da assinatura: LEAD_TOKEN_SECRET ou, na falta dela, o IP_HASH_SALT (com prefixo próprio). */
export function leadSecret(env: Record<string, string | undefined> = process.env): string | null {
  const base = env.LEAD_TOKEN_SECRET || env.IP_HASH_SALT;
  return base ? `hedoseo-lead:${base}` : null;
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest();

export function signLeadSummary(s: LeadSummary, secret: string): string {
  const data = b64(JSON.stringify(s));
  return `${data}.${b64(mac(data, secret))}`;
}

export function verifyLeadToken(token: string | undefined | null, secret: string | null, now = Date.now()): LeadSummary | null {
  if (!token || !secret || token.length > 8_000) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = mac(data, secret);
  const got = Buffer.from(sig, "base64url");
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
  try {
    const s = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as LeadSummary;
    if (typeof s.at !== "number" || now - s.at > LEAD_TOKEN_MAX_AGE_MS || s.at - now > 60_000) return null;
    return s;
  } catch {
    return null;
  }
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const SEV = {
  pt: { critical: "Crítico", warning: "Atenção", notice: "Melhoria" },
  en: { critical: "Critical", warning: "Warning", notice: "Improvement" },
} as const;

/** E-mail com o resumo da auditoria grátis. Puro, testável. */
export function buildLeadEmail(s: LeadSummary, appUrl: string) {
  const en = s.lang === "en";
  let host = s.url;
  try {
    host = new URL(s.url).host;
  } catch {
    /* mantém a URL como veio */
  }
  const money = (v: number) => (en ? `R$ ${Math.round(v).toLocaleString("en-US")}` : `R$ ${Math.round(v).toLocaleString("pt-BR")}`);
  const signup = en ? `${appUrl}/en/login?mode=signup&next=%2Fen%2Fdashboard` : `${appUrl}/entrar?modo=criar&next=%2Fpainel`;
  const pricing = en ? `${appUrl}/en/pricing` : `${appUrl}/precos`;
  const sev = SEV[en ? "en" : "pt"];

  const subject = en ? `${host}: SEO score ${s.score}/100 and what to fix first` : `${host}: nota de SEO ${s.score}/100 e o que corrigir primeiro`;
  const intro = en
    ? `Here is the summary of the free SEO audit of ${host}.`
    : `Aqui está o resumo da auditoria de SEO grátis de ${host}.`;
  const n = s.totals.issues;
  const scoreLine = en
    ? `Score: ${s.score}/100 · ${n} ${n === 1 ? "issue" : "issues"} found`
    : `Nota: ${s.score}/100 · ${n} ${n === 1 ? "problema encontrado" : "problemas encontrados"}`;
  const im = s.impact;
  const impactLine = im
    ? en
      ? `Impact on traffic: ${im.high} high · ${im.medium} medium · ${im.low} low.`
      : `Impacto no tráfego: ${im.high} alto · ${im.medium} médio · ${im.low} baixo.`
    : "";
  // Só existe quando a pessoa informou os números do negócio (ver loss.ts)
  const lossLine = s.loss
    ? en
      ? `Estimated loss with the numbers you entered: between ${money(s.loss.minBRL)} and ${money(s.loss.maxBRL)} per month.`
      : `Perda estimada com os números que você informou: entre ${money(s.loss.minBRL)} e ${money(s.loss.maxBRL)} por mês.`
    : "";
  const listTitle = en ? "Issues found" : "Problemas encontrados";
  const cta = en
    ? "Create your free account to see every affected page and how to fix each issue:"
    : "Crie sua conta grátis para ver todas as páginas afetadas e como corrigir cada problema:";
  const ctaBtn = en ? "Create free account" : "Criar conta grátis";
  const plans = en
    ? `From $${PRICES_USD.starter.month}/month, every issue comes with a ready-to-paste fix: ${pricing}`
    : `A partir de R$ 50/mês, todos os problemas vêm com a correção pronta para colar: ${pricing}`;
  const footer = en
    ? `You got this email because you entered your address after a free audit on ${SITE_HOST}. Don't want more emails? Reply with STOP.`
    : `Você recebeu este e-mail porque informou seu endereço depois de uma auditoria grátis em ${SITE_HOST}. Não quer mais receber? Responda com SAIR.`;

  const text = [
    intro,
    "",
    scoreLine,
    ...(impactLine ? [impactLine] : []),
    ...(lossLine ? [lossLine] : []),
    "",
    `${listTitle}:`,
    ...s.issues.map((i) => `- [${sev[i.severity]}] ${i.title}`),
    "",
    cta,
    signup,
    "",
    plans,
    "",
    footer,
  ].join("\n");

  const html = `<!doctype html><html lang="${en ? "en" : "pt-BR"}"><body style="margin:0;background:#f4f1ea;font-family:Arial,Helvetica,sans-serif;color:#1c1a17">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<p style="font-size:13px;letter-spacing:.18em;color:#8a7a55;margin:0 0 24px"><b>HEDOSEO</b></p>
<p style="font-size:16px;line-height:1.5">${esc(intro)}</p>
<p style="font-size:28px;margin:20px 0 4px"><b>${s.score}</b><span style="font-size:16px;color:#6b665c">/100</span></p>
<p style="font-size:14px;color:#6b665c;margin:0 0 16px">${esc(scoreLine)}${impactLine ? `<br>${esc(impactLine)}` : ""}</p>
${lossLine ? `<p style="font-size:15px;line-height:1.5;background:#fff;border-left:3px solid #c2a878;padding:12px 14px">${esc(lossLine)}</p>` : ""}
<p style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#8a7a55;margin:28px 0 8px">${esc(listTitle)}</p>
<ul style="padding-left:18px;font-size:15px;line-height:1.6;margin:0">${s.issues.map((i) => `<li><b>${esc(sev[i.severity])}:</b> ${esc(i.title)}</li>`).join("")}</ul>
<p style="font-size:15px;line-height:1.5;margin-top:28px">${esc(cta)}</p>
<p><a href="${esc(signup)}" style="display:inline-block;background:#1c1a17;color:#ebe5d8;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px">${esc(ctaBtn)}</a></p>
<p style="font-size:14px;line-height:1.5;color:#6b665c">${esc(plans.split(": ")[0])}: <a href="${esc(pricing)}" style="color:#1c1a17">${esc(pricing.replace(/^https?:\/\//, ""))}</a></p>
<p style="font-size:12px;line-height:1.5;color:#8b867c;margin-top:32px">${esc(footer)}</p>
</div></body></html>`;

  return { subject, text, html };
}
