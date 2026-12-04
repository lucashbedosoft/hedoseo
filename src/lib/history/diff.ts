import { applyMuted } from "../muted";
import type { AuditReport, Issue } from "../report-types";
import { compareAudits } from "./compare";

/** Comparação com a auditoria anterior, como o dono do site a vê (avisos silenciados fora). */
export interface AuditDiff {
  previousScore: number;
  currentScore: number;
  /** positivo = melhorou */
  scoreDelta: number;
  newIssues: Issue[];
  fixedIssues: Issue[];
  /** continuam abertos, mas afetam mais páginas */
  worsened: { issue: Issue; previousCount: number }[];
  /** quantos problemas já existiam na anterior e seguem abertos */
  stillOpen: number;
}

/**
 * Diferença entre duas auditorias guardadas do mesmo site, sem novo rastreio. Os silenciados saem dos dois
 * lados (e a nota é refeita sem eles), dicas não contam, e um check criado depois da auditoria anterior
 * não vira "novo" (mesma regra do alerta semanal).
 */
export function diffAudits(previous: AuditReport, current: AuditReport, mutedIds: Iterable<string> = []): AuditDiff {
  const ids = [...mutedIds];
  const prev = ids.length ? applyMuted(previous, ids) : previous;
  const curr = ids.length ? applyMuted(current, ids) : current;
  const c = compareAudits(prev, curr);
  const prevIds = new Set(prev.issues.filter((i) => !i.advisory).map((i) => i.id));
  const stillOpen = curr.issues.filter((i) => !i.advisory && prevIds.has(i.id)).length;
  return {
    previousScore: c.previousScore,
    currentScore: c.currentScore,
    scoreDelta: c.scoreDelta,
    newIssues: c.newIssues,
    fixedIssues: c.resolvedIssues,
    worsened: c.worsenedIssues,
    stillOpen,
  };
}
