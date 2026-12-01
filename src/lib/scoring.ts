import { CATEGORIES, type Category, type CategoryScore, type Issue, type Severity } from "./report-types";

/** Penalidade máxima de um problema que afeta todas as páginas. */
export const SEVERITY_PENALTY: Record<Severity, number> = { critical: 35, warning: 15, notice: 4 };

/**
 * Nota geral mais rígida [pedido do Bedo: "avaliar tudo e não dar tanto"]. Além da média das
 * categorias, cada TIPO de problema tira pontos de um teto, e um crítico segura a nota em 74.
 * Assim 95+ fica para sites quase sem pendências.
 */
export const SCORE_CAPS = {
  /** com qualquer problema crítico, a nota não passa disso */
  anyCritical: 74,
  /** quanto cada tipo de problema tira do teto */
  perCritical: 8,
  perWarning: 2,
  perNotice: 0.5,
};

/** Peso de cada categoria na nota geral. */
export const CATEGORY_WEIGHT: Record<Category, number> = {
  crawlability: 3,
  indexability: 3,
  onpage: 2,
  links: 2,
  performance: 2,
  security: 2,
  mobile: 2,
  "structured-data": 1,
  images: 1,
  social: 1,
  accessibility: 1,
  "ai-search": 1,
};

/**
 * Nota por categoria: começa em 100 e cada problema desconta conforme severidade,
 * escalado pela fração de páginas afetadas (metade da penalidade é fixa, metade proporcional).
 */
export function scoreReport(issues: Issue[], pagesCrawled: number): { score: number; categories: CategoryScore[] } {
  const categories = CATEGORIES.map((category) => {
    const penalty = issues
      .filter((i) => i.category === category)
      .reduce((sum, i) => {
        const share = Math.min(1, i.affectedUrls.length / Math.max(1, pagesCrawled));
        return sum + SEVERITY_PENALTY[i.severity] * (0.5 + 0.5 * share);
      }, 0);
    return { category, score: Math.max(0, Math.round(100 - penalty)) };
  });
  const totalWeight = categories.reduce((s, c) => s + CATEGORY_WEIGHT[c.category], 0);
  const mean = Math.round(categories.reduce((s, c) => s + c.score * CATEGORY_WEIGHT[c.category], 0) / totalWeight);
  const critical = issues.filter((i) => i.severity === "critical").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;
  const notices = issues.length - critical - warnings;
  let cap = 100 - critical * SCORE_CAPS.perCritical - warnings * SCORE_CAPS.perWarning - notices * SCORE_CAPS.perNotice;
  if (critical) cap = Math.min(cap, SCORE_CAPS.anyCritical);
  const score = Math.max(0, Math.min(mean, Math.floor(cap)));
  return { score, categories };
}
