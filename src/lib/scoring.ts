import { SITE_WIDE } from "./loss";
import { CATEGORIES, type Category, type CategoryScore, type Issue, type Severity } from "./report-types";

/**
 * Nota v3: rígida, mas justa [pedido do Bedo: "95+ só para quase sem pendências"].
 *
 * Cada problema tira pontos da própria categoria conforme a gravidade e o alcance:
 *   penalidade = BASE[gravidade] x alcance
 *   alcance = 1 para problemas do site todo (robots, sitemap, HTTPS...);
 *             0,25 + 0,75 x fração das páginas afetadas para os demais.
 * Dicas (advisory) não tiram ponto.
 *
 * As penalidades se compõem com retorno decrescente: nota da categoria = 100 x produto de
 * (1 - penalidade/100). Assim a nota nunca fica negativa e dez avisos pequenos não valem um bloqueio.
 * A nota geral é a média ponderada das categorias (CATEGORY_WEIGHT).
 *
 * Tetos só para o que trava o site de verdade:
 * - bloqueio (robots fecha o site, home fora do ar ou com noindex, certificado inválido, loop
 *   na home): no máximo 39;
 * - crítico que atinge o site todo ou 20%+ das páginas: no máximo 79;
 * - qualquer outro crítico: no máximo 94 (95+ fica para quase sem pendências).
 * Fora isso, os críticos pesam só pela categoria: um link quebrado em 1 de 30 páginas não derruba
 * a nota para 74 como antes, mas também não deixa o site com 98.
 */
/**
 * Penalidade de um problema que atinge o site todo. Calibrada em 17 relatórios reais sem os falsos
 * positivos comprovados (docs/pesquisa/2026-12-03-precisao.md): MDN 90, Backlinko 85, Vercel 83,
 * Ahrefs blog 81, hedoseo.com.br 97 e um site de dentista realmente fraco (sem meta description,
 * OG, H1 nem schema) em 67. Com bases menores (30/10/2) a média das categorias diluía tudo e o
 * site fraco ficava em 89.
 */
export const SEVERITY_BASE: Record<Severity, number> = { critical: 60, warning: 35, notice: 5 };

export const SCORE_CAPS = {
  /** robots fecha o site, home fora do ar, certificado inválido... */
  blocker: 39,
  /** crítico no site todo ou em boa parte das páginas */
  wideCritical: 79,
  /** fração de páginas a partir da qual um crítico é "de boa parte do site" */
  wideShare: 0.2,
  /** com qualquer crítico (mesmo em uma página só) */
  anyCritical: 94,
};

/** Bloqueiam o site inteiro onde quer que apareçam. */
const BLOCKER_ANYWHERE = new Set(["robots-blocks-all", "robots-blocks-googlebot", "cert-invalid"]);
/** Bloqueiam o site quando atingem a página inicial. */
const BLOCKER_AT_HOME = new Set(["noindex", "page-4xx", "page-5xx", "page-unreachable", "redirect-loop", "redirect-to-error"]);

/** Fração das páginas analisadas que o problema atinge (1 = site todo). */
export function affectedShare(issue: Issue, pagesCrawled: number): number {
  return SITE_WIDE.has(issue.id) ? 1 : Math.min(1, issue.affectedUrls.length / Math.max(1, pagesCrawled));
}

/** Penalidade de um problema na nota da categoria (0 a SEVERITY_BASE.critical). */
export function issuePenalty(issue: Issue, pagesCrawled: number): number {
  if (issue.advisory) return 0;
  const share = affectedShare(issue, pagesCrawled);
  const reach = SITE_WIDE.has(issue.id) ? 1 : 0.25 + 0.75 * share;
  return SEVERITY_BASE[issue.severity] * reach;
}

/** Compara URLs sem a barra final, para reconhecer a home em "https://a.com" e "https://a.com/". */
const sameUrl = (a: string) => a.replace(/\/+$/, "");

/** O problema trava o site inteiro? (ver SCORE_CAPS.blocker) */
export function isBlocker(issue: Issue, homeUrls: string[] = []): boolean {
  if (issue.advisory) return false;
  if (BLOCKER_ANYWHERE.has(issue.id)) return true;
  if (!BLOCKER_AT_HOME.has(issue.id)) return false;
  const home = new Set(homeUrls.map(sameUrl));
  return issue.affectedUrls.some((u) => home.has(sameUrl(u)));
}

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

export interface ScoreOptions {
  /** endereços da página inicial (pedido, final e normalizado): decidem os bloqueios na home */
  homeUrls?: string[];
}

/** Nota geral e por categoria. Determinística: os mesmos problemas dão sempre a mesma nota. */
export function scoreReport(
  issues: Issue[],
  pagesCrawled: number,
  options: ScoreOptions = {},
): { score: number; categories: CategoryScore[] } {
  const categories = CATEGORIES.map((category) => {
    const keep = issues
      .filter((i) => i.category === category)
      .reduce((k, i) => k * (1 - issuePenalty(i, pagesCrawled) / 100), 1);
    return { category, score: Math.round(100 * keep) };
  });
  const totalWeight = categories.reduce((s, c) => s + CATEGORY_WEIGHT[c.category], 0);
  // Arredonda para baixo: com qualquer pendência que conte, a nota não chega a 100
  let score = Math.floor(categories.reduce((s, c) => s + c.score * CATEGORY_WEIGHT[c.category], 0) / totalWeight);
  const counted = issues.filter((i) => !i.advisory);
  if (counted.some((i) => isBlocker(i, options.homeUrls))) score = Math.min(score, SCORE_CAPS.blocker);
  else if (counted.some((i) => i.severity === "critical" && affectedShare(i, pagesCrawled) >= SCORE_CAPS.wideShare))
    score = Math.min(score, SCORE_CAPS.wideCritical);
  else if (counted.some((i) => i.severity === "critical")) score = Math.min(score, SCORE_CAPS.anyCritical);
  return { score, categories };
}
