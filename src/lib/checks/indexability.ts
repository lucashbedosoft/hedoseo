import { defineCheck, isNoindexPage, pagesWhere } from "./types";

const isNoindex = (v: string | null) => !!v && /noindex|none/i.test(v);

/** Páginas que devem mesmo ficar fora do Google (login, conta, carrinho): noindex nelas é o certo. */
export const PRIVATE_PATH = /\/(entrar|login|logout|sair|signin|sign-in|cadastro|registr|conta|minha-conta|my-account|account|painel|dashboard|admin|wp-admin|wp-login|carrinho|cart|checkout|finalizar|obrigado|thank-you|senha|password)(\/|$|\?|-)/i;

export const indexabilityChecks = [
  defineCheck({
    id: "noindex",
    category: "indexability",
    severity: "warning",
    title: "Páginas marcadas como noindex",
    description: "Estas páginas pedem para não aparecer no Google (meta robots ou cabeçalho X-Robots-Tag).",
    recommendation: "Confirme que é intencional. Se a página deve ranquear, remova o noindex.",
    run: (ctx) => pagesWhere(ctx, (p) => (isNoindex(p.metaRobots) || isNoindex(p.xRobotsTag)) && !PRIVATE_PATH.test(new URL(p.url).pathname)),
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
    run: (ctx) => pagesWhere(ctx, (p) => !!p.canonical && p.canonical !== p.url),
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
        return !!f && (f.status !== 200 || f.redirectChain.length > 0);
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
];
