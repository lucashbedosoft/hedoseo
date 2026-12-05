import { countByImpact } from "./loss";
import { isTemplateIssue } from "./report-meta";
import type { AuditReport, FreeAuditPreview, Issue, Severity } from "./report-types";

/** [SUPOSIÇÃO] Quantos problemas a auditoria grátis mostra por completo. */
export const FREE_ISSUE_LIMIT = 3;

/** Conta só problemas: dicas (advisory) não são problema e ficam à parte. */
function countBySeverity(issues: Issue[]) {
  const out: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
  const problems = issues.filter((i) => !i.advisory);
  for (const i of problems) out[i.severity]++;
  return { issues: problems.length, ...out };
}

const IMPACT_RANK = { high: 0, medium: 1, low: 2 } as const;

/**
 * "Comece por aqui" abre pelo maior impacto, como no relatório completo. Dentro do mesmo impacto
 * fica a ordem de prioridade do relatório (o sort é estável).
 */
function byImpact(a: Issue, b: Issue): number {
  return (a.impact ? IMPACT_RANK[a.impact] : 3) - (b.impact ? IMPACT_RANK[b.impact] : 3);
}

/**
 * Corta o relatório completo na prévia grátis. `report.issues` já vem em ordem de prioridade
 * (problemas antes das dicas). Os detalhes vão só para os primeiros problemas; dicas nunca ocupam
 * esse espaço.
 */
export function toFreePreview(report: AuditReport, limit = FREE_ISSUE_LIMIT): FreeAuditPreview {
  const problems = report.issues.filter((i) => !i.advisory).sort(byImpact);
  const tips = report.issues.filter((i) => i.advisory);
  const shown = problems.slice(0, limit);
  const hidden = [...problems.slice(limit), ...tips];
  return {
    url: report.url,
    scannedAt: report.scannedAt,
    pagesCrawled: report.pagesCrawled,
    score: report.score,
    categories: report.categories,
    totals: { ...countBySeverity(report.issues), advisory: tips.length },
    impact: countByImpact(problems),
    topIssues: shown.map((i) => ({
      id: i.id,
      category: i.category,
      severity: i.severity,
      title: i.title,
      description: i.description,
      recommendation: i.recommendation,
      affectedCount: i.affectedUrls.length,
      exampleUrl: i.affectedUrls[0] ?? null,
      ...(i.impact && { impact: i.impact }),
      ...(isTemplateIssue(i.affectedUrls.length, report.coverage?.crawled ?? 0) && { template: true }),
    })),
    // Dos demais vai só o nome, a gravidade e o impacto: a pessoa vê a lista inteira do que foi
    // achado, mas a explicação, as páginas e a correção ficam para depois do cadastro.
    otherIssues: hidden.map((i) => ({
      severity: i.severity,
      category: i.category,
      title: i.title,
      ...(i.impact && { impact: i.impact }),
      ...(i.advisory && { advisory: true }),
    })),
    locked: countBySeverity(hidden),
    geo: report.geo,
    ...(report.loss && { loss: { minBRL: report.loss.minBRL, maxBRL: report.loss.maxBRL, headline: report.loss.headline } }),
    checksRun: report.checksRun,
    planAdvice: report.planAdvice,
    lang: report.lang,
  };
}
