import type { PageData } from "../crawler/types";
import { defineCheck, isIndexable, pagesWhere } from "./types";

/**
 * Microdata que temas (WordPress, principalmente) põem em toda página só para marcar o layout:
 * não descreve o conteúdo e não gera nenhum resultado no Google.
 */
const LAYOUT_MICRODATA = /^(WebPage|WPHeader|WPFooter|WPSideBar|WPAdBlock|SiteNavigationElement|webpage)$/;

/** A página tem dados estruturados de verdade: JSON-LD ou microdata que descreve o conteúdo. */
const hasStructuredData = (p: PageData) =>
  p.jsonLd.length > 0 ||
  (p.schema ?? []).some((n) => n.source === "microdata" && !LAYOUT_MICRODATA.test(n.type)) ||
  // relatórios antigos não têm os nós de microdata: aí vale o sinal simples
  (p.hasMicrodata && !(p.schema ?? []).some((n) => n.source === "microdata"));

/** Primeiro erro de sintaxe dos blocos JSON-LD da página, para mostrar onde está o problema. */
function syntaxError(p: PageData): string | null {
  for (const j of p.jsonLd) {
    if (j.valid) continue;
    try {
      JSON.parse(j.raw);
    } catch (e) {
      return (e as Error).message.slice(0, 120);
    }
  }
  return null;
}

export const structuredDataChecks = [
  defineCheck({
    id: "structured-data-invalid",
    category: "structured-data",
    // o bloco com erro é perdido, mas a página continua indexável: é atenção, não crítico
    severity: "warning",
    title: "JSON-LD com erro de sintaxe",
    description: "Blocos <script type=\"application/ld+json\"> com JSON inválido são ignorados inteiros pelo Google.",
    recommendation: "Valide o JSON (vírgulas, aspas) no Rich Results Test do Google.",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => p.jsonLd.some((j) => !j.valid));
      const first = pages.map((p) => ({ url: p.url, err: syntaxError(p) })).find((x) => x.err);
      return {
        affectedUrls: pages.map((p) => p.url),
        description: first
          ? {
              pt: `Blocos <script type="application/ld+json"> com JSON inválido são ignorados inteiros pelo Google. Exemplo: ${first.url} (${first.err}).`,
              en: `<script type="application/ld+json"> blocks with invalid JSON are ignored entirely by Google. Example: ${first.url} (${first.err}).`,
            }
          : undefined,
      };
    },
  }),
  defineCheck({
    id: "structured-data-missing",
    category: "structured-data",
    severity: "notice",
    title: "Páginas sem dados estruturados",
    description: "Sem schema.org (JSON-LD ou microdata que descreva o conteúdo), a página perde chances de rich results (estrelas, breadcrumbs, produto).",
    recommendation: "Adicione JSON-LD do tipo adequado: Organization/WebSite na home, Article, Product, BreadcrumbList...",
    run: (ctx) => {
      const finding = pagesWhere(ctx, (p) => isIndexable(p) && !hasStructuredData(p));
      // Nenhuma página indexável com dados estruturados: é falta do site todo, não detalhe de uma página.
      // Sobe para atenção, senão um site sem schema nenhum ficaria com 95 em "Dados estruturados".
      const indexable = ctx.htmlPages.filter(isIndexable);
      if (indexable.length > 0 && finding.affectedUrls.length === indexable.length) return { ...finding, severity: "warning" };
      return finding;
    },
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
      if (!home || !hasStructuredData(home)) return { affectedUrls: [] }; // já coberto por structured-data-missing
      const types = [...home.jsonLd.flatMap((j) => j.types), ...(home.schema ?? []).map((n) => n.type)];
      const ok = types.some((t) => /^(Organization|LocalBusiness|WebSite|Corporation|Store|Restaurant|NewsMediaOrganization|OnlineStore|OnlineBusiness)$/.test(t));
      return { affectedUrls: ok ? [] : [home.url] };
    },
  }),
];
