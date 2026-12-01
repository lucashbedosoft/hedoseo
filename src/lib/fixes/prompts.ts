/**
 * Prompts prontos para IA: em vez de um prompt genérico, cada um já leva a URL,
 * o trecho que existe hoje no site, a correção esperada e a instrução exata.
 * Um prompt por destino (editor de código, chat, servidor, texto).
 */
import type { CrawlResult, PageData } from "../crawler/types";
import type { FixItem, FixPrompt, Issue, PromptTarget } from "../report-types";
import { EXTRA_CONTENT_CHECKS, extraSnippet } from "./extra";

/** Quantas páginas entram por extenso no prompt; as demais viram "aplique a mesma regra". */
export const PAGES_PER_PROMPT = 5;

export const PROMPT_TARGET_LABEL: Record<PromptTarget, string> = {
  "code-editor": "Editor de código com IA (Cursor, Claude Code, Copilot, Lovable)",
  chat: "ChatGPT, Gemini ou Claude (passo a passo no painel do site)",
  server: "Servidor e hospedagem (Vercel, Apache, Nginx, Cloudflare)",
  content: "Textos (títulos, descrições e artigos)",
};

/** Checks cuja correção é, no fundo, escrever texto. */
const CONTENT_CHECKS = new Set([
  "title-missing",
  "title-too-long",
  "title-too-short",
  "title-duplicate",
  "title-multiple",
  "meta-description-missing",
  "meta-description-length",
  "meta-description-duplicate",
  "h1-missing",
  "thin-content",
  "img-missing-alt",
  ...EXTRA_CONTENT_CHECKS,
]);

export type Platform = "WordPress" | "Shopify" | "Wix" | "Next.js" | "Nuvemshop" | "Loja Integrada" | "Webflow" | null;

/** Plataforma do site, pelo HTML da página inicial (para o prompt falar a língua certa). */
export function detectPlatform(crawl: CrawlResult): Platform {
  const html = crawl.pages.find((p) => p.depth === 0)?.fetch.body ?? "";
  if (/wp-content|wp-includes|name="generator" content="WordPress/i.test(html)) return "WordPress";
  if (/cdn\.shopify\.com|Shopify\.theme/i.test(html)) return "Shopify";
  if (/static\.wixstatic\.com|wix\.com/i.test(html)) return "Wix";
  if (/nuvemshop|tiendanube/i.test(html)) return "Nuvemshop";
  if (/lojaintegrada/i.test(html)) return "Loja Integrada";
  if (/webflow\.com|data-wf-page/i.test(html)) return "Webflow";
  if (/\/_next\/|__NEXT_DATA__/.test(html)) return "Next.js";
  return null;
}

function list(values: string[], max = 6): string {
  const shown = values.slice(0, max).join("\n     ");
  return values.length > max ? `${shown}\n     (+${values.length - max} outros)` : shown;
}

/** O que existe hoje no site, para o problema e a página dados. */
export function currentSnippet(issueId: string, page: PageData | undefined, crawl: CrawlResult): string | null {
  return baseSnippet(issueId, page, crawl) ?? extraSnippet(issueId, page, crawl);
}

function baseSnippet(issueId: string, page: PageData | undefined, crawl: CrawlResult): string | null {
  if (issueId.startsWith("robots-")) return crawl.robots.exists ? crawl.robots.body.trim().slice(0, 600) || "(arquivo vazio)" : "(não existe /robots.txt)";
  if (!page) return null;
  const titles = page.titleCount > 1 ? `(${page.titleCount} tags <title> na página) ` : "";
  if (issueId.startsWith("title-")) return page.title ? `${titles}<title>${page.title}</title>` : "(sem <title>)";
  if (issueId.startsWith("meta-description")) {
    return page.metaDescription ? `<meta name="description" content="${page.metaDescription}">` : "(sem meta description)";
  }
  if (issueId.startsWith("h1-") || issueId === "heading-level-skip") {
    const hs = page.headings.slice(0, 8).map((h) => `<h${h.level}>${h.text}</h${h.level}>`);
    return hs.length ? list(hs, 8) : "(nenhum título H1-H6)";
  }
  if (issueId.startsWith("canonical-")) return page.canonical ? `<link rel="canonical" href="${page.canonical}">` : "(sem canonical)";
  if (issueId === "noindex" || issueId === "noindex-in-sitemap") {
    return [
      page.metaRobots && `<meta name="robots" content="${page.metaRobots}">`,
      page.xRobotsTag && `cabeçalho HTTP X-Robots-Tag: ${page.xRobotsTag}`,
    ]
      .filter(Boolean)
      .join("\n     ");
  }
  if (issueId.startsWith("viewport-")) return page.viewport ? `<meta name="viewport" content="${page.viewport}">` : "(sem meta viewport)";
  if (issueId === "html-lang-missing") return "<html> (sem atributo lang)";
  if (issueId === "img-missing-alt") return list(page.images.filter((i) => i.alt === null).map((i) => `<img src="${i.src}">`));
  if (issueId === "img-lazy-missing") return `${page.images.filter((i) => !i.lazy).length} imagens sem loading="lazy"`;
  if (issueId === "mixed-content") return list(page.mixedContent);
  if (issueId === "nofollow-internal-links") {
    return list(page.links.filter((l) => l.internal && l.nofollow).map((l) => `<a href="${l.url}" rel="nofollow">${l.text}</a>`));
  }
  if (issueId === "redirect-chain" || issueId === "temporary-redirect") {
    return [...page.fetch.redirectChain.map((h) => `${h.url} (${h.status})`), page.fetch.finalUrl].join(" → ");
  }
  if (issueId === "thin-content") return `${page.wordCount} palavras. Títulos: ${page.headings.map((h) => h.text).slice(0, 5).join(" / ") || "nenhum"}`;
  if (issueId.startsWith("structured-data")) {
    return page.jsonLd.length ? list(page.jsonLd.map((j) => (j.valid ? `JSON-LD ${j.types.join(", ") || "sem @type"}` : `JSON-LD inválido: ${j.raw.slice(0, 160)}`))) : "(sem dados estruturados)";
  }
  if (issueId === "not-https" || issueId === "no-hsts" || issueId === "no-compression") {
    const h = page.fetch.headers;
    return `${page.url} | Content-Encoding: ${h["content-encoding"] ?? "nenhum"} | Strict-Transport-Security: ${h["strict-transport-security"] ?? "nenhum"}`;
  }
  return null;
}

interface PromptInput {
  issue: Issue;
  howTo: string;
  items: FixItem[];
  crawl: CrawlResult;
  byUrl: Map<string, PageData>;
  brand: string;
  platform: Platform;
}

/** Bloco "página por página": URL, o que existe hoje e o que colocar. */
function pagesBlock({ issue, items, crawl, byUrl }: PromptInput): string {
  const lines: string[] = [];
  const shown = items.slice(0, PAGES_PER_PROMPT);
  shown.forEach((item, n) => {
    const now = currentSnippet(issue.id, item.url ? byUrl.get(item.url) : undefined, crawl);
    lines.push(`${n + 1}. ${item.url ?? "Site inteiro"} (${item.label})`);
    if (now) lines.push(`   Hoje:\n     ${now.replace(/\n/g, "\n     ")}`);
    lines.push(`   Deve ficar:\n     ${item.code.trimEnd().replace(/\n/g, "\n     ")}`);
  });
  const rest = issue.affectedUrls.length - shown.filter((i) => i.url).length;
  if (rest > 0 && shown.some((i) => i.url)) {
    lines.push(`\nO mesmo problema aparece em mais ${rest} página(s): ${issue.affectedUrls.slice(shown.length, shown.length + 10).join(", ")}${rest > 10 ? ", ..." : ""}. Aplique a mesma regra a todas.`);
  }
  return lines.join("\n");
}

const SEVERITY_PT = { critical: "crítico", warning: "importante", notice: "melhoria" } as const;

function header(input: PromptInput): string {
  const { issue, crawl } = input;
  return `Site: ${crawl.origin}\nProblema de SEO: ${issue.title} (gravidade: ${SEVERITY_PT[issue.severity]})\nO que está errado: ${issue.description}\nComo deve ficar: ${issue.recommendation}`;
}

function codeEditorPrompt(input: PromptInput): string {
  const stack = input.platform ? ` O site é feito em ${input.platform}.` : "";
  return `Você é um desenvolvedor sênior especialista em SEO técnico. Corrija o problema abaixo no código deste projeto.${stack}

${header(input)}

Páginas afetadas:
${pagesBlock(input)}

Instruções:
- Ache os arquivos que geram essas páginas (layout, templates, componentes, configuração de rotas ou do CMS) e corrija na origem, para que páginas novas já nasçam certas.
- Use o conteúdo de "Deve ficar" como base. Se o texto não fizer sentido para a página, ajuste mantendo o mesmo formato e os limites de tamanho.
- Não mude o visual nem textos que não têm relação com o problema.
- No final, liste os arquivos alterados e diga como eu confiro no navegador que ficou certo (ex: ver o código-fonte da página).`;
}

function chatPrompt(input: PromptInput): string {
  const where = input.platform
    ? `Meu site é feito em ${input.platform}.`
    : "Não sei em que plataforma meu site foi feito; se precisar, me diga como descobrir.";
  return `Sou dono do site ${input.crawl.origin} e não sou técnico. ${where} Uma auditoria de SEO encontrou o problema abaixo e eu quero corrigir sozinho, pelo painel do site.

${header(input)}

O que a auditoria sugere colocar em cada página:
${pagesBlock(input)}

Me explique passo a passo, com o nome exato dos menus e botões, como fazer essa correção. Se precisar de um plugin ou app grátis, indique um confiável. Se for arriscado fazer sozinho, me diga o que pedir para o meu desenvolvedor, numa mensagem pronta para eu enviar.`;
}

function serverPrompt(input: PromptInput): string {
  return `Você é especialista em hospedagem e configuração de servidores web. Preciso corrigir um problema de SEO no meu site ${input.crawl.origin}.

${header(input)}

Configuração sugerida pela auditoria:
${pagesBlock(input)}

Meu site está hospedado em: [escreva aqui: Vercel, Hostinger, Locaweb, KingHost, HostGator, Cloudflare, servidor próprio com Apache ou Nginx...].
Me dê a configuração exata para essa hospedagem, onde colar (arquivo ou menu do painel) e como testar depois que estiver no ar. Avise se a mudança pode derrubar o site e como desfazer.`;
}

function contentPrompt(input: PromptInput): string {
  return `Você é redator de SEO em português do Brasil. Escreva os textos para corrigir o problema abaixo no site da ${input.brand} (${input.crawl.origin}).

${header(input)}

Páginas e o rascunho que a auditoria já montou:
${pagesBlock(input)}

Regras:
- Título (<title>): até 60 caracteres, palavra principal no começo, nome da marca no fim.
- Descrição (meta description): entre 120 e 155 caracteres, com um convite para clicar.
- Títulos e descrições diferentes para cada página.
- Texto natural, sem repetir palavra-chave à força, falando com o cliente brasileiro.
- Para textos longos: mínimo de 300 palavras, com subtítulos (H2) e uma seção de perguntas frequentes.
Devolva página por página, já no formato HTML para colar.`;
}

export function buildPrompts(input: PromptInput): FixPrompt[] {
  const targets: PromptTarget[] = ["code-editor", "chat"];
  if (input.items.some((i) => i.kind === "server" || i.kind === "file")) targets.push("server");
  if (CONTENT_CHECKS.has(input.issue.id)) targets.push("content");
  const make: Record<PromptTarget, (i: PromptInput) => string> = {
    "code-editor": codeEditorPrompt,
    chat: chatPrompt,
    server: serverPrompt,
    content: contentPrompt,
  };
  return targets.map((target) => ({ target, label: PROMPT_TARGET_LABEL[target], prompt: make[target](input) }));
}
