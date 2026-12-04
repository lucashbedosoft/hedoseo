/**
 * GEO (otimização para IAs): acesso técnico das IAs ao site. Não é uma nota nova de SEO nem
 * promessa de ser citado: é uma lista curta do que dá para medir pelo crawl.
 *
 * Itens que contam no resumo (os mesmos problemas que pesam na categoria "Busca com IA" e em
 * "Dados estruturados" da nota):
 * - robots.txt libera os robôs que as IAs usam para buscar páginas na hora de responder;
 * - dados estruturados válidos e a home dizendo quem é a empresa;
 * - conteúdo no HTML, sem depender de JavaScript.
 * Itens opcionais (aparecem, mas não entram no "x de y" nem na porcentagem, como as dicas da nota):
 * - robôs de treino de IA (bloquear é escolha legítima);
 * - /llms.txt (nenhuma IA grande confirmou que usa).
 *
 * O que NÃO fazemos: perguntar às IAs se elas citam o site. Aqui só medimos se o site deixa.
 */
import { isAllowedByRobots, rulesFor } from "./crawler/robots";
import type { CrawlResult, PageData } from "./crawler/types";
import type { Lang } from "./lang";
import type { GeoItem, GeoSummary } from "./report-types";

/** Robôs que buscam páginas para as IAs responderem e citarem (o que decide aparecer nas respostas). */
export const GEO_SEARCH_BOTS: { agent: string; who: string }[] = [
  { agent: "OAI-SearchBot", who: "ChatGPT" },
  { agent: "ChatGPT-User", who: "ChatGPT" },
  { agent: "PerplexityBot", who: "Perplexity" },
  { agent: "Claude-SearchBot", who: "Claude" },
  { agent: "Claude-User", who: "Claude" },
];

/** Robôs de treino de modelos (e o controle do Google para o Gemini): bloquear é escolha do dono do site. */
export const GEO_TRAINING_BOTS = ["GPTBot", "ClaudeBot", "Google-Extended"];

/** Itens que aparecem no bloco mas não entram no resumo. */
const OPTIONAL = new Set(["robots-ai-training", "llms-txt"]);

/** Escolhe o texto do idioma: t("português", "English"). */
const tr = (lang: Lang) => (pt: string, en: string) => (lang === "en" ? en : pt);

const ENTITY = /^(Organization|Corporation|LocalBusiness|Store|Restaurant|ProfessionalService|WebSite|NewsMediaOrganization|OnlineStore|OnlineBusiness)$/;

/** Microdata que só marca o layout do tema (não descreve o conteúdo). */
const LAYOUT_MICRODATA = /^(WebPage|WPHeader|WPFooter|WPSideBar|WPAdBlock|SiteNavigationElement|webpage)$/;

const okPages = (crawl: CrawlResult) => crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);

function llmsItem(crawl: CrawlResult, lang: Lang): GeoItem {
  const t = tr(lang);
  const base = { id: "llms-txt", label: t("Arquivo /llms.txt (opcional)", "/llms.txt file (optional)"), optional: true };
  const l = crawl.probes?.llmsTxt;
  if (!l || l.status === 0)
    return { ...base, status: "unknown", detail: t("Não conseguimos conferir o /llms.txt nesta auditoria.", "We couldn't check /llms.txt in this audit.") };
  if (l.status === 200) {
    const body = (l.body ?? "").trim();
    const ok = /^#\s+\S/.test(body) && !/^<!doctype|^<html/i.test(body);
    return ok
      ? {
          ...base,
          status: "pass",
          detail: t(
            "O site tem /llms.txt no formato da proposta. É opcional: nenhuma IA grande confirmou que usa o arquivo.",
            "The site has a /llms.txt in the proposed format. It's optional: no major AI company has confirmed it uses the file.",
          ),
        }
      : {
          ...base,
          status: "warn",
          detail: t(
            "O /llms.txt existe, mas está fora do formato da proposta (deve começar com \"# Nome do site\" e listar links em Markdown). É opcional.",
            "/llms.txt exists but isn't in the proposed format (it should start with \"# Site name\" and list links in Markdown). It's optional.",
          ),
        };
  }
  if (l.status === 404 || l.status === 410) {
    return {
      ...base,
      status: "warn",
      detail: t(
        "O site não tem /llms.txt. É opcional: é uma proposta de resumo do site para IAs, e nenhuma IA grande (Google, OpenAI, Anthropic) confirmou que usa. Não conta no resumo.",
        "The site has no /llms.txt. It's optional: it's a proposed site summary for AI tools, and no major AI company (Google, OpenAI, Anthropic) has confirmed it uses it. It doesn't count toward the summary.",
      ),
    };
  }
  return {
    ...base,
    status: "unknown",
    detail: t(`O /llms.txt respondeu com o código ${l.status}, então não deu para ler.`, `/llms.txt answered with status ${l.status}, so we couldn't read it.`),
  };
}

function jsonLdItem(crawl: CrawlResult, lang: Lang): GeoItem {
  const t = tr(lang);
  const base = { id: "json-ld", label: t("Dados estruturados válidos (schema.org)", "Valid structured data (schema.org)") };
  const pages = okPages(crawl);
  if (pages.length === 0)
    return {
      ...base,
      status: "unknown",
      detail: t("Nenhuma página pôde ser lida para conferir os dados estruturados.", "No page could be read to check the structured data."),
    };
  const invalidPages = pages.filter((p) => p.jsonLd.some((j) => !j.valid));
  const invalid = invalidPages.length;
  if (invalid) {
    // erro na home ou na maioria das páginas é falha; em poucas páginas internas, é parcial
    const homePage = pages.find((p) => p.depth === 0) ?? pages[0];
    const serious = invalidPages.includes(homePage) || invalid * 2 > pages.length;
    return {
      ...base,
      status: serious ? "fail" : "warn",
      detail: t(
        `${invalid} ${invalid === 1 ? "página tem" : "páginas têm"} JSON-LD com erro de sintaxe. Um bloco com erro é ignorado inteiro.`,
        `${invalid} ${invalid === 1 ? "page has" : "pages have"} JSON-LD with a syntax error. A block with an error is ignored entirely.`,
      ),
    };
  }
  // microdata que descreve o conteúdo (NewsArticle, Product...) também conta; a de layout do tema, não
  const hasData = (p: PageData) =>
    p.jsonLd.length > 0 || (p.schema ?? []).some((n) => n.source === "microdata" && !LAYOUT_MICRODATA.test(n.type));
  const withData = pages.filter(hasData).length;
  if (withData === 0) {
    return {
      ...base,
      status: "fail",
      detail: t(
        "Nenhuma página tem dados estruturados (JSON-LD ou microdata). Sem eles, as IAs precisam adivinhar o que é a empresa, o produto ou o artigo.",
        "No page has structured data (JSON-LD or microdata). Without it, AI tools have to guess what the company, product or article is.",
      ),
    };
  }
  const home = pages.find((p) => p.depth === 0) ?? pages[0];
  const homeTypes = [...home.jsonLd.flatMap((j) => j.types), ...(home.schema ?? []).map((n) => n.type)];
  if (!homeTypes.some((x) => ENTITY.test(x))) {
    return {
      ...base,
      status: "warn",
      detail: t(
        `${withData} de ${pages.length} páginas têm dados estruturados válidos, mas a página inicial não diz quem é a empresa (Organization ou LocalBusiness).`,
        `${withData} of ${pages.length} pages have valid structured data, but the home page doesn't say who the company is (Organization or LocalBusiness).`,
      ),
    };
  }
  return {
    ...base,
    status: "pass",
    detail: t(
      `${withData} de ${pages.length} páginas têm dados estruturados válidos, e a página inicial diz quem é a empresa.`,
      `${withData} of ${pages.length} pages have valid structured data, and the home page says who the company is.`,
    ),
  };
}

/** Robôs da lista que o robots.txt impede de ler a home (por regra própria ou pelo bloqueio geral). */
function blocked(crawl: CrawlResult, agents: string[]): string[] {
  const { robots, origin } = crawl;
  if (!robots.exists) return [];
  return agents.filter((a) => !isAllowedByRobots(robots, `${origin}/`, rulesFor(robots, a)));
}

function searchBotsItem(crawl: CrawlResult, lang: Lang): GeoItem {
  const t = tr(lang);
  const base = { id: "robots-ai-search", label: t("robots.txt libera os robôs de busca das IAs", "robots.txt allows AI search crawlers") };
  // Sem robots.txt nada bloqueia as IAs, mas dizer "robots.txt libera" contradiz o problema "robots.txt ausente".
  if (!crawl.robots.exists) {
    return {
      ...base,
      label: t("Sem robots.txt (robôs de busca das IAs liberados por padrão)", "No robots.txt (AI search crawlers allowed by default)"),
      status: "pass",
      detail: t(
        "O site não tem robots.txt, então os robôs do ChatGPT, do Perplexity e do Claude podem ler o site por padrão. Criar um robots.txt torna essa regra explícita.",
        "The site has no robots.txt, so the ChatGPT, Perplexity and Claude crawlers can read it by default. Adding a robots.txt makes the rule explicit.",
      ),
    };
  }
  const b = blocked(crawl, GEO_SEARCH_BOTS.map((x) => x.agent));
  if (!b.length) {
    return {
      ...base,
      status: "pass",
      detail: t(
        "Os robôs que o ChatGPT, o Perplexity e o Claude usam para buscar páginas na hora de responder podem ler o site.",
        "The crawlers ChatGPT, Perplexity and Claude use to fetch pages when answering can read the site.",
      ),
    };
  }
  const who = [...new Set(GEO_SEARCH_BOTS.filter((x) => b.includes(x.agent)).map((x) => x.who))].join(", ");
  return {
    ...base,
    status: "fail",
    detail: t(
      `O robots.txt bloqueia ${b.join(", ")}. Sem eles, o site não aparece nas respostas com busca do ${who}.`,
      `robots.txt blocks ${b.join(", ")}. Without them, the site can't show up in ${who}'s search answers.`,
    ),
  };
}

function trainingBotsItem(crawl: CrawlResult, lang: Lang): GeoItem {
  const t = tr(lang);
  const base = { id: "robots-ai-training", label: t("Robôs de treino de IA (opcional)", "AI training crawlers (optional)"), optional: true };
  if (!crawl.robots.exists) {
    return {
      ...base,
      label: t("Sem robots.txt (robôs de treino de IA liberados por padrão, opcional)", "No robots.txt (AI training crawlers allowed by default, optional)"),
      status: "pass",
      detail: t(
        "Sem robots.txt, GPTBot, ClaudeBot e Google-Extended podem ler o site por padrão: o conteúdo pode entrar no treino dos modelos. Para impedir isso, crie um robots.txt.",
        "With no robots.txt, GPTBot, ClaudeBot and Google-Extended can read the site by default: the content may be used to train the models. To prevent that, create a robots.txt.",
      ),
    };
  }
  const b = blocked(crawl, GEO_TRAINING_BOTS);
  if (!b.length) {
    return {
      ...base,
      status: "pass",
      detail: t(
        "GPTBot, ClaudeBot e Google-Extended podem ler o site: o conteúdo pode entrar no treino dos modelos.",
        "GPTBot, ClaudeBot and Google-Extended can read the site: the content may be used to train the models.",
      ),
    };
  }
  return {
    ...base,
    status: "warn",
    detail: t(
      `O robots.txt bloqueia ${b.join(", ")}. É uma escolha legítima: não tira o site das respostas com busca, só do treino dos modelos. Não conta no resumo.`,
      `robots.txt blocks ${b.join(", ")}. That's a legitimate choice: it doesn't remove the site from search answers, only from model training. It doesn't count toward the summary.`,
    ),
  };
}

/** Página indexável cujo HTML não tem o conteúdo (esqueleto de app) ou não tem o H1 (montado por JS). */
function jsContentItem(crawl: CrawlResult, lang: Lang): GeoItem {
  const t = tr(lang);
  const base = { id: "js-content", label: t("Conteúdo no HTML, sem depender de JavaScript", "Content in the HTML, without relying on JavaScript") };
  const pages = okPages(crawl);
  if (pages.length === 0)
    return { ...base, status: "unknown", detail: t("Nenhuma página pôde ser lida.", "No page could be read.") };
  const shell = pages.filter((p) => p.jsShell && !p.hasNoscript);
  const noH1 = pages.filter((p) => !p.jsShell && !!p.jsFramework && !p.headings.some((h) => h.level === 1 && !!h.text));
  const home = pages.find((p) => p.depth === 0) ?? pages[0];
  if (shell.includes(home)) {
    return {
      ...base,
      status: "fail",
      detail: t(
        "A página inicial chega quase vazia no HTML e é montada por JavaScript. Robôs de IA em geral não rodam JavaScript e não veem o conteúdo.",
        "The home page arrives almost empty in the HTML and is assembled by JavaScript. AI crawlers generally don't run JavaScript and can't see the content.",
      ),
    };
  }
  if (shell.length || noH1.length) {
    const n = shell.length + noH1.length;
    return {
      ...base,
      status: "warn",
      detail: t(
        `${n} de ${pages.length} páginas dependem de JavaScript para mostrar o conteúdo ou o título principal (H1). Robôs de IA que não rodam JavaScript veem essas páginas incompletas.`,
        `${n} of ${pages.length} pages rely on JavaScript to show their content or main heading (H1). AI crawlers that don't run JavaScript see those pages incomplete.`,
      ),
    };
  }
  return {
    ...base,
    status: "pass",
    detail: t(
      "O texto e o título principal das páginas analisadas já vêm no HTML: as IAs leem sem precisar rodar JavaScript.",
      "The text and main heading of the analyzed pages are already in the HTML: AI tools can read them without running JavaScript.",
    ),
  };
}

export function buildGeo(crawl: CrawlResult, lang: Lang = "pt"): GeoSummary {
  const items = [
    searchBotsItem(crawl, lang),
    jsonLdItem(crawl, lang),
    jsContentItem(crawl, lang),
    trainingBotsItem(crawl, lang),
    llmsItem(crawl, lang),
  ];
  // o resumo (x de y e a porcentagem) usa só os itens que importam; os opcionais só aparecem
  const core = items.filter((i) => !OPTIONAL.has(i.id));
  const known = core.filter((i) => i.status !== "unknown");
  const points = known.reduce((s, i) => s + (i.status === "pass" ? 1 : i.status === "warn" ? 0.5 : 0), 0);
  return {
    score: known.length ? Math.round((points / known.length) * 100) : 0,
    passed: core.filter((i) => i.status === "pass").length,
    total: core.length,
    items,
  };
}
