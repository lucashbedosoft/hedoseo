import type { Lang } from "./lang";
import type { Category, Severity } from "./report-types";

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

export function scoreColor(score: number) {
  if (score >= 85) return "#3ef0a8";
  if (score >= 60) return "#ffb547";
  return "#ff4d6d";
}

export function scoreLabel(score: number, lang: Lang = "pt") {
  if (lang === "en") {
    if (score >= 85) return "Excellent";
    if (score >= 70) return "Good";
    if (score >= 50) return "Needs work";
    return "Critical";
  }
  if (score >= 85) return "Excelente";
  if (score >= 70) return "Bom";
  if (score >= 50) return "Precisa melhorar";
  return "Crítico";
}
