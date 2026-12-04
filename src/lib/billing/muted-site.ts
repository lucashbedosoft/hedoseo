import { normalizeInputUrl } from "@/lib/crawler/url";
import { applyMuted } from "@/lib/muted";
import type { AuditReport } from "@/lib/report-types";
import type { Billing } from "./billing";
import { siteKey } from "./billing";

/** Host normalizado de um site digitado pela pessoa (minúsculas, sem "www."). Lança se não for um endereço http(s). */
export function mutedHostOf(input: string): string {
  const host = siteKey(normalizeInputUrl(input));
  // "ftp://a.com" vira o host "ftp" na normalização comum; um site de verdade tem ponto no nome
  if (!host.includes(".")) throw new Error("Site inválido");
  return host;
}

/**
 * O relatório como o dono do site o vê: avisos silenciados fora da nota e da lista, e `mutedSite` ligado para
 * a tela oferecer "Silenciar". Se não der para ler os silenciados, devolve o relatório como veio (sem a ação):
 * silenciar nunca deve esconder o relatório.
 */
export async function reportForOwner(billing: Pick<Billing, "listMuted">, accountId: string, report: AuditReport): Promise<AuditReport> {
  try {
    const host = mutedHostOf(report.url);
    return applyMuted(report, await billing.listMuted(accountId, host), host);
  } catch (err) {
    console.error("[muted] falha ao ler avisos silenciados", err);
    return report;
  }
}

/** Ids silenciados pela conta no site do relatório. Se não der para ler, lista vazia (nunca esconde o relatório). */
export async function mutedIdsFor(billing: Pick<Billing, "listMuted">, accountId: string, url: string): Promise<string[]> {
  try {
    return await billing.listMuted(accountId, mutedHostOf(url));
  } catch (err) {
    console.error("[muted] falha ao ler avisos silenciados", err);
    return [];
  }
}
