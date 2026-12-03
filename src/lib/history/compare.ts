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
  /**
   * Regressões que tiram o site das respostas de IA (ChatGPT, Perplexity, Gemini):
   * problemas novos ou piores em "Busca com IA" e "Dados estruturados", de atenção ou críticos.
   */
  aiRegressions: Issue[];
}

/** Categorias que decidem se IAs conseguem ler e citar o site (GEO). */
export const AI_CATEGORIES = new Set(["ai-search", "structured-data"]);

/**
 * Regra do alerta por e-mail [SUPOSIÇÃO]: avisa quando a nota cai 5 pontos ou mais,
 * ou quando aparece um problema crítico que não existia antes.
 */
export const ALERT_SCORE_DROP = 5;

export function compareAudits(previous: AuditReport, current: AuditReport): AuditComparison {
  // Dicas (advisory) não são problemas: não entram como novas, piores nem resolvidas no alerta
  const prevProblems = previous.issues.filter((i) => !i.advisory);
  const currProblems = current.issues.filter((i) => !i.advisory);
  const prevById = new Map(prevProblems.map((i) => [i.id, i]));
  const currIds = new Set(current.issues.map((i) => i.id));
  const worsenedIssues: AuditComparison["worsenedIssues"] = [];
  const newIssues: Issue[] = [];
  for (const issue of currProblems) {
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
  const aiRegressions = [...newIssues, ...worsenedIssues.map((w) => w.issue)].filter(
    (i) => AI_CATEGORIES.has(i.category) && i.severity !== "notice",
  );
  return {
    previousScore: previous.score,
    currentScore: current.score,
    scoreDelta: current.score - previous.score,
    newIssues,
    // só some de verdade: um problema que virou dica não foi "resolvido" pelo dono do site, e um
    // check aposentado (ex.: low-text-ratio) sumiu porque deixamos de verificar, não por correção
    resolvedIssues: prevProblems.filter((i) => !currIds.has(i.id) && CHECK_SINCE.has(i.id)),
    worsenedIssues,
    aiRegressions,
  };
}

/**
 * Alerta quando: a nota cai 5+ pontos, surge um problema crítico novo, ou uma mudança no site
 * piora a leitura por IAs (ex.: deploy que bloqueou o GPTBot ou quebrou o JSON-LD).
 */
export function shouldAlert(c: AuditComparison): boolean {
  return (
    c.scoreDelta <= -ALERT_SCORE_DROP ||
    c.newIssues.some((i) => i.severity === "critical") ||
    c.aiRegressions.length > 0
  );
}

export function countBySeverity(issues: Issue[]): Record<Severity, number> {
  const counts: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
  for (const i of issues) counts[i.severity]++;
  return counts;
}
