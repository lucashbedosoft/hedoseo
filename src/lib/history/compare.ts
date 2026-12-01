import { ALL_CHECKS } from "../checks";
import type { AuditReport, Issue, Severity } from "../report-types";

/** Versão do motor em que cada check entrou (para não alertar checks recém-criados como "novos problemas"). */
const CHECK_SINCE = new Map(ALL_CHECKS.map((c) => [c.id, c.since ?? 1]));

/** Diferença entre duas auditorias do mesmo site. Funções puras, sem banco. */
export interface AuditComparison {
  previousScore: number;
  currentScore: number;
  /** positivo = melhorou */
  scoreDelta: number;
  /** problemas que não existiam na auditoria anterior */
  newIssues: Issue[];
  /** problemas da anterior que sumiram */
  resolvedIssues: Issue[];
  /** problemas que continuam, mas afetam mais páginas */
  worsenedIssues: { issue: Issue; previousCount: number }[];
}

/**
 * Regra do alerta por e-mail [SUPOSIÇÃO]: avisa quando a nota cai 5 pontos ou mais,
 * ou quando aparece um problema crítico que não existia antes.
 */
export const ALERT_SCORE_DROP = 5;

export function compareAudits(previous: AuditReport, current: AuditReport): AuditComparison {
  const prevById = new Map(previous.issues.map((i) => [i.id, i]));
  const currIds = new Set(current.issues.map((i) => i.id));
  const worsenedIssues: AuditComparison["worsenedIssues"] = [];
  const newIssues: Issue[] = [];
  for (const issue of current.issues) {
    const prev = prevById.get(issue.id);
    if (!prev) {
      // Check que não existia quando a auditoria anterior rodou: não é problema novo do site.
      if ((CHECK_SINCE.get(issue.id) ?? 1) > (previous.engineVersion ?? 1)) continue;
      newIssues.push(issue);
    }
    else if (issue.affectedUrls.length > prev.affectedUrls.length) {
      worsenedIssues.push({ issue, previousCount: prev.affectedUrls.length });
    }
  }
  return {
    previousScore: previous.score,
    currentScore: current.score,
    scoreDelta: current.score - previous.score,
    newIssues,
    resolvedIssues: previous.issues.filter((i) => !currIds.has(i.id)),
    worsenedIssues,
  };
}

export function shouldAlert(c: AuditComparison): boolean {
  return c.scoreDelta <= -ALERT_SCORE_DROP || c.newIssues.some((i) => i.severity === "critical");
}

export function countBySeverity(issues: Issue[]): Record<Severity, number> {
  const counts: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
  for (const i of issues) counts[i.severity]++;
  return counts;
}
