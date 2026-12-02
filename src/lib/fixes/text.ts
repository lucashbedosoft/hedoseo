/** Utilitários de texto para montar as correções prontas. */
import type { CrawlResult, PageData } from "../crawler/types";
import type { Lang } from "../lang";

/** Escolhe entre o texto em português e o em inglês. */
export type T = (pt: string, en: string) => string;
export const translator =
  (lang: Lang): T =>
  (pt, en) =>
    lang === "en" ? en : pt;

const TITLE_SEPARATORS = /\s+[|–—\-:·]\s+/;

export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–—|-]+$/, "")}…`;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);
}

/** "/servicos/limpeza-de-sofa" -> "Limpeza de sofa" */
export function humanizeSlug(url: string): string | null {
  const segment = new URL(url).pathname.split("/").filter(Boolean).pop();
  if (!segment) return null;
  const words = decodeURIComponent(segment)
    .replace(/\.(html?|php|aspx?)$/i, "")
    .replace(/[-_+]+/g, " ")
    .trim();
  return words ? capitalize(words) : null;
}

/** Só letras e números, minúsculo e sem acento: para comparar marca com domínio. */
function squash(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Nome da marca. No título da home ("Marca | slogan" ou "slogan - Marca"), fica com a parte
 * que bate com o domínio; se nenhuma bater, a mais curta (slogans costumam ser mais longos).
 * Sem título, usa o domínio.
 */
export function siteName(crawl: CrawlResult): string {
  const home = crawl.pages.find((p) => p.depth === 0);
  const parts = home?.title?.split(TITLE_SEPARATORS).map((s) => s.trim()).filter(Boolean) ?? [];
  const host = new URL(crawl.origin).hostname.replace(/^www\./, "");
  const label = host.split(".")[0];
  const byDomain = parts.find((p) => squash(p) && (squash(label).includes(squash(p)) || squash(p).includes(squash(label))));
  if (byDomain) return byDomain;
  if (parts.length > 1) return [...parts].sort((a, b) => a.length - b.length)[0];
  if (parts.length === 1 && parts[0].length <= 30) return parts[0];
  return /^[\d.]+$/.test(host) ? host : capitalize(label);
}

export function firstH1(page: PageData): string | null {
  return page.headings.find((h) => h.level === 1 && h.text.trim())?.text.trim() ?? null;
}

/** O assunto principal da página, sem a marca. */
export function pageTopic(page: PageData, brand: string): string {
  const h1 = firstH1(page);
  if (h1) return h1;
  const titleHead = page.title?.split(TITLE_SEPARATORS)[0]?.trim();
  if (titleHead && titleHead.toLowerCase() !== brand.toLowerCase()) return titleHead;
  return humanizeSlug(page.url) ?? brand;
}

/** Título sugerido: "Assunto | Marca", entre 15 e 60 caracteres. */
export function suggestTitle(page: PageData, brand: string, lang: Lang = "pt"): string {
  const official = lang === "en" ? "Official site" : "Site oficial";
  const topic = pageTopic(page, brand);
  if (page.depth === 0 || topic.toLowerCase() === brand.toLowerCase()) {
    // home: "Marca | slogan", reaproveitando o slogan que já existe no título
    const slogan = page.title?.split(TITLE_SEPARATORS).map((s) => s.trim()).find((s) => s && s !== brand);
    const sub = slogan ?? page.headings.find((h) => h.level === 2 && h.text.trim())?.text.trim();
    const t = sub ? `${brand} | ${sub}` : brand;
    return truncate(t.length >= 15 ? t : `${brand} | ${official}`, 60);
  }
  const full = `${topic} | ${brand}`;
  if (full.length <= 60) return full.length >= 15 ? full : `${topic} | ${brand} | ${official}`.slice(0, 60);
  return truncate(topic, 60);
}

/** Descrição sugerida, 120-155 caracteres, montada com os subtítulos da própria página. */
export function suggestDescription(page: PageData, brand: string, lang: Lang = "pt"): string {
  const t = translator(lang);
  const topic = pageTopic(page, brand);
  const subs = page.headings
    .filter((h) => (h.level === 2 || h.level === 3) && h.text.trim() && h.text.trim() !== topic)
    .map((h) => h.text.trim().replace(/[.:!?]+$/, ""))
    .slice(0, 3);
  let text = subs.length ? `${topic}: ${subs.join(", ")}.` : `${topic}.`;
  if (text.length < 110) text += t(` Conheça a ${brand} e fale com a gente.`, ` Get to know ${brand} and get in touch.`);
  if (text.length < 120) text += t(" Atendimento rápido e sem compromisso.", " Fast service, no strings attached.");
  return truncate(text, 155);
}

/** Texto alternativo a partir do nome do arquivo da imagem. */
export function altFromSrc(src: string, fallback: string): string {
  try {
    const file = new URL(src, "https://x.invalid").pathname.split("/").pop() ?? "";
    const words = decodeURIComponent(file)
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[-_+]+/g, " ")
      .replace(/\b(img|image|foto|dsc|wp|scaled|copy|final)\b/gi, "")
      .replace(/\b\d+x\d+\b|\b\d{3,}\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (words.length >= 3 && /[a-zà-ú]/i.test(words)) return capitalize(words);
  } catch {
    // src inválido: cai no padrão
  }
  return fallback;
}

/** Página do site cujo caminho mais se parece com o da URL quebrada (para sugerir o 301). */
export function closestPage(target: string, pages: PageData[]): PageData | null {
  const tokens = (u: string) => new Set(new URL(u).pathname.toLowerCase().split(/[^a-z0-9à-ú]+/).filter((t) => t.length > 2));
  const want = tokens(target);
  if (!want.size) return null;
  let best: PageData | null = null;
  let bestScore = 0;
  for (const p of pages) {
    const have = tokens(p.url);
    let common = 0;
    for (const t of want) if (have.has(t)) common++;
    const score = common / Math.max(want.size, have.size);
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return bestScore >= 0.34 ? best : null;
}

export function pathOf(url: string): string {
  const u = new URL(url);
  return u.pathname + u.search;
}
