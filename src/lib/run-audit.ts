import type { Lang } from "./lang";
import type { AuditReport } from "./report-types";

export function normalizeUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw || raw.length > 2048) return null;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withProto);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** O mesmo endereço com e sem "www." (para o botão "Tentar com www"). */
export function toggleWww(url: string): string | null {
  try {
    const u = new URL(url);
    u.hostname = u.hostname.startsWith("www.") ? u.hostname.slice(4) : `www.${u.hostname}`;
    return u.toString();
  } catch {
    return null;
  }
}

/** Endereço sem protocolo e sem a barra final, para mostrar na tela. */
export const displayHost = (url: string): string => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

/** Limites do plano que a API devolve no 402 (só o que a tela usa). */
export interface QuotaLimits {
  auditsPerMonth?: number;
  maxSitesPerMonth?: number;
  maxPagesPerAudit?: number;
}

/** Por que a análise não saiu. A tela mostra um cartão diferente para cada tipo. */
export type AuditFailure =
  /** a resposta não chegou (internet caiu, servidor fora do ar, tempo da rede) */
  | { kind: "network" }
  /** endereço recusado pela API (400) */
  | { kind: "invalid"; message?: string }
  /** cota do plano acabou (402) */
  | {
      kind: "quota";
      code: "quota_audits" | "quota_sites";
      message?: string;
      plan?: string;
      limits: QuotaLimits;
      usage: { audits?: number; sites?: number };
      /** caminho interno da página de planos (nunca um endereço de fora) */
      upgradeUrl?: string;
    }
  /** pedidos demais em pouco tempo (429); `retryAfterSec` vem do cabeçalho Retry-After */
  | { kind: "rate"; retryAfterSec: number | null; message?: string }
  /** o site analisado não respondeu como deveria (422/504), com a explicação da API */
  | { kind: "site"; status: number; code?: string; title?: string; message?: string; hint?: string }
  /** falha do nosso lado ou resposta inesperada */
  | { kind: "server"; status: number; title?: string; message?: string; hint?: string };

export class AuditError extends Error {
  constructor(public readonly failure: AuditFailure) {
    super("message" in failure && failure.message ? failure.message : failure.kind);
    this.name = "AuditError";
  }
}

/** Só aceita caminho interno ("/precos", "/en/pricing"): o link vem da API, mas não custa conferir. */
export function safeInternalPath(path: unknown): string | undefined {
  if (typeof path !== "string" || !/^\/(?![/\\])/.test(path) || /[\\\s]/.test(path)) return undefined;
  return path;
}

/** Retry-After em segundos: aceita número de segundos ou data HTTP. Null quando não dá para ler. */
export function parseRetryAfter(value: string | null | undefined, now: number = Date.now()): number | null {
  if (!value) return null;
  const v = value.trim();
  const day = 24 * 3600;
  if (/^\d+$/.test(v)) return Math.min(Number(v), day);
  const at = Date.parse(v);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.min(Math.ceil((at - now) / 1000), day));
}

const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Traduz uma resposta de erro da API em AuditFailure. Separado para dar para testar sem rede. */
export function failureFromResponse(status: number, body: unknown, retryAfter?: string | null): AuditFailure {
  const b = obj(body);
  const message = str(b.error);
  if (status === 400) return { kind: "invalid", message };
  if (status === 402) {
    const limits = obj(b.limits);
    const usage = obj(b.usage);
    return {
      kind: "quota",
      code: b.code === "quota_sites" ? "quota_sites" : "quota_audits",
      message,
      plan: str(b.plan),
      limits: {
        auditsPerMonth: num(limits.auditsPerMonth),
        maxSitesPerMonth: num(limits.maxSitesPerMonth),
        maxPagesPerAudit: num(limits.maxPagesPerAudit),
      },
      usage: { audits: num(usage.audits), sites: num(usage.sites) },
      upgradeUrl: safeInternalPath(b.upgradeUrl),
    };
  }
  if (status === 429) return { kind: "rate", retryAfterSec: parseRetryAfter(retryAfter), message };
  if (status === 422 || status === 504)
    return { kind: "site", status, code: str(b.code), title: str(b.title), message, hint: str(b.hint) };
  return { kind: "server", status, title: str(b.title), message, hint: str(b.hint) };
}

/**
 * Chama POST /api/audit { url } -> AuditReport (de alguns segundos a ~5 min, conforme o plano).
 * Qualquer falha vira AuditError com o tipo do problema; a tela decide o que mostrar.
 * O relatório de exemplo só aparece em desenvolvimento (rota ausente ou rede fora): em produção,
 * mostrar um relatório inventado no lugar de um erro enganaria quem está testando a ferramenta.
 */
export async function runAudit(
  url: string,
  lang: Lang = "pt",
  opts: { devMock?: boolean; competitorUrl?: string } = {},
): Promise<{ report: AuditReport; isMock: boolean }> {
  const devMock = opts.devMock ?? process.env.NODE_ENV === "development";
  let res: Response | null = null;
  try {
    res = await fetch("/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        lang,
        ...(opts.competitorUrl?.trim() ? { competitorUrl: opts.competitorUrl.trim() } : {}),
      }),
    });
  } catch {
    res = null;
  }

  if (res?.ok) {
    const report = (await res.json().catch(() => null)) as AuditReport | null;
    if (report && typeof report === "object" && typeof report.score === "number") return { report, isMock: false };
    throw new AuditError({ kind: "server", status: res.status });
  }

  if (devMock && (!res || res.status === 404)) {
    const { mockReport } = await import("./mock-report");
    await new Promise((r) => setTimeout(r, 1500));
    return { report: mockReport(url), isMock: true };
  }

  if (!res) throw new AuditError({ kind: "network" });
  const body = await res.json().catch(() => ({}));
  throw new AuditError(failureFromResponse(res.status, body, res.headers.get("retry-after")));
}

/** Chave do último relatório na aba (sessionStorage): sobrevive a recarregar, some ao fechar a aba. */
export const SAVED_AUDIT_KEY = "hedoseo:ultima-auditoria:v1";

export interface SavedAudit {
  /** endereço analisado */
  url: string;
  /** quando o relatório chegou (ISO 8601) */
  savedAt: string;
  lang: Lang;
  report: AuditReport;
}

/** Lê o relatório guardado; null se não existir, for de outro idioma ou estiver corrompido. */
export function parseSavedAudit(raw: string | null, lang: Lang): SavedAudit | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<SavedAudit>;
    if (v.lang !== lang || typeof v.url !== "string" || typeof v.savedAt !== "string") return null;
    const r = v.report;
    if (!r || typeof r !== "object" || typeof r.score !== "number" || !Array.isArray(r.issues)) return null;
    return v as SavedAudit;
  } catch {
    return null;
  }
}

/** ?url= do link (guias, e-mails, anúncios): endereço já normalizado, ou null se vazio ou inválido. */
export function urlFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get("url");
  return raw ? normalizeUrl(raw) : null;
}

/** A landing passa o endereço no fragmento, que não é enviado ao servidor na navegação. */
export function prefilledSiteFromHash(hash: string): string | null {
  const raw = new URLSearchParams(hash.replace(/^#/, "")).get("site");
  const value = raw?.trim();
  return value && value.length <= 2048 ? value : null;
}

/** Cookie de sessão do Supabase (não é httpOnly): diz, sem ir ao servidor, se há alguém logado neste navegador. */
export function hasSessionCookie(cookie: string): boolean {
  return /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=[^;]/.test(cookie);
}
