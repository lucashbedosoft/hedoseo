import { buildReport, runChecks } from "./audit";
import { ALL_CHECKS } from "./checks";
import { parsePage } from "./crawler/parse";
import { parseRobots } from "./crawler/robots";
import type { CrawlResult, PageData } from "./crawler/types";
import type { Lang } from "./lang";
import { applyFixAccess } from "./plan-features";
import type { AuditReport } from "./report-types";

/**
 * Relatório de exemplo das páginas /auditoria e /en/audit. Não é texto escrito à mão: um site fictício pequeno
 * (6 páginas com problemas típicos) passa pelo motor de verdade (os mesmos checks, nota, correções e
 * prompts de uma auditoria real) e pelo corte do plano Grátis. Assim o exemplo não envelhece quando o motor muda.
 * A data é fixa para a página continuar estática (sem diferença entre servidor e navegador).
 */
export const SAMPLE_SCANNED_AT = "2026-12-03T12:00:00.000Z";

const SITE: Record<Lang, string> = { pt: "https://lojaexemplo.com.br", en: "https://examplestore.com" };

const TEXT = {
  pt: {
    htmlLang: "pt-BR",
    shopTitle: "Loja Exemplo | Tênis e acessórios",
    shopDesc: "Tênis de corrida, caminhada e treino com frete grátis acima de R$ 299. Troca em até 30 dias.",
    h1Home: "Tênis e acessórios para quem corre",
    homeP: "Na Loja Exemplo você encontra tênis de corrida, caminhada e treino das melhores marcas, com frete grátis acima de R$ 299, troca em até 30 dias e atendimento por WhatsApp de segunda a sábado.",
    catTitle: "Tênis | Loja Exemplo",
    catH1: (n: string) => `Tênis ${n}`,
    catP: "Veja os modelos disponíveis, compare preços e escolha o tamanho certo. Todos os pares têm nota fiscal e garantia de fábrica de 90 dias contra defeitos.",
    aboutTitle: "Sobre a Loja Exemplo",
    aboutH1: "Quem somos",
    aboutP: "A Loja Exemplo nasceu em 2014 em Campinas e hoje atende todo o Brasil. Trabalhamos com marcas nacionais e importadas, atendimento próximo e entrega rápida para as capitais.",
    alt: "tenis",
    cats: ["masculino", "feminino", "infantil"],
    links: { home: "Início", about: "Quem somos" },
  },
  en: {
    htmlLang: "en",
    shopTitle: "Example Store | Running shoes and accessories",
    shopDesc: "Running, walking and training shoes with free shipping over $60. Free exchanges within 30 days.",
    h1Home: "Shoes and accessories for runners",
    homeP: "At Example Store you will find running, walking and training shoes from the best brands, with free shipping over $60, free exchanges within 30 days and WhatsApp support from Monday to Saturday.",
    catTitle: "Shoes | Example Store",
    catH1: (n: string) => `Shoes: ${n}`,
    catP: "See the models in stock, compare prices and pick the right size. Every pair comes with an invoice and a 90-day manufacturer warranty against defects.",
    aboutTitle: "About Example Store",
    aboutH1: "Who we are",
    aboutP: "Example Store started in 2014 in Austin and now ships across the country. We carry national and imported brands, with friendly support and fast delivery to major cities.",
    alt: "shoe",
    cats: ["men", "women", "kids"],
    links: { home: "Home", about: "About us" },
  },
} as const;

function pageOf(origin: string, path: string, body: string, depth: number, headers: Record<string, string> = {}): PageData {
  const url = `${origin}${path}`;
  return parsePage(
    {
      url,
      finalUrl: url,
      status: 200,
      redirectChain: [],
      headers: { "content-type": "text/html; charset=utf-8", ...headers },
      body,
      bytes: Buffer.byteLength(body),
      ttfbMs: 180,
      totalMs: 320,
    },
    origin,
    depth,
  );
}

function sampleCrawl(lang: Lang): CrawlResult {
  const origin = SITE[lang];
  const x = TEXT[lang];
  const nav = `<nav><a href="/">${x.links.home}</a> <a href="/${lang === "pt" ? "tenis-masculino" : "shoes-men"}">${x.cats[0]}</a> <a href="/${lang === "pt" ? "tenis-feminino" : "shoes-women"}">${x.cats[1]}</a> <a href="/${lang === "pt" ? "tenis-infantil" : "shoes-kids"}">${x.cats[2]}</a> <a href="/${lang === "pt" ? "quem-somos" : "about"}">${x.links.about}</a></nav>`;
  const doc = (title: string, desc: string | null, main: string) =>
    `<!doctype html><html lang="${x.htmlLang}"><head><meta charset="utf-8"><title>${title}</title>${
      desc ? `<meta name="description" content="${desc}">` : ""
    }<meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${nav}<main>${main}</main></body></html>`;

  const pages: PageData[] = [
    pageOf(origin, "/", doc(x.shopTitle, x.shopDesc, `<h1>${x.h1Home}</h1><p>${x.homeP}</p><img src="/img/banner.jpg" width="1200" height="500">`), 0),
  ];
  const slugs = lang === "pt" ? ["tenis-masculino", "tenis-feminino", "tenis-infantil"] : ["shoes-men", "shoes-women", "shoes-kids"];
  slugs.forEach((slug, i) => {
    pages.push(
      pageOf(
        origin,
        `/${slug}`,
        // mesmo título nas três categorias; a última ainda sem descrição
        doc(x.catTitle, i === 2 ? null : x.shopDesc, `<h1>${x.catH1(x.cats[i])}</h1><p>${x.catP}</p><img src="/img/${slug}-1.jpg" alt="" width="600" height="400"><img src="/img/${slug}-2.jpg" width="600" height="400">`),
        1,
      ),
    );
  });
  pages.push(pageOf(origin, lang === "pt" ? "/quem-somos" : "/about", doc(x.aboutTitle, x.shopDesc, `<h1>${x.aboutH1}</h1><p>${x.aboutP}</p>`), 1));
  pages.push(
    pageOf(origin, lang === "pt" ? "/frete" : "/shipping", doc(x.aboutTitle, null, `<h1>${lang === "pt" ? "Frete e entrega" : "Shipping and delivery"}</h1><p>${x.aboutP}</p>`), 2),
  );

  const robotsBody = `User-agent: *\nDisallow: /carrinho/\nSitemap: ${origin}/sitemap.xml\n`;
  return {
    startUrl: `${origin}/`,
    origin,
    pages,
    robots: parseRobots(`${origin}/robots.txt`, 200, robotsBody, "Hedoseo-Bot"),
    sitemap: { sources: [], urls: pages.map((p) => p.url) },
    linkStatus: new Map(),
    inlinks: new Map(),
    blockedByRobots: [],
    probes: { llmsTxt: { url: `${origin}/llms.txt`, finalUrl: `${origin}/llms.txt`, redirects: 0, status: 404 } },
    durationMs: 12_000,
  } as unknown as CrawlResult;
}

/** Relatório de exemplo no corte do plano Grátis, no idioma pedido. */
export async function buildSampleReport(lang: Lang): Promise<AuditReport> {
  const crawl = sampleCrawl(lang);
  const issues = await runChecks(crawl, ALL_CHECKS, lang);
  const report = buildReport(crawl, issues, {}, lang);
  return applyFixAccess({ ...report, scannedAt: SAMPLE_SCANNED_AT }, "free", lang);
}
