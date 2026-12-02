/**
 * "Quanto você está perdendo em R$": traduz os problemas em visitas e dinheiro por mês.
 *
 * É uma ESTIMATIVA, e a tela deve dizer isso. Não temos o tráfego real do site
 * (isso vem depois, com o Google Search Console); usamos premissas que o usuário pode trocar.
 *
 * Conta: cada problema tira uma fração das visitas das páginas que ele atinge
 * (impacto x fatia de páginas afetadas). Os problemas se somam sem contar duas vezes
 * a mesma visita: perda total = 1 - produto de (1 - perda de cada um).
 */
import type { Issue, LossAssumptions, LossRange, ReportLoss, Severity } from "./report-types";
import { formatMoney, formatNumber, localeOf } from "./i18n";
import type { Lang } from "./lang";

/** [SUPOSIÇÃO] Premissas padrão para um site pequeno/médio brasileiro. */
export const DEFAULT_ASSUMPTIONS = {
  /** visitas por página por mês quando o usuário não informa o total */
  visitsPerPage: 60,
  minMonthlyVisits: 300,
  /** teto da estimativa sem números do usuário: acima disso o chute vale pouco */
  maxMonthlyVisits: 200_000,
  conversionRate: 0.015,
  averageTicketBRL: 150,
};

/** A faixa vai de metade a 1,5x o valor central: deixa claro que é ordem de grandeza. */
const RANGE = { min: 0.5, max: 1.5 };

/** [SUPOSIÇÃO] Fração das visitas de uma página afetada que o problema custa. */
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
  "viewport-not-responsive": 0.15,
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
};

/** Problemas do site inteiro: o "URL afetada" é o robots.txt ou o sitemap, não uma página. */
const SITE_WIDE = new Set([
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
]);

export interface BusinessInput {
  monthlyVisits?: number;
  conversionRate?: number;
  averageTicketBRL?: number;
}

/**
 * Sem o número de visitas, estima pelo tamanho do site: o maior entre as páginas analisadas e as
 * URLs do sitemap. Assim um site com milhares de páginas não é tratado como um site de 25 páginas
 * só porque o plano analisou 25.
 */
export function resolveAssumptions(pagesCrawled: number, input: BusinessInput = {}, knownPages = 0): LossAssumptions {
  const provided = input.monthlyVisits !== undefined || input.conversionRate !== undefined || input.averageTicketBRL !== undefined;
  const sitePages = Math.max(pagesCrawled, knownPages);
  const estimated = Math.min(
    DEFAULT_ASSUMPTIONS.maxMonthlyVisits,
    Math.max(DEFAULT_ASSUMPTIONS.minMonthlyVisits, sitePages * DEFAULT_ASSUMPTIONS.visitsPerPage),
  );
  return {
    monthlyVisits: Math.round(input.monthlyVisits ?? estimated),
    conversionRate: input.conversionRate ?? DEFAULT_ASSUMPTIONS.conversionRate,
    averageTicketBRL: input.averageTicketBRL ?? DEFAULT_ASSUMPTIONS.averageTicketBRL,
    provided,
  };
}

/** Fração das visitas do site que este problema custa (0-1). */
export function issueLossShare(issue: Issue, pagesCrawled: number): number {
  const impact = IMPACT_BY_CHECK[issue.id] ?? IMPACT_BY_SEVERITY[issue.severity];
  const share = SITE_WIDE.has(issue.id) ? 1 : Math.min(1, issue.affectedUrls.length / Math.max(1, pagesCrawled));
  return Math.min(0.95, impact * share);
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

export function estimateLoss(
  issues: Issue[],
  pagesCrawled: number,
  input: BusinessInput = {},
  lang: Lang = "pt",
  /** páginas que o site tem (URLs do sitemap), para estimar as visitas quando o usuário não informa */
  knownPages = 0,
): { perIssue: Map<Issue, LossRange>; total: ReportLoss } {
  const a = resolveAssumptions(pagesCrawled, input, knownPages);
  const perIssue = new Map<Issue, LossRange>();
  let keep = 1;
  for (const issue of issues) {
    const share = issueLossShare(issue, pagesCrawled);
    keep *= 1 - share;
    perIssue.set(issue, toRange(a.monthlyVisits * share, a));
  }
  const total = toRange(a.monthlyVisits * Math.min(0.95, 1 - keep), a);
  return { perIssue, total: { ...total, assumptions: a, headline: lossHeadline(total, a, lang) } };
}

/** Frase-resumo da perda estimada, no idioma pedido. */
export function lossHeadline(total: LossRange, a: LossAssumptions, lang: Lang = "pt"): string {
  if (lang === "en") {
    const loc = localeOf(lang);
    const money = (v: number) => brl(v, lang);
    const basis = `Based on ${formatNumber(a.monthlyVisits, loc)} visits a month${a.provided ? "" : " (estimated from the size of the site)"}, ${formatNumber(a.conversionRate * 100, loc, 1)}% of them becoming customers and ${money(a.averageTicketBRL)} per customer`;
    return total.maxBRL === 0
      ? "We didn't find any problems that are costing your site visits."
      : `Estimate: these problems may be costing you between ${money(total.minBRL)} and ${money(total.maxBRL)} a month (about ${formatNumber(total.visits, loc)} visits). ${basis}${a.provided ? "." : ". Enter your own business numbers for a more accurate estimate."}`;
  }
  const basis = `Conta feita com ${formatNumber(a.monthlyVisits)} visitas por mês${a.provided ? "" : " (estimadas pelo tamanho do site)"}, ${formatNumber(a.conversionRate * 100, undefined, 1)}% delas virando cliente e ${brl(a.averageTicketBRL)} por cliente`;
  return total.maxBRL === 0
    ? "Não encontramos problemas que estejam custando visitas ao seu site."
    : `Estimativa: estes problemas podem estar custando entre ${brl(total.minBRL)} e ${brl(total.maxBRL)} por mês (cerca de ${formatNumber(total.visits)} visitas). ${basis}${a.provided ? "." : ". Coloque os números do seu negócio para uma conta mais certa."}`;
}
