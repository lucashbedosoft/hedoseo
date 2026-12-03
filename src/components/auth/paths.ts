import type { Lang } from "@/lib/lang";
import { safeNext, safeSiteUrl } from "@/lib/safe-redirect";

/*
 * Endereços e parâmetros do login, usados pela tela (servidor e navegador) e pelas ações.
 * Sem "use server" e sem segredo: pode ser importado dos dois lados.
 */

export type Mode = "entrar" | "criar" | "senha";

export const AUTH_PATHS = {
  pt: {
    login: "/entrar",
    password: "/entrar/senha",
    dashboard: "/painel",
    audit: "/auditoria",
    home: "/",
    terms: "/termos",
    privacy: "/privacidade",
    modeParam: "modo",
    errParam: "erro",
    modes: { entrar: "", criar: "criar", senha: "senha" },
  },
  en: {
    login: "/en/login",
    password: "/en/login/password",
    dashboard: "/en/dashboard",
    audit: "/en/audit",
    home: "/en",
    terms: "/en/terms",
    privacy: "/en/privacy",
    modeParam: "mode",
    errParam: "error",
    modes: { entrar: "", criar: "signup", senha: "reset" },
  },
} as const;

// ?modo= e ?mode= aceitam os nomes dos dois idiomas: um link /entrar?mode=signup também abre "Criar conta".
const MODE_ALIASES: Record<string, Mode> = {
  criar: "criar",
  cadastro: "criar",
  cadastrar: "criar",
  signup: "criar",
  "sign-up": "criar",
  register: "criar",
  senha: "senha",
  esqueci: "senha",
  reset: "senha",
  forgot: "senha",
};

/** Aba pedida pela URL. Qualquer outro valor abre "Entrar". */
export function parseMode(raw: unknown): Mode {
  return typeof raw === "string" ? (MODE_ALIASES[raw.trim().toLowerCase()] ?? "entrar") : "entrar";
}

const DASHBOARDS: readonly string[] = [AUTH_PATHS.pt.dashboard, AUTH_PATHS.en.dashboard];

/**
 * Para onde a pessoa vai depois de entrar ou criar a conta.
 * - ?next= de um caminho do próprio site vence, exceto o painel "puro" quando há ?url=;
 * - com ?url= (o site que ela auditou), volta para a auditoria desse site;
 * - sem nada, vai para o painel do idioma da página.
 */
export function authDestination(lang: Lang, next: unknown, url: unknown): string {
  const p = AUTH_PATHS[lang];
  const n = safeNext(next, "");
  const site = safeSiteUrl(url);
  if (site && (n === "" || DASHBOARDS.includes(n))) return `${p.audit}?url=${encodeURIComponent(site)}`;
  return n || p.dashboard;
}

/** Link para outra aba da mesma tela, sem perder next, url e e-mail. */
export function authHref(lang: Lang, mode: Mode, keep: { next?: string; url?: string | null; email?: string }): string {
  const p = AUTH_PATHS[lang];
  const q = new URLSearchParams();
  if (mode !== "entrar") q.set(p.modeParam, p.modes[mode]);
  if (keep.next) q.set("next", keep.next);
  if (keep.url) q.set("url", keep.url);
  if (keep.email) q.set("email", keep.email);
  const s = q.toString();
  return s ? `${p.login}?${s}` : p.login;
}

/** E-mail vindo da URL (?email=), só para preencher o campo. */
export function cleanEmail(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  return s.length <= 254 && !/[\u0000-\u001f\u007f<>]/.test(s) ? s : "";
}

/**
 * "Entrar com o Google" fica desligado até o dono configurar o provedor no Supabase e pôr
 * AUTH_GOOGLE_ENABLED=1 nas variáveis da Vercel. Só faz sentido no servidor (no navegador é sempre false).
 */
export const googleLoginEnabled = () => process.env.AUTH_GOOGLE_ENABLED === "1";
