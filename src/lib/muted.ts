import { estimateLoss } from "./loss";
import { planAdvice } from "./plan-advice";
import type { AuditReport, Issue } from "./report-types";
import { scoreReport } from "./scoring";

/** Mesmo site = mesmo host, sem "www." (a regra da contagem de sites do plano, ver siteKey em billing.ts). */
const hostOf = (url: string): string | null => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
};

/**
 * Endereços da página inicial, para os tetos de "bloqueio" da nota. O relatório não guarda o crawl,
 * então vale o endereço pedido, a origem e qualquer URL afetada que seja a raiz do mesmo site
 * (cobre http/https e www que redirecionam).
 */
function homeUrlsOf(report: AuditReport, issues: Issue[]): string[] {
  const host = hostOf(report.url);
  const urls = new Set<string>([report.url]);
  try {
    urls.add(new URL(report.url).origin);
  } catch {
    // url inválida: só o que veio no relatório
  }
  for (const i of issues) {
    for (const u of i.affectedUrls) {
      try {
        const p = new URL(u);
        if (p.pathname === "/" && !p.search && hostOf(u) === host) urls.add(u);
      } catch {
        // ignora
      }
    }
  }
  return [...urls];
}

/**
 * Visão do relatório para quem silenciou avisos neste site. Os silenciados saem de `issues` e vão para
 * `muted`; a nota, as notas por área, a perda em R$ e o conselho de plano são refeitos sem eles (o impacto
 * e a saúde das páginas saem de `issues`, então acompanham). Não altera o relatório recebido.
 *
 * Funciona nos dois sentidos: junta `issues` e `muted` antes de separar, então silenciar e voltar a mostrar
 * dão o mesmo resultado no servidor e no navegador. Sem nenhum aviso silenciado (antes e agora), a nota
 * original fica como está.
 */
export function applyMuted(report: AuditReport, mutedIds: Iterable<string>, site?: string): AuditReport {
  const ids = new Set(mutedIds);
  const all = [...report.issues, ...(report.muted ?? [])];
  const muted = all.filter((i) => ids.has(i.id));
  const issues = all.filter((i) => !ids.has(i.id));
  const base: AuditReport = { ...report, issues, ...(site && { mutedSite: site }) };
  delete base.muted;
  if (muted.length === 0 && !report.muted?.length) return base;

  const { score, categories } = scoreReport(issues, report.pagesCrawled, { homeUrls: homeUrlsOf(report, all) });
  const a = report.loss?.assumptions;
  const loss = a
    ? estimateLoss(issues, report.pagesCrawled, a, report.lang ?? "pt").total
    : undefined;
  const next: AuditReport = {
    ...base,
    score,
    categories,
    ...(muted.length > 0 && { muted }),
    ...(report.planAdvice && { planAdvice: planAdvice({ issues, loss, pagesCrawled: report.pagesCrawled }, report.lang ?? "pt") }),
  };
  if (loss) next.loss = loss;
  else delete next.loss;
  return next;
}
