import type { Lang } from "./lang";
import type { AuditReport } from "./report-types";
import { mockReport } from "./mock-report";

export function normalizeUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withProto);
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export class AuditError extends Error {}

/**
 * Chama POST /api/audit { url } -> AuditReport (leva de 5 a 45 s).
 * Erros 400/422/500 vêm como { error } e são mostrados ao usuário.
 * SUPOSIÇÃO: se a rota não existir (404) ou a rede falhar, usa o relatório
 * de exemplo para a interface continuar navegável em desenvolvimento.
 */
export async function runAudit(url: string, lang: Lang = "pt"): Promise<{ report: AuditReport; isMock: boolean }> {
  let res: Response | null = null;
  try {
    res = await fetch("/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, lang }),
    });
  } catch {
    res = null;
  }

  if (res?.ok) return { report: (await res.json()) as AuditReport, isMock: false };
  if (res && res.status !== 404) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; title?: string; hint?: string };
    const parts = [body.title && `${body.title}.`, body.error, body.hint].filter(Boolean);
    const fallback = lang === "en" ? "We couldn't analyze this site. Please try again." : "Não foi possível analisar esse site. Tente novamente.";
    throw new AuditError(parts.length ? parts.join(" ") : fallback);
  }

  await new Promise((r) => setTimeout(r, 3000));
  return { report: mockReport(url), isMock: true };
}
