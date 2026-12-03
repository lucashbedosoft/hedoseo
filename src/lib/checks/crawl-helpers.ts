/**
 * Apoio dos checks de rastreio, links e estrutura do site: status que não são "quebrado",
 * origem dos links e quanto do site a amostra cobriu.
 */
import { isAllowedByRobots } from "../crawler/robots";
import type { CrawlResult, LinkCheck } from "../crawler/types";
import { PRIVATE_PATH, isPrivatePath, isSameSite, looksLikeAsset } from "../crawler/url";
import type { L } from "../lang";
import type { CheckContext } from "./types";

/**
 * Respostas que são bloqueio do nosso robô (login, firewall, limite de acessos, o 999 do
 * LinkedIn), não página quebrada. Não dá para saber se a página existe.
 */
export const isBlockStatus = (s: number) => s === 401 || s === 403 || s === 429 || s > 599;

/** Erros de rede que dizem que o endereço não funciona para ninguém (e não lentidão momentânea). */
const DEAD_LINK_ERRORS = /^(ENOTFOUND|ECONNREFUSED|REDIRECT_LOOP|CERT_|ERR_TLS_|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT|UNABLE_TO_VERIFY)/;

/**
 * Link quebrado de verdade: 404, 410, erro de servidor (500-599) ou endereço que não existe /
 * recusa conexão. Bloqueio anti-robô (401, 403, 429, 999, desafio da Cloudflare) e tempo
 * esgotado não contam: não provam que o link está quebrado.
 */
export function isBrokenLink(s: LinkCheck): boolean {
  if (s.botBlocked || isBlockStatus(s.status)) return false;
  if (s.status === 0) return DEAD_LINK_ERRORS.test(s.errorCode ?? "");
  return s.status === 404 || s.status === 410 || (s.status >= 500 && s.status <= 599);
}

/**
 * Página que não precisa de links nem de sitemap: login, conta, carrinho e também a de
 * agradecimento depois de um formulário ("/obrigado/"), que ninguém linka de propósito.
 */
export function isUtilityPage(url: string): boolean {
  try {
    return isPrivatePath(url) || PRIVATE_PATH.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

/** Outras páginas rastreadas que linkam para a URL (na ordem do rastreio; a própria não conta). */
export function linkSources(crawl: CrawlResult, url: string): string[] {
  return [...(crawl.inlinks.get(url) ?? [])].filter((from) => from !== url);
}

/** A URL recebe link de outra página rastreada (não veio só do sitemap). */
export function isLinked(crawl: CrawlResult, ...urls: string[]): boolean {
  return urls.some((u) => linkSources(crawl, u).length > 0);
}

/** "url (404) ← origem1, origem2; ..." para até 5 exemplos. */
export function examples(
  crawl: CrawlResult,
  items: { url: string; status: number | string; shown?: string }[],
  noResponse: L,
): L {
  const fmt = (lang: "pt" | "en") =>
    items
      .slice(0, 5)
      .map(({ url, status, shown }) => {
        const from = linkSources(crawl, url).slice(0, 2).join(", ");
        return `${shown ?? url} (${status || noResponse[lang]})${from ? ` ← ${from}` : ""}`;
      })
      .join("; ");
  return { pt: fmt("pt"), en: fmt("en") };
}

/** Endereço da raiz do domínio auditado. */
export const rootUrl = (crawl: CrawlResult) => `${crawl.origin}/`;

/**
 * Status da raiz do domínio, se ela está fora do ar (402, 5xx, sem resposta, 404): da página
 * rastreada ou da sonda feita quando a auditoria começou num caminho (/blog/).
 */
export function rootDown(crawl: CrawlResult): { url: string; status: number } | null {
  const root = rootUrl(crawl);
  const page = crawl.pages.find((p) => p.fetch.url === root || p.url === root);
  const status = page ? page.fetch.status : crawl.probes?.root?.status;
  if (status === undefined || isBlockStatus(status)) return null;
  return status === 0 || status >= 400 ? { url: root, status } : null;
}

/**
 * Quanto do site a amostra cobriu: URLs do sitemap (deste site, que o robots.txt deixa rastrear,
 * fora login/carrinho) que viraram páginas rastreadas. Sem sitemap, a amostra é completa se o
 * rastreio acabou antes do limite de páginas (achou tudo que os links alcançam).
 */
export function sampleCoverage(ctx: CheckContext): { complete: boolean; analyzed: number; known: number } {
  const { crawl } = ctx;
  const analyzed = ctx.htmlPages.length;
  if (crawl.sitemap.truncated) return { complete: false, analyzed, known: 0 };
  const known = [...new Set(crawl.sitemap.urls)].filter(
    (u) => isSameSite(u, crawl.origin) && !isPrivatePath(u) && !looksLikeAsset(u) && isAllowedByRobots(crawl.robots, u),
  );
  if (!known.length) return { complete: crawl.pages.length < (crawl.maxPages ?? Infinity), analyzed, known: 0 };
  const seen = new Set(crawl.pages.flatMap((p) => [p.url, p.fetch.url]));
  for (const [u, s] of crawl.linkStatus) if (s.finalUrl && seen.has(s.finalUrl)) seen.add(u);
  const covered = known.filter((u) => seen.has(u)).length;
  return { complete: covered / known.length >= 0.8, analyzed, known: known.length };
}
