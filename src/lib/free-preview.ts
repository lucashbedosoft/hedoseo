import type { AuditReport, FreeAuditPreview, Issue, Severity } from "./report-types";

/** [SUPOSIÇÃO] Quantos problemas a auditoria grátis mostra por completo. */
export const FREE_ISSUE_LIMIT = 3;

function countBySeverity(issues: Issue[]) {
  const out: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
  for (const i of issues) out[i.severity]++;
  return { issues: issues.length, ...out };
}

/** Corta o relatório completo na prévia grátis. `report.issues` já vem em ordem de prioridade. */
export function toFreePreview(report: AuditReport, limit = FREE_ISSUE_LIMIT): FreeAuditPreview {
  const shown = report.issues.slice(0, limit);
  const hidden = report.issues.slice(limit);
  return {
    url: report.url,
    scannedAt: report.scannedAt,
    pagesCrawled: report.pagesCrawled,
    score: report.score,
    categories: report.categories,
    totals: countBySeverity(report.issues),
    topIssues: shown.map((i) => ({
      id: i.id,
      category: i.category,
      severity: i.severity,
      title: i.title,
      description: i.description,
      recommendation: i.recommendation,
      affectedCount: i.affectedUrls.length,
      exampleUrl: i.affectedUrls[0] ?? null,
    })),
    // Dos demais vai só o nome e a gravidade: a pessoa vê a lista inteira do que foi achado,
    // mas a explicação, as páginas e a correção ficam para depois do cadastro.
    otherIssues: hidden.map((i) => ({ severity: i.severity, category: i.category, title: i.title })),
    locked: countBySeverity(hidden),
    geo: report.geo,
    loss: report.loss && { minBRL: report.loss.minBRL, maxBRL: report.loss.maxBRL, headline: report.loss.headline },
    checksRun: report.checksRun,
    planAdvice: report.planAdvice,
    lang: report.lang,
  };
}
