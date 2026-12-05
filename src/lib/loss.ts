/**
 * Impacto de cada problema (alto/médio/baixo) e, só com os números do próprio usuário,
 * "quanto você pode estar perdendo em R$".
 *
 * Decisão do dono (opção A): sem visitas, conversão e ticket informados pelo usuário, não mostramos
 * valor em reais. Antes estimávamos as visitas pelo tamanho do site e usávamos médias de mercado,
 * e o resultado parecia inventado (g1 "perdendo 44% do tráfego"). Sem os números, cada problema
 * ganha um impacto em três níveis e o relatório conta quantos há de cada.
 *
 * Conta da perda (com os números do usuário): cada problema tira uma fração das visitas das páginas
 * que ele atinge (impacto x fatia de páginas afetadas). Os problemas se somam sem contar duas vezes
 * a mesma visita: perda total = 1 - produto de (1 - perda de cada um).
 */
import type { Impact, Issue, LossAssumptions, LossRange, ReportLoss, Severity } from "./report-types";
import { formatMoney, formatNumber, localeOf } from "./i18n";
import type { Lang } from "./lang";

/** A faixa vai de metade a 1,5x o valor central: deixa claro que é ordem de grandeza. */
const RANGE = { min: 0.5, max: 1.5 };

/**
 * [SUPOSIÇÃO] Fração das visitas de uma página afetada que o problema custa. Checks sem entrada
 * usam o padrão da gravidade. Itens de segurança, acessibilidade e boas práticas que não mudam o
 * ranking nem o acesso ao site ficam em 0 ou quase: não podem sair como impacto alto.
 */
const IMPACT_BY_SEVERITY: Record<Severity, number> = { critical: 0.25, warning: 0.06, notice: 0.01 };
const IMPACT_BY_CHECK: Record<string, number> = {
  "robots-blocks-all": 0.9,
  "robots-error": 0.5,
  noindex: 0.9,
  "page-4xx": 0.6,
  "page-5xx": 0.6,
  "page-unreachable": 0.6,
  "not-https": 0.15,
  "title-missing": 0.3,
  "viewport-missing": 0.25,
  // zoom bloqueado (maximum-scale=1): acessibilidade, não ranking
  "viewport-not-responsive": 0.01,
  "broken-internal-links": 0.05,
  "thin-content": 0.1,
  "title-duplicate": 0.08,
  "canonical-broken": 0.2,
  "canonical-cross-domain": 0.3,
  "meta-description-missing": 0.04,
  "h1-missing": 0.05,
  "slow-ttfb": 0.05,
  "mixed-content": 0.05,
  "sitemap-missing": 0.05,
  "canonical-missing": 0.02,
  "img-missing-alt": 0.02,
  "structured-data-missing": 0.03,
  "redirect-chain": 0.03,
  "broken-external-links": 0.01,
  // ampliação v2
  "redirect-loop": 0.6,
  "redirect-to-error": 0.5,
  "robots-blocks-googlebot": 0.9,
  "robots-blocks-bing": 0.05,
  "http-not-redirected": 0.05,
  "cert-invalid": 0.5,
  "cert-expiring": 0.02,
  "password-over-http": 0.1,
  "www-duplicate": 0.05,
  "soft-404": 0.02,
  "duplicate-content": 0.15,
  "near-duplicate-content": 0.04,
  "cwv-failing": 0.08,
  "cwv-lcp": 0.04,
  "cwv-inp": 0.03,
  "cwv-cls": 0.03,
  "lab-performance-low": 0.04,
  "ai-js-dependent": 0.2,
  "ai-search-bots-blocked": 0.05,
  "ai-nosnippet": 0.08,
  "og-image-missing": 0.01,
  "broken-js-css": 0.1,
  "img-broken": 0.03,
  "img-too-heavy": 0.03,
  "orphan-pages": 0.1,
  "canonical-to-noindex": 0.3,
  "canonical-chain": 0.1,
  "hreflang-no-return": 0.05,
  "lorem-ipsum": 0.1,
  // sem efeito comprovado no ranking ou no tráfego (v3): impacto baixo sempre
  "no-hsts": 0.002,
  "hsts-weak": 0,
  "no-referrer-policy": 0,
  "unsafe-target-blank": 0,
  "no-csp": 0,
  "no-clickjacking-protection": 0,
  "no-x-content-type-options": 0,
  "server-version-exposed": 0,
  "insecure-cookies": 0.002,
  "llms-txt-missing": 0,
  "llms-txt-invalid": 0,
  "robots-invalid-lines": 0,
  "schema-deprecated": 0,
  "a11y-duplicate-ids": 0,
  "ai-training-bots-blocked": 0,
  "low-text-ratio": 0,
  "too-many-links": 0,
  "title-same-as-h1": 0,
  "img-alt-too-long": 0,
  "h1-too-long": 0,
  "url-underscores": 0,
  "too-many-scripts": 0.002,
  "too-many-stylesheets": 0.002,
  // motor v3
  "site-root-down": 0.3,
  "robots-4xx": 0.05,
  "sitemap-declared-broken": 0.03,
  "sitemap-child-error": 0.03,
  "soft-404-redirect": 0.02,
  "sitemap-lastmod-generated": 0,
  "thank-you-indexable": 0.002,
  "hreflang-to-noindex": 0.03,
  "h1-js-only": 0.01,
  "schema-article-wrong-type": 0,
  "schema-type-missing": 0.01,
  "viewport-zoom-blocked": 0,
  // checks rígidos (motor v4)
  "llms-txt-broken-links": 0,
  "ai-question-unanswered": 0,
  "schema-faq-not-visible": 0.01,
  "schema-structure-invalid": 0.01,
};

/**
 * Problemas do site inteiro: o "URL afetada" é o robots.txt, o sitemap ou a origem, não uma página.
 * Também usado na nota (scoring.ts): estes contam com alcance total.
 */
export const SITE_WIDE = new Set([
  "robots-missing",
  "robots-error",
  "robots-blocks-all",
  "robots-no-sitemap",
  "sitemap-missing",
  "no-hsts",
  "robots-blocks-googlebot",
  "robots-blocks-bing",
  "http-not-redirected",
  "www-duplicate",
  "soft-404",
  "cert-invalid",
  "cert-expiring",
  "old-tls",
  "ai-search-bots-blocked",
  "ai-training-bots-blocked",
  "llms-txt-missing",
  "llms-txt-invalid",
  "site-root-down",
  "robots-4xx",
  "soft-404-redirect",
]);

export interface BusinessInput {
  monthlyVisits?: number;
  conversionRate?: number;
  averageTicketBRL?: number;
}

/**
 * Premissas da conta de perda. Só existem quando o usuário informou os três números (visitas por
 * mês, conversão e ticket médio): completar com médias de mercado seria inventar.
 */
export function resolveAssumptions(input: BusinessInput = {}): LossAssumptions | undefined {
  const { monthlyVisits, conversionRate, averageTicketBRL } = input;
  const ok = (v: number | undefined): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
  if (!ok(monthlyVisits) || !ok(conversionRate) || !ok(averageTicketBRL)) return undefined;
  if (monthlyVisits === 0 || conversionRate === 0 || averageTicketBRL === 0) return undefined;
  return { monthlyVisits: Math.round(monthlyVisits), conversionRate: Math.min(1, conversionRate), averageTicketBRL, provided: true };
}

/** Fração das visitas do site que este problema custa (0-1). */
export function issueLossShare(issue: Issue, pagesCrawled: number): number {
  if (issue.advisory) return 0;
  const impact = IMPACT_BY_CHECK[issue.id] ?? IMPACT_BY_SEVERITY[issue.severity];
  const share = SITE_WIDE.has(issue.id) ? 1 : Math.min(1, issue.affectedUrls.length / Math.max(1, pagesCrawled));
  return Math.min(0.95, impact * share);
}

/**
 * Limiares do impacto, sobre a fração das visitas do site em risco (issueLossShare):
 * - alto: 8% ou mais (ex.: noindex em 3 de 30 páginas, título ausente em 9 de 30, robots fechando o site);
 * - médio: de 1,5% a 8% (ex.: meta description ausente no site todo, 1 página com erro 404 de 30);
 * - baixo: menos de 1,5% (avisos de boas práticas, problemas em poucas páginas). Dica é sempre baixo.
 * Problema crítico é sempre alto, para a gravidade e o impacto nunca se contradizerem na tela.
 */
export const IMPACT_THRESHOLDS = { high: 0.08, medium: 0.015 };

/** Impacto do problema no tráfego, em três níveis (ver IMPACT_THRESHOLDS). */
export function computeImpact(issue: Issue, pagesCrawled: number): Impact {
  if (issue.advisory) return "low";
  // Crítico com impacto médio contradizia o selo e o resumo ("0 impacto alto"): crítico é sempre alto
  if (issue.severity === "critical") return "high";
  const share = issueLossShare(issue, pagesCrawled);
  if (share >= IMPACT_THRESHOLDS.high) return "high";
  if (share >= IMPACT_THRESHOLDS.medium) return "medium";
  return "low";
}

/** Quantos problemas (sem contar dicas) há de cada impacto. */
export function countByImpact(issues: Pick<Issue, "impact" | "advisory">[]): Record<Impact, number> {
  const out: Record<Impact, number> = { high: 0, medium: 0, low: 0 };
  for (const i of issues) if (!i.advisory && i.impact) out[i.impact]++;
  return out;
}

/** Arredonda reais para algo que pareça estimativa, não centavo exato. */
function roundBRL(value: number): number {
  if (value < 100) return Math.round(value / 5) * 5;
  if (value < 1000) return Math.round(value / 10) * 10;
  return Math.round(value / 50) * 50;
}

function toRange(visits: number, a: LossAssumptions): LossRange {
  const brl = visits * a.conversionRate * a.averageTicketBRL;
  return { visits: Math.round(visits), minBRL: roundBRL(brl * RANGE.min), maxBRL: roundBRL(brl * RANGE.max) };
}

const brl = (v: number, lang: Lang = "pt") => formatMoney(v, localeOf(lang));

/**
 * Perda estimada por problema e no total. Sem os três números do usuário, não há conta:
 * `total` sai undefined e `perIssue` vazio. Usada no servidor e na calculadora do relatório
 * (no navegador), com a mesma conta.
 */
export function estimateLoss(
  issues: Issue[],
  pagesCrawled: number,
  input: BusinessInput = {},
  lang: Lang = "pt",
): { perIssue: Map<Issue, LossRange>; total?: ReportLoss } {
  const perIssue = new Map<Issue, LossRange>();
  const a = resolveAssumptions(input);
  if (!a) return { perIssue };
  let keep = 1;
  for (const issue of issues) {
    if (issue.advisory) continue;
    const share = issueLossShare(issue, pagesCrawled);
    keep *= 1 - share;
    perIssue.set(issue, toRange(a.monthlyVisits * share, a));
  }
  const total = toRange(a.monthlyVisits * Math.min(0.95, 1 - keep), a);
  return { perIssue, total: { ...total, assumptions: a, headline: lossHeadline(total, a, lang) } };
}

/** Frase-resumo da perda estimada, no idioma pedido. Sempre diz que a conta usa os números informados. */
export function lossHeadline(total: LossRange, a: LossAssumptions, lang: Lang = "pt"): string {
  if (lang === "en") {
    const loc = localeOf(lang);
    const money = (v: number) => brl(v, lang);
    const basis = `Calculated with your numbers: ${formatNumber(a.monthlyVisits, loc)} visits a month, ${formatNumber(a.conversionRate * 100, loc, 1)}% of them becoming customers and ${money(a.averageTicketBRL)} per customer. It is an estimate, not a measurement.`;
    return total.maxBRL === 0
      ? "We didn't find any problems that are costing your site visits."
      : `Estimate: these problems may be costing you between ${money(total.minBRL)} and ${money(total.maxBRL)} a month (about ${formatNumber(total.visits, loc)} visits). ${basis}`;
  }
  const basis = `Conta feita com os seus números: ${formatNumber(a.monthlyVisits)} visitas por mês, ${formatNumber(a.conversionRate * 100, undefined, 1)}% delas virando cliente e ${brl(a.averageTicketBRL)} por cliente. É uma estimativa, não uma medição.`;
  return total.maxBRL === 0
    ? "Não encontramos problemas que estejam custando visitas ao seu site."
    : `Estimativa: estes problemas podem estar custando entre ${brl(total.minBRL)} e ${brl(total.maxBRL)} por mês (cerca de ${formatNumber(total.visits)} visitas). ${basis}`;
}
