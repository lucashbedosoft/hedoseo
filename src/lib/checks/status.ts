import type { CrawlResult, PageData } from "../crawler/types";
import { isAbShuffle, isLocaleRedirect, isPrivatePath, isSameSite, realRedirectHops } from "../crawler/url";
import { examples, isBlockStatus, isLinked, linkSources, rootDown, rootUrl } from "./crawl-helpers";
import { defineCheck } from "./types";

/**
 * Página rastreada que outra página do site linka. URLs que vieram só do sitemap ficam com o
 * check de sitemap (sitemap-bad-urls), para o mesmo erro não sair em três problemas.
 */
const linkedPages = (crawl: CrawlResult, pred: (p: PageData) => boolean) => {
  const root = rootDown(crawl)?.url;
  return crawl.pages.filter((p) => p.fetch.url !== root && p.url !== root && isLinked(crawl, p.fetch.url, p.url) && pred(p));
};

const withStatus = (pages: PageData[]) => pages.map((p) => ({ url: p.fetch.url, status: p.fetch.status }));

/**
 * Endereços do próprio site que redirecionam, com os saltos que não são escolha de idioma:
 * páginas rastreadas, links conferidos por HEAD/GET e URLs que levaram a uma página já vista.
 */
function internalRedirects(crawl: CrawlResult) {
  const out: { url: string; hops: { url: string; status: number }[] }[] = [];
  for (const [url, s] of crawl.linkStatus) {
    if (!s.redirectChain?.length || !s.finalUrl || !isSameSite(url, crawl.origin)) continue;
    // ida para outro domínio (central de ajuda) ou para o login de área restrita é normal
    if (s.offsite || isPrivatePath(s.finalUrl)) continue;
    // volta ao próprio endereço (Hostinger: /email-profissional -> /2 -> /1 -> /email-profissional):
    // é teste A/B ou cookie de sessão, que o Google manda fazer com 302. Não é cadeia de verdade.
    const same = (a: string) => a.replace(/\/+$/, "") === url.replace(/\/+$/, "");
    if (same(s.finalUrl) || s.redirectChain.slice(1).some((h) => same(h.url)) || isAbShuffle(url, s.redirectChain, s.finalUrl)) continue;
    out.push({ url, hops: realRedirectHops(s.redirectChain, s.finalUrl) });
  }
  return out;
}

/** O redirecionamento só troca http por https ou www (o link http:// já tem check próprio). */
function onlySchemeOrHost(from: string, to: string): boolean {
  try {
    const a = new URL(from);
    const b = new URL(to);
    return a.pathname === b.pathname && a.search === b.search && isSameSite(from, to);
  } catch {
    return false;
  }
}

export const statusChecks = [
  defineCheck({
    id: "page-4xx",
    category: "crawlability",
    severity: "warning",
    title: "Páginas linkadas que respondem com erro 4xx",
    description: "Links dentro do site levam a páginas que respondem com erro (ex: 404). Visitantes e buscadores caem num beco sem saída.",
    recommendation: "Restaure o conteúdo, redirecione (301) para a página equivalente ou corrija os links que apontam para essas URLs.",
    run: ({ crawl }) => {
      // 401/403/429 são bloqueio do nosso robô, não página quebrada (ver page-blocked-bot)
      const bad = linkedPages(crawl, (p) => p.fetch.status >= 400 && p.fetch.status < 500 && !isBlockStatus(p.fetch.status));
      if (!bad.length) return { affectedUrls: [] };
      const ex = examples(crawl, withStatus(bad), { pt: "sem resposta", en: "no response" });
      return {
        affectedUrls: bad.map((p) => p.fetch.url),
        description: {
          pt: `Links dentro do site levam a páginas que respondem com erro. Página (status) ← onde está o link: ${ex.pt}`,
          en: `Links within the site lead to pages that respond with an error. Page (status) ← where the link is: ${ex.en}`,
        },
      };
    },
  }),
  defineCheck({
    id: "page-5xx",
    category: "crawlability",
    severity: "critical",
    title: "Páginas com erro de servidor (5xx)",
    description: "O servidor falhou ao responder estas páginas, mesmo na segunda tentativa. Erros 5xx recorrentes fazem o Google reduzir o rastreamento do site.",
    recommendation: "Verifique os logs do servidor para essas rotas e corrija a causa do erro.",
    run: ({ crawl }) => ({ affectedUrls: linkedPages(crawl, (p) => p.fetch.status >= 500 && p.fetch.status <= 599).map((p) => p.fetch.url) }),
  }),
  defineCheck({
    id: "page-unreachable",
    category: "crawlability",
    severity: "critical",
    title: "Páginas inacessíveis",
    description: "Não foi possível obter resposta destas páginas, nem na segunda tentativa (tempo esgotado, erro de DNS ou conexão recusada).",
    recommendation: "Confirme que o servidor responde a essas URLs em menos de 10 segundos e sem bloquear robôs.",
    // loops de redirecionamento têm check próprio (redirect-loop)
    run: ({ crawl }) => ({
      affectedUrls: linkedPages(crawl, (p) => p.fetch.status === 0 && !/loop|demais/i.test(p.fetch.error ?? "")).map((p) => p.fetch.url),
    }),
  }),
  defineCheck({
    id: "page-blocked-bot",
    category: "crawlability",
    severity: "notice",
    advisory: true,
    title: "Páginas bloqueadas para o nosso robô (403)",
    description: "Estas páginas recusaram o acesso do nosso robô (403, 401 ou 429). Costuma ser firewall ou proteção contra robôs, não página quebrada.",
    recommendation: "Abra as páginas no navegador. Se abrirem, confira na Inspeção de URL do Google Search Console se o Google também consegue acessá-las; se não conseguir, libere o Googlebot no firewall ou na CDN.",
    run: ({ crawl }) => {
      const blocked = crawl.pages.filter((p) => isBlockStatus(p.fetch.status) && p.fetch.status <= 599);
      if (!blocked.length) return { affectedUrls: [] };
      const list = blocked
        .slice(0, 5)
        .map((p) => `${p.fetch.url} (${p.fetch.status})`)
        .join("; ");
      return {
        affectedUrls: blocked.map((p) => p.fetch.url),
        description: {
          pt: `Estas páginas recusaram o acesso do nosso robô: ${list}. Costuma ser firewall ou proteção contra robôs, não página quebrada. Não dá para saber, daqui, se o Google também é barrado.`,
          en: `These pages refused access to our bot: ${list}. This is usually a firewall or bot protection, not a broken page. From here we can't tell whether Google is blocked too.`,
        },
      };
    },
  }),
  defineCheck({
    id: "site-root-down",
    category: "crawlability",
    severity: "critical",
    title: "A página inicial do domínio está fora do ar",
    description: "O endereço principal do domínio responde com erro. Quem digita o endereço do site cai numa página de erro.",
    recommendation: "Coloque a raiz do domínio no ar de novo ou redirecione-a (301) para a página principal do site.",
    run: ({ crawl }) => {
      const down = rootDown(crawl);
      if (!down) return { affectedUrls: [] };
      const st = down.status || "sem resposta";
      const stEn = down.status || "no response";
      return {
        affectedUrls: [down.url],
        description: {
          pt: `A raiz do domínio (${rootUrl(crawl)}) responde ${st}. Quem digita só o endereço do site cai numa página de erro, e os links que apontam para a raiz não levam a lugar nenhum.`,
          en: `The domain root (${rootUrl(crawl)}) responds ${stEn}. Anyone who types just the site address lands on an error page, and links pointing to the root lead nowhere.`,
        },
      };
    },
  }),
  defineCheck({
    id: "redirect-chain",
    category: "crawlability",
    severity: "warning",
    title: "Cadeias de redirecionamento",
    description: "Estas URLs passam por 2 ou mais redirecionamentos até a página final, o que desperdiça orçamento de rastreamento e atrasa o carregamento.",
    recommendation: "Faça cada URL antiga redirecionar direto (um único 301) para o destino final.",
    // a escolha de idioma (?hl=pt-br, /en-US/) não conta como salto
    run: ({ crawl }) => ({ affectedUrls: internalRedirects(crawl).filter((r) => r.hops.length >= 2).map((r) => r.url) }),
  }),
  defineCheck({
    id: "temporary-redirect",
    category: "crawlability",
    severity: "notice",
    title: "Redirecionamentos temporários (302/307)",
    description: "Redirecionamentos temporários não consolidam a autoridade na URL de destino.",
    recommendation: "Se a mudança é permanente, use 301 ou 308.",
    // a home que manda para /en-US/ ou ?hl=pt-br conforme o idioma usa 302 de propósito: não é problema
    run: ({ crawl }) => ({
      affectedUrls: internalRedirects(crawl)
        .filter((r) => r.hops.some((h) => h.status === 302 || h.status === 307))
        .map((r) => r.url),
    }),
  }),
  defineCheck({
    id: "internal-links-to-redirects",
    category: "links",
    severity: "notice",
    title: "Links internos apontando para redirecionamentos",
    description: "O site linka para URLs internas que redirecionam. Cada clique e cada visita do robô paga um salto extra.",
    recommendation: "Atualize os links para apontar direto para a URL final.",
    run: ({ crawl }) => {
      // páginas rastreadas e links conferidos por HEAD/GET que levam a outro endereço do próprio site
      const targets: { url: string; final: string }[] = [];
      for (const [url, s] of crawl.linkStatus) {
        if (!s.redirects || !s.finalUrl || s.offsite || s.localeRedirect) continue;
        if (!isSameSite(url, crawl.origin) || onlySchemeOrHost(url, s.finalUrl)) continue;
        if (!isLinked(crawl, url)) continue;
        const page = crawl.pages.find((p) => p.fetch.url === url);
        if (page && (page.depth === 0 || isLocaleRedirect(page.fetch.redirectChain, page.fetch.finalUrl))) continue;
        targets.push({ url, final: s.finalUrl });
      }
      if (!targets.length) return { affectedUrls: [] };
      const ex = (lang: "pt" | "en") =>
        targets
          .slice(0, 5)
          .map((t) => `${t.url} → ${t.final}${linkSources(crawl, t.url)[0] ? ` (${lang === "pt" ? "link em" : "linked from"} ${linkSources(crawl, t.url)[0]})` : ""}`)
          .join("; ");
      return {
        affectedUrls: targets.flatMap((t) => linkSources(crawl, t.url)),
        description: {
          pt: `O site linka para endereços internos que redirecionam. Cada clique e cada visita do robô paga um salto extra. Exemplos: ${ex("pt")}`,
          en: `The site links to internal URLs that redirect. Every click and every bot visit pays for an extra hop. Examples: ${ex("en")}`,
        },
      };
    },
  }),
];
