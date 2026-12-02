/**
 * GEO (otimização para IAs): resumo do que faz um site ser lido e citado por ChatGPT, Gemini,
 * Claude e Perplexity. Não é uma nota nova de SEO: é uma lista curta de "está pronto ou não",
 * montada a partir do que o crawl já coletou (llms.txt, JSON-LD e robots.txt).
 *
 * O que NÃO fazemos: perguntar às IAs se elas citam o site. Aqui só medimos se o site deixa.
 */
import { hasOwnGroup, isAllowedByRobots, rulesFor } from "./crawler/robots";
import type { CrawlResult } from "./crawler/types";
import type { GeoItem, GeoSummary } from "./report-types";

/** Robôs conferidos no bloco de GEO, com quem está por trás de cada um. */
export const GEO_BOTS: { agent: string; label: string }[] = [
  { agent: "GPTBot", label: "robô da OpenAI, dona do ChatGPT" },
  { agent: "ClaudeBot", label: "robô da Anthropic, dona do Claude" },
  { agent: "Google-Extended", label: "controle do Google para o Gemini" },
];

const ENTITY = /^(Organization|Corporation|LocalBusiness|Store|Restaurant|ProfessionalService|WebSite)$/;

function llmsItem(crawl: CrawlResult): GeoItem {
  const base = { id: "llms-txt", label: "Arquivo /llms.txt" };
  const l = crawl.probes?.llmsTxt;
  if (!l || l.status === 0) return { ...base, status: "unknown", detail: "Não conseguimos conferir o /llms.txt nesta auditoria." };
  if (l.status === 200) {
    const body = (l.body ?? "").trim();
    const ok = /^#\s+\S/.test(body) && !/^<!doctype|^<html/i.test(body);
    return ok
      ? { ...base, status: "pass", detail: "O site tem /llms.txt no formato certo: as IAs recebem um resumo do que você faz e das páginas que importam." }
      : { ...base, status: "warn", detail: "O /llms.txt existe, mas está fora do formato (deve começar com \"# Nome do site\" e listar links em Markdown)." };
  }
  if (l.status === 404 || l.status === 410) {
    return { ...base, status: "fail", detail: "O site não tem /llms.txt, o resumo em texto simples que as IAs leem para entender quem você é." };
  }
  return { ...base, status: "unknown", detail: `O /llms.txt respondeu com o código ${l.status}, então não deu para ler.` };
}

function jsonLdItem(crawl: CrawlResult): GeoItem {
  const base = { id: "json-ld", label: "Schema JSON-LD válido" };
  const pages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  if (pages.length === 0) return { ...base, status: "unknown", detail: "Nenhuma página pôde ser lida para conferir os dados estruturados." };
  const invalid = pages.filter((p) => p.jsonLd.some((j) => !j.valid)).length;
  if (invalid) {
    return { ...base, status: "fail", detail: `${invalid} ${invalid === 1 ? "página tem" : "páginas têm"} JSON-LD com erro de sintaxe. Um bloco com erro é ignorado inteiro.` };
  }
  const withData = pages.filter((p) => p.jsonLd.length > 0).length;
  if (withData === 0) {
    return { ...base, status: "fail", detail: "Nenhuma página tem JSON-LD. Sem ele, as IAs precisam adivinhar o que é a empresa, o produto ou o artigo." };
  }
  const home = pages.find((p) => p.depth === 0) ?? pages[0];
  const homeHasEntity = home.jsonLd.flatMap((j) => j.types).some((t) => ENTITY.test(t));
  if (!homeHasEntity) {
    return { ...base, status: "warn", detail: `${withData} de ${pages.length} páginas têm JSON-LD válido, mas a página inicial não diz quem é a empresa (Organization ou LocalBusiness).` };
  }
  return { ...base, status: "pass", detail: `${withData} de ${pages.length} páginas têm JSON-LD válido, e a página inicial diz quem é a empresa.` };
}

function botItem(crawl: CrawlResult, agent: string, label: string): GeoItem {
  const base = { id: `robots-${agent.toLowerCase()}`, label: `robots.txt libera ${agent}` };
  const { robots, origin } = crawl;
  if (!robots.exists) return { ...base, status: "pass", detail: `O site não tem robots.txt, então o ${agent}, ${label}, pode ler tudo.` };
  if (isAllowedByRobots(robots, `${origin}/`, rulesFor(robots, agent))) {
    return { ...base, status: "pass", detail: `O ${agent}, ${label}, pode ler o site.` };
  }
  return {
    ...base,
    status: "fail",
    detail: hasOwnGroup(robots, agent)
      ? `O robots.txt tem uma regra só para o ${agent}, ${label}, que proíbe o site inteiro.`
      : `O robots.txt proíbe o site inteiro para todos os robôs, e isso inclui o ${agent}, ${label}.`,
  };
}

export function buildGeo(crawl: CrawlResult): GeoSummary {
  const items = [llmsItem(crawl), jsonLdItem(crawl), ...GEO_BOTS.map((b) => botItem(crawl, b.agent, b.label))];
  const known = items.filter((i) => i.status !== "unknown");
  const points = known.reduce((s, i) => s + (i.status === "pass" ? 1 : i.status === "warn" ? 0.5 : 0), 0);
  return {
    score: known.length ? Math.round((points / known.length) * 100) : 0,
    passed: items.filter((i) => i.status === "pass").length,
    total: items.length,
    items,
  };
}
