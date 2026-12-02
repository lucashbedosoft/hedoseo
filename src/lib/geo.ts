/**
 * GEO (otimização para IAs): resumo do que faz um site ser lido e citado por ChatGPT, Gemini,
 * Claude e Perplexity. Não é uma nota nova de SEO: é uma lista curta de "está pronto ou não",
 * montada a partir do que o crawl já coletou (llms.txt, JSON-LD e robots.txt).
 *
 * O que NÃO fazemos: perguntar às IAs se elas citam o site. Aqui só medimos se o site deixa.
 */
import { hasOwnGroup, isAllowedByRobots, rulesFor } from "./crawler/robots";
import type { CrawlResult } from "./crawler/types";
import type { Lang } from "./lang";
import type { GeoItem, GeoSummary } from "./report-types";

/** Robôs conferidos no bloco de GEO, com quem está por trás de cada um. */
export const GEO_BOTS: { agent: string; label: string; labelEn: string }[] = [
  { agent: "GPTBot", label: "robô da OpenAI, dona do ChatGPT", labelEn: "OpenAI's crawler, the company behind ChatGPT" },
  { agent: "ClaudeBot", label: "robô da Anthropic, dona do Claude", labelEn: "Anthropic's crawler, the company behind Claude" },
  { agent: "Google-Extended", label: "controle do Google para o Gemini", labelEn: "Google's control for Gemini" },
];

/** Escolhe o texto do idioma: t("português", "English"). */
const tr = (lang: Lang) => (pt: string, en: string) => (lang === "en" ? en : pt);

const ENTITY = /^(Organization|Corporation|LocalBusiness|Store|Restaurant|ProfessionalService|WebSite)$/;

function llmsItem(crawl: CrawlResult, lang: Lang): GeoItem {
  const t = tr(lang);
  const base = { id: "llms-txt", label: t("Arquivo /llms.txt", "/llms.txt file") };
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
            "O site tem /llms.txt no formato certo: as IAs recebem um resumo do que você faz e das páginas que importam.",
            "The site has a well-formed /llms.txt: AI tools get a summary of what you do and the pages that matter.",
          ),
        }
      : {
          ...base,
          status: "warn",
          detail: t(
            "O /llms.txt existe, mas está fora do formato (deve começar com \"# Nome do site\" e listar links em Markdown).",
            "/llms.txt exists but isn't in the expected format (it should start with \"# Site name\" and list links in Markdown).",
          ),
        };
  }
  if (l.status === 404 || l.status === 410) {
    return {
      ...base,
      status: "fail",
      detail: t(
        "O site não tem /llms.txt, o resumo em texto simples que as IAs leem para entender quem você é.",
        "The site has no /llms.txt, the plain-text summary AI tools read to understand who you are.",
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
  const base = { id: "json-ld", label: t("Schema JSON-LD válido", "Valid JSON-LD schema") };
  const pages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  if (pages.length === 0)
    return {
      ...base,
      status: "unknown",
      detail: t("Nenhuma página pôde ser lida para conferir os dados estruturados.", "No page could be read to check the structured data."),
    };
  const invalid = pages.filter((p) => p.jsonLd.some((j) => !j.valid)).length;
  if (invalid) {
    return {
      ...base,
      status: "fail",
      detail: t(
        `${invalid} ${invalid === 1 ? "página tem" : "páginas têm"} JSON-LD com erro de sintaxe. Um bloco com erro é ignorado inteiro.`,
        `${invalid} ${invalid === 1 ? "page has" : "pages have"} JSON-LD with a syntax error. A block with an error is ignored entirely.`,
      ),
    };
  }
  const withData = pages.filter((p) => p.jsonLd.length > 0).length;
  if (withData === 0) {
    return {
      ...base,
      status: "fail",
      detail: t(
        "Nenhuma página tem JSON-LD. Sem ele, as IAs precisam adivinhar o que é a empresa, o produto ou o artigo.",
        "No page has JSON-LD. Without it, AI tools have to guess what the company, product or article is.",
      ),
    };
  }
  const home = pages.find((p) => p.depth === 0) ?? pages[0];
  const homeHasEntity = home.jsonLd.flatMap((j) => j.types).some((t) => ENTITY.test(t));
  if (!homeHasEntity) {
    return {
      ...base,
      status: "warn",
      detail: t(
        `${withData} de ${pages.length} páginas têm JSON-LD válido, mas a página inicial não diz quem é a empresa (Organization ou LocalBusiness).`,
        `${withData} of ${pages.length} pages have valid JSON-LD, but the home page doesn't say who the company is (Organization or LocalBusiness).`,
      ),
    };
  }
  return {
    ...base,
    status: "pass",
    detail: t(
      `${withData} de ${pages.length} páginas têm JSON-LD válido, e a página inicial diz quem é a empresa.`,
      `${withData} of ${pages.length} pages have valid JSON-LD, and the home page says who the company is.`,
    ),
  };
}

function botItem(crawl: CrawlResult, bot: (typeof GEO_BOTS)[number], lang: Lang): GeoItem {
  const t = tr(lang);
  const { agent } = bot;
  const label = lang === "en" ? bot.labelEn : bot.label;
  const base = { id: `robots-${agent.toLowerCase()}`, label: t(`robots.txt libera ${agent}`, `robots.txt allows ${agent}`) };
  const { robots, origin } = crawl;
  if (!robots.exists)
    return {
      ...base,
      status: "pass",
      detail: t(`O site não tem robots.txt, então o ${agent}, ${label}, pode ler tudo.`, `The site has no robots.txt, so ${agent}, ${label}, can read everything.`),
    };
  if (isAllowedByRobots(robots, `${origin}/`, rulesFor(robots, agent))) {
    return { ...base, status: "pass", detail: t(`O ${agent}, ${label}, pode ler o site.`, `${agent}, ${label}, can read the site.`) };
  }
  return {
    ...base,
    status: "fail",
    detail: hasOwnGroup(robots, agent)
      ? t(`O robots.txt tem uma regra só para o ${agent}, ${label}, que proíbe o site inteiro.`, `robots.txt has a rule just for ${agent}, ${label}, that blocks the whole site.`)
      : t(
          `O robots.txt proíbe o site inteiro para todos os robôs, e isso inclui o ${agent}, ${label}.`,
          `robots.txt blocks the whole site for all crawlers, and that includes ${agent}, ${label}.`,
        ),
  };
}

export function buildGeo(crawl: CrawlResult, lang: Lang = "pt"): GeoSummary {
  const items = [llmsItem(crawl, lang), jsonLdItem(crawl, lang), ...GEO_BOTS.map((b) => botItem(crawl, b, lang))];
  const known = items.filter((i) => i.status !== "unknown");
  const points = known.reduce((s, i) => s + (i.status === "pass" ? 1 : i.status === "warn" ? 0.5 : 0), 0);
  return {
    score: known.length ? Math.round((points / known.length) * 100) : 0,
    passed: items.filter((i) => i.status === "pass").length,
    total: items.length,
    items,
  };
}
