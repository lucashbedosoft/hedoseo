import { CATEGORIES, type Category, type CategoryScore, type Issue, type Severity } from "./report-types";

/** Penalidade máxima de um problema que afeta todas as páginas. */
export const SEVERITY_PENALTY: Record<Severity, number> = { critical: 30, warning: 12, notice: 3 };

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
  const score = Math.round(categories.reduce((s, c) => s + c.score * CATEGORY_WEIGHT[c.category], 0) / totalWeight);
  return { score, categories };
}
