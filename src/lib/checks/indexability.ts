import { isAbVariant, isRoundTripRedirect, PRIVATE_PATH } from "../crawler/url";
import { defineCheck, isIndexable, isNoindexPage, pagesWhere } from "./types";

const isNoindex = (v: string | null) => !!v && /noindex|none/i.test(v);

/**
 * Página de agradecimento depois de um formulário ou compra (/obrigado/, /obrigada-pelo-contato/,
 * /thank-you, /sucesso). Mais larga que PRIVATE_PATH (pega /sucesso e /obrigada-pelo-contato).
 */
const THANK_YOU_PATH = /\/(obrigad[oa](-[\w-]+)?|agradecimento(-[\w-]+)?|thank-?you(-[\w-]+)?|thanks|sucesso|success)(\/|$|\.html?$)/i;

/** Mesma página (protocolo, host e caminho), só com parâmetros diferentes ou sem eles na canonical. */
function sameWithoutQuery(url: string, canonical: string): boolean {
  try {
    const a = new URL(url);
    const b = new URL(canonical);
    return !!a.search && !b.search && a.origin === b.origin && a.pathname === b.pathname;
  } catch {
    return false;
  }
}

/** Página de erro servida com 200 ("Page not found", /404): noindex nela é o certo. */
const ERROR_PAGE = (p: { url: string; title: string | null }) =>
  /\/404\/?$/.test(new URL(p.url).pathname) || /\b404\b|not found|n[ãa]o encontrad|p[áa]gina inexistente/i.test(p.title ?? "");

export const indexabilityChecks = [
  defineCheck({
    id: "noindex",
    category: "indexability",
    severity: "warning",
    title: "Páginas marcadas como noindex",
    description: "Estas páginas pedem para não aparecer no Google (meta robots ou cabeçalho X-Robots-Tag).",
    recommendation: "Confirme que é intencional. Se a página deve ranquear, remova o noindex.",
    run: (ctx) => {
      // variantes de teste A/B (sorteadas por redirecionamento de ida e volta) costumam ter noindex de propósito
      const abVariants = new Set<string>();
      for (const q of ctx.crawl.pages) if (isRoundTripRedirect(q.fetch)) for (const u of [...q.fetch.redirectChain.map((h) => h.url), q.fetch.finalUrl]) abVariants.add(u);
      const fetchOf = (u: string) => ctx.crawl.pages.find((q) => q.fetch.url === u)?.fetch;
      return pagesWhere(
        ctx,
        (p) =>
          (isNoindex(p.metaRobots) || isNoindex(p.xRobotsTag)) && !PRIVATE_PATH.test(new URL(p.url).pathname) && !ERROR_PAGE(p) && !abVariants.has(p.url) && !isRoundTripRedirect(p.fetch) && !(p.canonical && isAbVariant(p.url, fetchOf(p.canonical))),
      );
    },
  }),
  defineCheck({
    id: "noindex-in-sitemap",
    category: "indexability",
    severity: "warning",
    title: "Páginas noindex listadas no sitemap",
    description: "O sitemap pede para indexar páginas que se marcam como noindex: sinal contraditório.",
    recommendation: "Remova do sitemap ou tire o noindex.",
    run: (ctx) => {
      const s = new Set(ctx.crawl.sitemap.urls);
      return pagesWhere(ctx, (p) => s.has(p.fetch.url) && (isNoindex(p.metaRobots) || isNoindex(p.xRobotsTag)));
    },
  }),
  defineCheck({
    id: "canonical-missing",
    category: "indexability",
    severity: "notice",
    title: "Sem tag canonical",
    description: "Sem <link rel=\"canonical\">, o Google escolhe sozinho qual versão da URL indexar (com/sem barra, parâmetros, etc).",
    recommendation: "Adicione uma canonical autorreferente em cada página indexável.",
    run: (ctx) => pagesWhere(ctx, (p) => p.canonicalCount === 0 && !isNoindexPage(p)),
  }),
  defineCheck({
    id: "canonical-multiple",
    category: "indexability",
    severity: "warning",
    title: "Múltiplas tags canonical",
    description: "A página declara mais de uma canonical. O Google ignora todas quando há conflito.",
    recommendation: "Mantenha exatamente uma tag canonical por página.",
    run: (ctx) => pagesWhere(ctx, (p) => p.canonicalCount > 1),
  }),
  defineCheck({
    id: "canonical-points-elsewhere",
    category: "indexability",
    severity: "notice",
    title: "Canonical aponta para outra URL",
    description: "Estas páginas dizem que a versão oficial é outra URL, então não serão indexadas elas mesmas.",
    recommendation: "Confirme que a canonical está certa. Erros comuns: canonical fixa para a home ou para http://.",
    run: (ctx) => {
      const byUrl = new Map(ctx.crawl.pages.flatMap((p) => [[p.url, p], [p.fetch.url, p]] as const));
      return pagesWhere(ctx, (p) => {
        if (!p.canonical || p.canonical === p.url) return false;
        // ?ciclo=anual, ?utm_source=... com canonical para a mesma página sem parâmetros: é o uso certo
        if (sameWithoutQuery(p.url, p.canonical)) {
          const target = byUrl.get(p.canonical);
          return !!target && !isIndexable(target);
        }
        return true;
      });
    },
  }),
  defineCheck({
    id: "canonical-broken",
    category: "indexability",
    severity: "critical",
    title: "Canonical aponta para página com erro",
    description: "A URL canonical declarada responde com erro ou redirecionamento.",
    recommendation: "A canonical deve apontar para uma URL que responde 200 diretamente.",
    run: (ctx) => {
      const statusOf = (u: string) =>
        ctx.crawl.pages.find((p) => p.fetch.url === u)?.fetch ?? null;
      return pagesWhere(ctx, (p) => {
        if (!p.canonical || p.canonical === p.url) return false;
        const f = statusOf(p.canonical);
        // canonical da variante de teste A/B para a original, que sorteia a variante: é o que o Google pede
        return !!f && !isRoundTripRedirect(f) && !isAbVariant(p.url, f) && (f.status !== 200 || f.redirectChain.length > 0);
      });
    },
  }),
  defineCheck({
    id: "canonical-cross-domain",
    category: "indexability",
    severity: "warning",
    title: "Canonical para outro domínio",
    description: "A canonical aponta para um domínio diferente: esta página passa a não ser indexada no seu site.",
    recommendation: "Só use canonical cross-domain para conteúdo sindicado de propósito.",
    run: (ctx) =>
      pagesWhere(ctx, (p) => {
        if (!p.canonical) return false;
        return new URL(p.canonical).hostname.replace(/^www\./, "") !== new URL(p.url).hostname.replace(/^www\./, "");
      }),
  }),
  defineCheck({
    id: "thank-you-indexable",
    category: "indexability",
    severity: "notice",
    since: 3,
    title: "Página de agradecimento aberta para o Google",
    description:
      "A página que aparece depois de um formulário ou compra (\"obrigado\") pode ser indexada. Ela não tem nada para quem pesquisa e, se a conversão é medida pela visita a ela, quem chega pelo Google vira conversão falsa nas métricas.",
    recommendation: "Coloque <meta name=\"robots\" content=\"noindex\"> nessa página e tire-a do sitemap.",
    run: (ctx) => {
      const inSitemap = new Set(ctx.crawl.sitemap.urls);
      const pages = ctx.htmlPages.filter((p) => THANK_YOU_PATH.test(new URL(p.url).pathname) && isIndexable(p));
      const listed = pages.filter((p) => inSitemap.has(p.url) || inSitemap.has(p.fetch.url));
      return {
        affectedUrls: pages.map((p) => p.url),
        description: listed.length
          ? {
              pt: `A página que aparece depois de um formulário ou compra ("obrigado") pode ser indexada e ainda está no sitemap (${listed.length === 1 ? "1 página" : `${listed.length} páginas`}). Ela não tem nada para quem pesquisa e, se a conversão é medida pela visita a ela, quem chega pelo Google vira conversão falsa nas métricas.`,
              en: `The page shown after a form or purchase ("thank you") can be indexed and is even listed in the sitemap (${listed.length === 1 ? "1 page" : `${listed.length} pages`}). It offers nothing to searchers and, if conversions are measured by visits to it, people arriving from Google show up as fake conversions.`,
            }
          : undefined,
      };
    },
  }),
];
