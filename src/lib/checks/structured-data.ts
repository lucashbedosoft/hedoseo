import { defineCheck, isIndexable, pagesWhere } from "./types";

export const structuredDataChecks = [
  defineCheck({
    id: "structured-data-invalid",
    category: "structured-data",
    severity: "critical",
    title: "JSON-LD com erro de sintaxe",
    description: "Blocos <script type=\"application/ld+json\"> com JSON inválido são ignorados inteiros pelo Google.",
    recommendation: "Valide o JSON (vírgulas, aspas) no Rich Results Test do Google.",
    run: (ctx) => pagesWhere(ctx, (p) => p.jsonLd.some((j) => !j.valid)),
  }),
  defineCheck({
    id: "structured-data-missing",
    category: "structured-data",
    severity: "notice",
    title: "Páginas sem dados estruturados",
    description: "Sem schema.org, a página perde chances de rich results (estrelas, FAQ, breadcrumbs, produto).",
    recommendation: "Adicione JSON-LD do tipo adequado: Organization/WebSite na home, Article, Product, BreadcrumbList, FAQPage...",
    run: (ctx) => pagesWhere(ctx, (p) => isIndexable(p) && p.jsonLd.length === 0 && !p.hasMicrodata),
  }),
  defineCheck({
    id: "structured-data-no-organization",
    category: "structured-data",
    severity: "notice",
    title: "Home sem Organization/WebSite",
    description: "A página inicial não declara Organization, LocalBusiness ou WebSite, que ajudam o Google a montar o painel da marca.",
    recommendation: "Adicione JSON-LD Organization (nome, logo, redes sociais) e WebSite na home.",
    run: (ctx) => {
      const home = ctx.htmlPages.find((p) => p.depth === 0);
      if (!home || home.jsonLd.length === 0) return { affectedUrls: [] }; // já coberto por structured-data-missing
      const types = home.jsonLd.flatMap((j) => j.types);
      const ok = types.some((t) => /^(Organization|LocalBusiness|WebSite|Corporation|Store|Restaurant)$/.test(t));
      return { affectedUrls: ok ? [] : [home.url] };
    },
  }),
];
