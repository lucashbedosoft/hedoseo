import type { Lang } from "./lang";
import type { Category, Impact, Severity } from "./report-types";

export const CATEGORY_LABEL: Record<Category, string> = {
  crawlability: "Rastreabilidade",
  indexability: "Indexação",
  performance: "Performance",
  onpage: "On-page",
  links: "Links",
  "structured-data": "Dados estruturados",
  security: "Segurança",
  mobile: "Mobile",
  images: "Imagens",
  social: "Redes sociais",
  accessibility: "Acessibilidade",
  "ai-search": "Busca com IA",
};

export const CATEGORY_LABEL_EN: Record<Category, string> = {
  crawlability: "Crawlability",
  indexability: "Indexing",
  performance: "Performance",
  onpage: "On-page",
  links: "Links",
  "structured-data": "Structured data",
  security: "Security",
  mobile: "Mobile",
  images: "Images",
  social: "Social media",
  accessibility: "Accessibility",
  "ai-search": "AI search",
};

/** Nome da categoria no idioma pedido. */
export const categoryLabel = (category: Category, lang: Lang = "pt"): string =>
  (lang === "en" ? CATEGORY_LABEL_EN : CATEGORY_LABEL)[category];

export const SEVERITY_META: Record<
  Severity,
  { label: string; color: string; glow: string; order: number }
> = {
  critical: { label: "Crítico", color: "#ff4d6d", glow: "rgba(255,77,109,0.45)", order: 0 },
  warning: { label: "Atenção", color: "#ffb547", glow: "rgba(255,181,71,0.4)", order: 1 },
  notice: { label: "Aviso", color: "#5cc8ff", glow: "rgba(92,200,255,0.4)", order: 2 },
};

const SEVERITY_LABEL_EN: Record<Severity, string> = { critical: "Critical", warning: "Warning", notice: "Notice" };

/** Nome da gravidade no idioma pedido. */
export const severityLabel = (severity: Severity, lang: Lang = "pt"): string =>
  lang === "en" ? SEVERITY_LABEL_EN[severity] : SEVERITY_META[severity].label;

export type ScoreTone = "good" | "mid" | "bad";

const TONE_COLOR: Record<ScoreTone, string> = { good: "#3ef0a8", mid: "#ffb547", bad: "#ff4d6d" };

/**
 * Faixas da nota (nota v3, ver scoring.ts): rótulo, cor e tom saem da MESMA tabela. Antes o rótulo
 * usava 85/70/50 e a cor 85/60, e um 77 aparecia "Bom" em âmbar.
 * - 90+: Excelente (quase sem pendências)
 * - 75 a 89: Bom
 * - 50 a 74: Precisa melhorar
 * - abaixo de 50: Crítico (o teto de bloqueio é 39)
 */
const SCORE_BANDS: { min: number; tone: ScoreTone; pt: string; en: string }[] = [
  { min: 90, tone: "good", pt: "Excelente", en: "Excellent" },
  { min: 75, tone: "good", pt: "Bom", en: "Good" },
  { min: 50, tone: "mid", pt: "Precisa melhorar", en: "Needs work" },
  { min: 0, tone: "bad", pt: "Crítico", en: "Critical" },
];

/** Faixa da nota: rótulo, tom (classe CSS good/mid/bad) e cor, sempre de acordo entre si. */
export function scoreBand(score: number, lang: Lang = "pt"): { label: string; tone: ScoreTone; color: string } {
  const band = SCORE_BANDS.find((b) => score >= b.min) ?? SCORE_BANDS[SCORE_BANDS.length - 1];
  return { label: lang === "en" ? band.en : band.pt, tone: band.tone, color: TONE_COLOR[band.tone] };
}

export const scoreColor = (score: number) => scoreBand(score).color;

export const scoreLabel = (score: number, lang: Lang = "pt") => scoreBand(score, lang).label;

export const scoreTone = (score: number) => scoreBand(score).tone;

const IMPACT_LABEL: Record<Lang, Record<Impact, string>> = {
  pt: { high: "Impacto alto", medium: "Impacto médio", low: "Impacto baixo" },
  en: { high: "High impact", medium: "Medium impact", low: "Low impact" },
};

/** Rótulo do impacto de um problema no tráfego. */
export const impactLabel = (impact: Impact, lang: Lang = "pt"): string => IMPACT_LABEL[lang][impact];

/**
 * Correção de template: o problema pega ao menos metade das páginas HTML rastreadas (e 5 ou mais).
 * Quase sempre vem do layout/tema, então uma correção conserta todas de uma vez.
 */
export function isTemplateIssue(affected: number, htmlPages: number): boolean {
  return affected >= 5 && htmlPages > 0 && affected * 2 >= htmlPages;
}

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, warning: 1, notice: 2 };

/**
 * Gravidade para ordenar: correção de template sobe um nível e meio, ou seja, passa à frente dos
 * problemas pontuais um nível acima, mas não de outro template mais grave. Não mexe na nota.
 */
export function priorityRank(i: { severity: Severity; affectedUrls: string[] }, htmlPages: number): number {
  return SEVERITY_RANK[i.severity] - (isTemplateIssue(i.affectedUrls.length, htmlPages) ? 1.5 : 0);
}
