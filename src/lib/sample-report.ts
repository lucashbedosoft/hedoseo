import type { Lang } from "./lang";
import type { AuditReport, Issue } from "./report-types";

export function sampleReport(lang: Lang): AuditReport {
  const pt = lang === "pt";
  const url = "https://loja.example/";
  const productUrl = `${url}products/bag`;
  const title = pt ? "Descrição da página ausente" : "Missing meta description";
  const howTo = pt
    ? "Adicione a meta description ao <head> da página do produto."
    : "Add the meta description to the product page’s <head>.";
  const issues: Issue[] = [
    {
      id: "broken-internal-links",
      category: "links",
      severity: "critical",
      impact: "high",
      title: pt ? "Link interno quebrado" : "Broken internal link",
      description: pt
        ? "A página inicial leva a um catálogo removido, que responde com erro 404."
        : "The home page links to a removed catalog that returns a 404.",
      affectedUrls: [url],
      recommendation: pt ? "Troque o link pelo endereço atual do catálogo." : "Update the link to the current catalog URL.",
      evidence: { url: `${url}old-catalog`, status: 404 },
    },
    {
      id: "missing-meta-description",
      category: "onpage",
      severity: "warning",
      impact: "medium",
      title,
      description: pt
        ? "A página do produto não informa uma descrição para os resultados de busca."
        : "The product page does not provide a description for search results.",
      affectedUrls: [productUrl],
      recommendation: howTo,
      fix: {
        howTo,
        items: [{
          url: productUrl,
          kind: "html",
          label: title,
          code: pt
            ? '<meta name="description" content="Conheça a bolsa de lona da Loja Exemplo e confira medidas e opções de entrega.">'
            : '<meta name="description" content="Discover the Example Store canvas bag and see its dimensions and delivery options.">',
        }],
        moreItems: 0,
        prompts: [],
      },
    },
    {
      id: "images-missing-alt",
      category: "images",
      severity: "notice",
      impact: "low",
      title: pt ? "Imagem sem texto alternativo" : "Image missing alternative text",
      description: pt ? "A foto do produto não tem descrição." : "The product photo has no description.",
      affectedUrls: [productUrl],
      recommendation: pt ? "Descreva a foto no atributo alt." : "Describe the photo in its alt attribute.",
    },
  ];

  return {
    url,
    lang,
    scannedAt: "2026-12-01T12:00:00Z",
    pagesCrawled: 12,
    coverage: { crawled: 12, sitemapUrls: 12, limit: 25, stopReason: "complete" },
    score: 76,
    categories: [
      { category: "links", score: 52 },
      { category: "onpage", score: 74 },
      { category: "images", score: 82 },
      { category: "indexability", score: 96 },
    ],
    issues,
  };
}
