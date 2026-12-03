/**
 * Prompts prontos para IA: em vez de um prompt genérico, cada um já leva a URL,
 * o trecho que existe hoje no site, a correção esperada e a instrução exata.
 * Um prompt por destino (editor de código, chat, servidor, texto).
 */
import type { CrawlResult, PageData } from "../crawler/types";
import { tr, type L, type Lang } from "../lang";
import type { FixItem, FixPrompt, Issue, PromptTarget } from "../report-types";
import { plural } from "../checks/types";
import { EXTRA_CONTENT_CHECKS, extraSnippet } from "./extra";
import { isFramework, isHosted, platformName, type Platform, type Stack } from "./platform";
import { translator, type T } from "./text";

// a detecção de plataforma mora em platform.ts; reexporta para quem já importava daqui
export { detectHosting, detectPlatform, type Hosting, type Platform } from "./platform";

/** Quantas páginas entram por extenso no prompt; as demais viram "aplique a mesma regra". */
export const PAGES_PER_PROMPT = 5;

/** Rótulo de cada destino de prompt, nos dois idiomas. */
export const PROMPT_TARGET_LABELS: Record<PromptTarget, L> = {
  "code-editor": {
    pt: "Editor de código com IA (Cursor, Claude Code, Copilot, Lovable)",
    en: "AI code editor (Cursor, Claude Code, Copilot, Lovable)",
  },
  chat: {
    pt: "ChatGPT, Gemini ou Claude (passo a passo no painel do site)",
    en: "ChatGPT, Gemini or Claude (step by step in your site's dashboard)",
  },
  server: {
    pt: "Servidor e hospedagem (Vercel, Apache, Nginx, Cloudflare)",
    en: "Server and hosting (Vercel, Apache, Nginx, Cloudflare)",
  },
  content: {
    pt: "Textos (títulos, descrições e artigos)",
    en: "Copy (titles, descriptions and articles)",
  },
};

/** Rótulos em português (compatibilidade). */
export const PROMPT_TARGET_LABEL: Record<PromptTarget, string> = {
  "code-editor": PROMPT_TARGET_LABELS["code-editor"].pt,
  chat: PROMPT_TARGET_LABELS.chat.pt,
  server: PROMPT_TARGET_LABELS.server.pt,
  content: PROMPT_TARGET_LABELS.content.pt,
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

function list(t: T, values: string[], max = 6): string {
  const shown = values.slice(0, max).join("\n     ");
  return values.length > max ? `${shown}\n     (+${values.length - max} ${t("outros", "more")})` : shown;
}

/** O que existe hoje no site, para o problema e a página dados. */
export function currentSnippet(issueId: string, page: PageData | undefined, crawl: CrawlResult, lang: Lang = "pt"): string | null {
  const t = translator(lang);
  return baseSnippet(issueId, page, crawl, t) ?? extraSnippet(issueId, page, crawl, t);
}

function baseSnippet(issueId: string, page: PageData | undefined, crawl: CrawlResult, t: T): string | null {
  if (issueId.startsWith("robots-")) {
    if (!crawl.robots.exists) return t("(não existe /robots.txt)", "(/robots.txt does not exist)");
    // sem os comentários: o que importa para a IA são as regras
    const rules = crawl.robots.body
      .split(/\r?\n/)
      .filter((l) => l.trim() && !l.trim().startsWith("#"))
      .join("\n");
    return rules.slice(0, 600) || t("(arquivo vazio)", "(empty file)");
  }
  if (!page) return null;
  const titles = page.titleCount > 1 ? t(`(${page.titleCount} tags <title> na página) `, `(${page.titleCount} <title> tags on the page) `) : "";
  if (issueId.startsWith("title-")) return page.title ? `${titles}<title>${page.title}</title>` : t("(sem <title>)", "(no <title>)");
  if (issueId.startsWith("meta-description")) {
    return page.metaDescription ? `<meta name="description" content="${page.metaDescription}">` : t("(sem meta description)", "(no meta description)");
  }
  if (issueId.startsWith("h1-") || issueId === "heading-level-skip") {
    const hs = page.headings.slice(0, 8).map((h) => `<h${h.level}>${h.text}</h${h.level}>`);
    return hs.length ? list(t, hs, 8) : t("(nenhum título H1-H6)", "(no H1-H6 headings)");
  }
  if (issueId.startsWith("canonical-")) return page.canonical ? `<link rel="canonical" href="${page.canonical}">` : t("(sem canonical)", "(no canonical)");
  if (issueId === "noindex" || issueId === "noindex-in-sitemap") {
    return [
      page.metaRobots && `<meta name="robots" content="${page.metaRobots}">`,
      page.xRobotsTag && `${t("cabeçalho HTTP", "HTTP header")} X-Robots-Tag: ${page.xRobotsTag}`,
    ]
      .filter(Boolean)
      .join("\n     ");
  }
  if (issueId.startsWith("viewport-")) return page.viewport ? `<meta name="viewport" content="${page.viewport}">` : t("(sem meta viewport)", "(no meta viewport)");
  if (issueId === "html-lang-missing") return t("<html> (sem atributo lang)", "<html> (no lang attribute)");
  if (issueId === "img-missing-alt") return list(t, page.images.filter((i) => i.alt === null && !i.decorative).map((i) => `<img src="${i.src}">`));
  if (issueId === "img-lazy-missing") return t(`${page.images.filter((i) => !i.lazy).length} imagens sem loading="lazy"`, `${page.images.filter((i) => !i.lazy).length} images without loading="lazy"`);
  if (issueId === "mixed-content") return list(t, page.mixedContent);
  if (issueId === "nofollow-internal-links") {
    return list(t, page.links.filter((l) => l.internal && l.nofollow).map((l) => `<a href="${l.url}" rel="nofollow">${l.text}</a>`));
  }
  if (issueId === "redirect-chain" || issueId === "temporary-redirect") {
    return [...page.fetch.redirectChain.map((h) => `${h.url} (${h.status})`), page.fetch.finalUrl].join(" → ");
  }
  if (issueId === "thin-content") {
    const heads = page.headings.map((h) => h.text).slice(0, 5).join(" / ");
    return t(`${page.wordCount} palavras. Títulos: ${heads || "nenhum"}`, `${page.wordCount} words. Headings: ${heads || "none"}`);
  }
  if (issueId.startsWith("structured-data")) {
    return page.jsonLd.length
      ? list(t, page.jsonLd.map((j) => (j.valid ? `JSON-LD ${j.types.join(", ") || t("sem @type", "no @type")}` : `${t("JSON-LD inválido", "Invalid JSON-LD")}: ${j.raw.slice(0, 160)}`)))
      : t("(sem dados estruturados)", "(no structured data)");
  }
  if (issueId === "not-https" || issueId === "no-hsts" || issueId === "no-compression") {
    const h = page.fetch.headers;
    const none = t("nenhum", "none");
    return `${page.url} | Content-Encoding: ${h["content-encoding"] ?? none} | Strict-Transport-Security: ${h["strict-transport-security"] ?? none}`;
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
  /** plataforma e hospedagem; sem isso, vale só `platform` */
  stack?: Stack;
  /** idioma do prompt (padrão: português) */
  lang?: Lang;
}

/** Bloco "página por página": URL, o que existe hoje e o que colocar. */
function pagesBlock({ issue, items, crawl, byUrl, lang = "pt" }: PromptInput): string {
  const t = translator(lang);
  const lines: string[] = [];
  const shown = items.slice(0, PAGES_PER_PROMPT);
  shown.forEach((item, n) => {
    const now = currentSnippet(issue.id, item.url ? byUrl.get(item.url) : undefined, crawl, lang);
    lines.push(`${n + 1}. ${item.url ?? t("Site inteiro", "Whole site")} (${item.label})`);
    if (now) lines.push(`   ${t("Hoje", "Today")}:\n     ${now.replace(/\n/g, "\n     ")}`);
    lines.push(`   ${t("Deve ficar", "Should be")}:\n     ${item.code.trimEnd().replace(/\n/g, "\n     ")}`);
  });
  const rest = issue.affectedUrls.length - shown.filter((i) => i.url).length;
  if (rest > 0 && shown.some((i) => i.url)) {
    const more = `${issue.affectedUrls.slice(shown.length, shown.length + 10).join(", ")}${rest > 10 ? ", ..." : ""}`;
    lines.push(
      t(
        `\nO mesmo problema aparece em mais ${plural(rest, "página", "páginas")}: ${more}. Aplique a mesma regra ${rest === 1 ? "a ela" : "a todas"}.`,
        `\nThe same problem appears on ${plural(rest, "more page", "more pages")}: ${more}. Apply the same rule to ${rest === 1 ? "it" : "all of them"}.`,
      ),
    );
  }
  return lines.join("\n");
}

const SEVERITY_LABEL: Record<Issue["severity"], L> = {
  critical: { pt: "crítico", en: "critical" },
  warning: { pt: "importante", en: "important" },
  notice: { pt: "melhoria", en: "improvement" },
};

function header(input: PromptInput): string {
  const { issue, crawl, lang = "pt" } = input;
  const severity = tr(lang, SEVERITY_LABEL[issue.severity]);
  return lang === "en"
    ? `Site: ${crawl.origin}\nSEO problem: ${issue.title} (severity: ${severity})\nWhat is wrong: ${issue.description}\nWhat it should look like: ${issue.recommendation}`
    : `Site: ${crawl.origin}\nProblema de SEO: ${issue.title} (gravidade: ${severity})\nO que está errado: ${issue.description}\nComo deve ficar: ${issue.recommendation}`;
}

/** O que sabemos da pilha, numa frase. Só afirma o que foi detectado. */
function stackLine(input: PromptInput, t: T, who: "site" | "me"): string {
  const p = input.stack?.platform ?? input.platform;
  const hosting = input.stack?.hosting;
  const host = hosting ? t(` e hospedado na ${hosting}`, ` and hosted on ${hosting}`) : "";
  if (p) {
    const name = platformName(p, t);
    return who === "me" ? t(`Meu site é feito em ${name}${host}.`, `My site is built with ${name}${host}.`) : t(`O site é feito em ${name}${host}.`, `The site is built with ${name}${host}.`);
  }
  if (hosting) return who === "me" ? t(`Meu site está hospedado na ${hosting}.`, `My site is hosted on ${hosting}.`) : t(`O site está hospedado na ${hosting}.`, `The site is hosted on ${hosting}.`);
  return who === "me"
    ? t(
        "A auditoria não identificou a plataforma do meu site; se isso mudar o passo a passo, me diga como descobrir.",
        "The audit couldn't identify my site's platform; if that changes the steps, tell me how to find out.",
      )
    : t(
        "A auditoria não identificou a plataforma do site: confira no projeto antes de mudar qualquer coisa.",
        "The audit couldn't identify the site's platform: check the project before changing anything.",
      );
}

function codeEditorPrompt(input: PromptInput): string {
  const t = translator(input.lang ?? "pt");
  if (input.lang === "en") {
    const stack = ` ${stackLine(input, t, "site")}`;
    return `You are a senior software engineer specialized in technical SEO. Fix the problem below in this project's code.${stack}

${header(input)}

Affected pages:
${pagesBlock(input)}

Instructions:
- Find the files that generate these pages (layout, templates, components, route or CMS configuration) and fix it at the source, so new pages are created correctly too.
- Use the "Should be" content as a starting point. If the text doesn't make sense for the page, adjust it while keeping the same format and length limits.
- Don't change the design or any text unrelated to the problem, and don't delete rules or settings that are not the cause.
- At the end, list the files you changed and tell me how to check in the browser that it worked (e.g. view the page source).`;
  }
  const stack = ` ${stackLine(input, t, "site")}`;
  return `Você é um desenvolvedor sênior especialista em SEO técnico. Corrija o problema abaixo no código deste projeto.${stack}

${header(input)}

Páginas afetadas:
${pagesBlock(input)}

Instruções:
- Ache os arquivos que geram essas páginas (layout, templates, componentes, configuração de rotas ou do CMS) e corrija na origem, para que páginas novas já nasçam certas.
- Use o conteúdo de "Deve ficar" como base. Se o texto não fizer sentido para a página, ajuste mantendo o mesmo formato e os limites de tamanho.
- Não mude o visual nem textos que não têm relação com o problema, e não apague regras ou configurações que não são a causa.
- No final, liste os arquivos alterados e diga como eu confiro no navegador que ficou certo (ex: ver o código-fonte da página).`;
}

function chatPrompt(input: PromptInput): string {
  const t = translator(input.lang ?? "pt");
  // site feito em código (Next.js, Nuxt, Gatsby) não tem painel para editar
  const coded = isFramework(input.stack?.platform ?? input.platform);
  if (input.lang === "en") {
    const where = stackLine(input, t, "me");
    return `I own the website ${input.crawl.origin} and I'm not technical. ${where} An SEO audit found the problem below and ${coded ? "I want to understand what to ask my developer (or do myself in the code)." : "I want to fix it myself, through the site's dashboard."}

${header(input)}

What the audit suggests putting on each page:
${pagesBlock(input)}

Explain step by step, with the exact names of the menus and buttons, how to make this fix. Change only what is needed for this problem. If I need a free plugin or app, recommend a trustworthy one. If it's risky to do it myself, tell me what to ask my developer, in a ready-to-send message.`;
  }
  const where = stackLine(input, t, "me");
  return `Sou dono do site ${input.crawl.origin} e não sou técnico. ${where} Uma auditoria de SEO encontrou o problema abaixo e ${coded ? "eu quero entender o que pedir ao desenvolvedor (ou fazer eu mesmo no código)." : "eu quero corrigir sozinho, pelo painel do site."}

${header(input)}

O que a auditoria sugere colocar em cada página:
${pagesBlock(input)}

Me explique passo a passo, com o nome exato dos menus e botões, como fazer essa correção. Mude só o necessário para este problema. Se precisar de um plugin ou app grátis, indique um confiável. Se for arriscado fazer sozinho, me diga o que pedir para o meu desenvolvedor, numa mensagem pronta para eu enviar.`;
}

/** Linha "hospedado em" do prompt de servidor: o que detectamos, ou um campo para o dono preencher. */
function hostingLine(input: PromptInput, t: T): string {
  const p = input.stack?.platform ?? input.platform;
  if (p && isHosted(p)) {
    const name = platformName(p, t);
    return t(
      `Meu site é feito em ${name}, então não tenho acesso ao servidor: diga o que dá para fazer pelo painel da ${name} e o que pedir ao suporte.`,
      `My site is built with ${name}, so I have no server access: tell me what can be done in the ${name} dashboard and what to ask support.`,
    );
  }
  const hosting = input.stack?.hosting;
  if (hosting) return t(`Meu site está hospedado na ${hosting}.`, `My site is hosted on ${hosting}.`);
  return t(
    "Meu site está hospedado em: [escreva aqui: Vercel, Hostinger, Locaweb, KingHost, HostGator, Cloudflare, servidor próprio com Apache ou Nginx...].",
    "My site is hosted on: [write here: Vercel, Netlify, Cloudflare, Hostinger, GoDaddy, SiteGround, your own Apache or Nginx server...].",
  );
}

function serverPrompt(input: PromptInput): string {
  const t = translator(input.lang ?? "pt");
  if (input.lang === "en") {
    return `You are an expert in web hosting and server configuration. I need to fix an SEO problem on my website ${input.crawl.origin}.

${header(input)}

Configuration suggested by the audit:
${pagesBlock(input)}

${hostingLine(input, t)}
Give me the exact configuration for this hosting, where to paste it (file or dashboard menu) and how to test it once it's live. Change only what this problem needs and don't remove existing rules. Warn me if the change could take the site down and how to undo it.`;
  }
  return `Você é especialista em hospedagem e configuração de servidores web. Preciso corrigir um problema de SEO no meu site ${input.crawl.origin}.

${header(input)}

Configuração sugerida pela auditoria:
${pagesBlock(input)}

${hostingLine(input, t)}
Me dê a configuração exata para essa hospedagem, onde colar (arquivo ou menu do painel) e como testar depois que estiver no ar. Mude só o necessário para este problema e não apague regras que já existem. Avise se a mudança pode derrubar o site e como desfazer.`;
}

function contentPrompt(input: PromptInput): string {
  if (input.lang === "en") {
    return `You are an SEO copywriter. Write the copy to fix the problem below on the ${input.brand} website (${input.crawl.origin}). Write in the same language as the site's current content.

${header(input)}

Pages and the draft the audit has already prepared:
${pagesBlock(input)}

Rules:
- Title (<title>): up to 60 characters, main keyword at the start, brand name at the end.
- Description (meta description): between 120 and 155 characters, with an invitation to click.
- Different titles and descriptions for each page.
- Natural writing, no forced keyword repetition, speaking directly to the site's customers.
- For long texts: at least 300 words, with subheadings (H2) and a frequently asked questions section.
Return it page by page, already in HTML format, ready to paste.`;
  }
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
  const lang = input.lang ?? "pt";
  const targets: PromptTarget[] = ["code-editor", "chat"];
  if (input.items.some((i) => i.kind === "server" || i.kind === "file")) targets.push("server");
  if (CONTENT_CHECKS.has(input.issue.id)) targets.push("content");
  const make: Record<PromptTarget, (i: PromptInput) => string> = {
    "code-editor": codeEditorPrompt,
    chat: chatPrompt,
    server: serverPrompt,
    content: contentPrompt,
  };
  return targets.map((target) => ({ target, label: tr(lang, PROMPT_TARGET_LABELS[target]), prompt: make[target](input) }));
}
