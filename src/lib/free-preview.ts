import { AI_CATEGORIES } from "./history/compare";
import type { AuditReport, FreeAuditPreview, Issue, PreviewIssue, Severity } from "./report-types";
import { FREE_UNLOCKED_FIXES } from "./plan-features";

/** [SUPOSIÇÃO] Quantos problemas a auditoria grátis mostra por completo. */
export const FREE_ISSUE_LIMIT = 3;
/** Quantos nomes de problemas bloqueados aparecem (o resto vira só contagem). */
export const LOCKED_TITLES_LIMIT = 12;

function countBySeverity(issues: Issue[]) {
  const out: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
  for (const i of issues) out[i.severity]++;
  return { issues: issues.length, ...out };
}

/** Onde o problema pesa. Dados estruturados e busca com IA afetam as duas frentes. */
export function affectsOf(issue: Pick<Issue, "category">): PreviewIssue["affects"] {
  if (issue.category === "ai-search") return ["ai"];
  if (AI_CATEGORIES.has(issue.category)) return ["google", "ai"];
  // rastreio, indexação e conteúdo também decidem se a IA acha a página, mas o peso maior é no Google
  return ["google"];
}

/** Editor de código primeiro: é o prompt "para Cursor / Claude" que a home destaca. */
const TARGET_ORDER = { "code-editor": 0, chat: 1, server: 2, content: 3 } as const;

/**
 * Corta o relatório completo na prévia grátis. `report.issues` já vem em ordem de prioridade.
 * O primeiro problema com correção sai completo, com os prompts (prova de valor);
 * os outros mostram que o prompt existe, mas fica no Pro.
 */
export function toFreePreview(report: AuditReport, limit = FREE_ISSUE_LIMIT): FreeAuditPreview {
  const unlocked = new Set(report.issues.filter((i) => i.fix && !i.fix.locked).slice(0, FREE_UNLOCKED_FIXES));
  const shown = report.issues.slice(0, limit);
  // o problema liberado sempre aparece, mesmo que não esteja entre os 3 primeiros
  for (const i of unlocked) if (!shown.includes(i)) shown.push(i);
  const hidden = report.issues.filter((i) => !shown.includes(i));

  const toPreview = (i: Issue): PreviewIssue => {
    const open = unlocked.has(i) && i.fix;
    return {
      id: i.id,
      category: i.category,
      severity: i.severity,
      title: i.title,
      description: i.description,
      recommendation: i.recommendation,
      affectedCount: i.affectedUrls.length,
      exampleUrl: i.affectedUrls[0] ?? null,
      affects: affectsOf(i),
      ...(i.loss && { loss: i.loss }),
      ...(open && {
        fix: { ...open, prompts: [...open.prompts].sort((a, b) => TARGET_ORDER[a.target] - TARGET_ORDER[b.target]) },
      }),
      ...(!open && i.fix && { locked: true }),
      promptCount: i.fix?.prompts.length ?? 0,
    };
  };

  return {
    url: report.url,
    scannedAt: report.scannedAt,
    pagesCrawled: report.pagesCrawled,
    score: report.score,
    categories: report.categories,
    totals: countBySeverity(report.issues),
    topIssues: shown.map(toPreview),
    locked: countBySeverity(hidden),
    lockedIssues: hidden.slice(0, LOCKED_TITLES_LIMIT).map((i) => ({
      id: i.id,
      title: i.title,
      severity: i.severity,
      category: i.category,
      affectedCount: i.affectedUrls.length,
    })),
    checksRun: report.checksRun,
    planAdvice: report.planAdvice,
  };
}
