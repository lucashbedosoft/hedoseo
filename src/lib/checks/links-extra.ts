/** Ampliação v2: qualidade dos links (texto, quantidade, destinos inseguros ou de teste). */
import { isSameSite } from "../crawler/url";
import { pagesWhere, v2 } from "./types";

const DEV_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|[\w-]+\.local|.*\.(test|localhost|invalid)|(dev|staging|homolog|hml|teste?)\.[\w.-]+)$/i;

export const linksExtraChecks = [
  v2({
    id: "generic-anchor-text",
    category: "links",
    severity: "notice",
    title: "Links com texto genérico (\"clique aqui\", \"saiba mais\")",
    description: "O texto do link diz ao Google do que trata a página de destino. \"Clique aqui\" não diz nada.",
    recommendation: "Use textos que descrevam o destino, ex: \"veja os preços da limpeza de sofá\".",
    run: (ctx) => pagesWhere(ctx, (p) => (p.genericAnchors ?? []).length > 0),
  }),
  v2({
    id: "too-many-links",
    category: "links",
    severity: "notice",
    title: "Links demais na página (> 250)",
    description: "Com centenas de links, cada um passa pouca força e o visitante se perde.",
    recommendation: "Enxugue menus e rodapés gigantes; mantenha os links realmente úteis.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.outlinks ?? p.links.length) > 250),
  }),
  v2({
    id: "https-links-to-http",
    category: "links",
    severity: "warning",
    title: "Links internos para a versão http://",
    description: "Páginas seguras (https) linkam para endereços http do próprio site. Cada clique passa por um redirecionamento e o navegador pode avisar \"não seguro\".",
    recommendation: "Troque os links para https://.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.httpInternalLinks ?? []).length > 0),
  }),
  v2({
    id: "links-to-dev-site",
    category: "links",
    severity: "warning",
    title: "Links para ambiente de teste ou localhost",
    description: "O site publicado tem links para endereços de desenvolvimento (localhost, staging, homolog). Para o visitante, são links quebrados.",
    recommendation: "Troque esses links pelos endereços do site no ar.",
    run: (ctx) =>
      pagesWhere(ctx, (p) =>
        p.links.some((l) => {
          try {
            const h = new URL(l.url).hostname;
            return DEV_HOST.test(h) && !isSameSite(l.url, ctx.crawl.origin);
          } catch {
            return false;
          }
        }),
      ),
  }),
  v2({
    id: "external-links-all-nofollow",
    category: "links",
    severity: "notice",
    title: "Todos os links externos com nofollow",
    description: "Marcar todo link para fora como nofollow passa a impressão de que o site não confia em nenhuma fonte. Para links editoriais, isso não é necessário.",
    recommendation: "Use nofollow (ou sponsored/ugc) só em links pagos, de comentários ou que você não recomenda.",
    run: (ctx) =>
      pagesWhere(ctx, (p) => {
        const ext = p.links.filter((l) => !l.internal);
        return ext.length >= 3 && ext.every((l) => l.nofollow);
      }),
  }),
  v2({
    id: "page-no-outgoing-links-to-sources",
    category: "links",
    severity: "notice",
    title: "Artigos longos sem nenhuma fonte externa",
    description: "Textos longos que não citam nenhuma fonte passam menos credibilidade para leitores, Google e IAs.",
    recommendation: "Cite e linke fontes confiáveis (estudos, órgãos oficiais, fabricantes) quando trouxer dados.",
    run: (ctx) => pagesWhere(ctx, (p) => p.wordCount > 1200 && !p.links.some((l) => !l.internal)),
  }),
];
