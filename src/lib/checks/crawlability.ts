import { defineCheck } from "./types";

export const crawlabilityChecks = [
  defineCheck({
    id: "robots-missing",
    category: "crawlability",
    severity: "warning",
    title: "robots.txt ausente",
    description: "O site não tem /robots.txt. Não é obrigatório, mas é onde os buscadores procuram regras de rastreamento e o endereço do sitemap.",
    recommendation: "Crie /robots.txt com ao menos \"User-agent: *\", \"Allow: /\" e \"Sitemap: https://seusite/sitemap.xml\".",
    run: ({ crawl }) => ({ affectedUrls: crawl.robots.status === 404 || crawl.robots.status === 410 ? [crawl.robots.url] : [] }),
  }),
  defineCheck({
    id: "robots-error",
    category: "crawlability",
    severity: "critical",
    title: "robots.txt com erro de servidor",
    description: "O /robots.txt responde com erro 5xx ou não responde. O Google pode tratar isso como bloqueio total do site.",
    recommendation: "Garanta que /robots.txt responda 200 (ou 404 se não existir).",
    run: ({ crawl }) => ({ affectedUrls: crawl.robots.status >= 500 || crawl.robots.status === 0 ? [crawl.robots.url] : [] }),
  }),
  defineCheck({
    id: "robots-blocks-all",
    category: "crawlability",
    severity: "critical",
    title: "robots.txt bloqueia o site inteiro",
    description: "Existe uma regra \"Disallow: /\" para todos os robôs. Nenhuma página será rastreada pelos buscadores.",
    recommendation: "Remova \"Disallow: /\" do grupo \"User-agent: *\", a menos que o site deva mesmo ficar fora do Google.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.robots.rules.some((r) => !r.allow && r.path === "/") ? [crawl.robots.url] : [],
    }),
  }),
  defineCheck({
    id: "robots-no-sitemap",
    category: "crawlability",
    severity: "notice",
    title: "robots.txt não declara o sitemap",
    description: "O robots.txt existe mas não tem uma linha \"Sitemap:\".",
    recommendation: "Adicione \"Sitemap: https://seusite/sitemap.xml\" ao robots.txt.",
    run: ({ crawl }) => ({ affectedUrls: crawl.robots.exists && !crawl.robots.sitemaps.length ? [crawl.robots.url] : [] }),
  }),
  defineCheck({
    id: "blocked-by-robots",
    category: "crawlability",
    severity: "notice",
    title: "Páginas linkadas mas bloqueadas pelo robots.txt",
    description: "O site linka para estas URLs, mas o robots.txt proíbe o rastreamento. Confirme que é intencional.",
    recommendation: "Se as páginas devem aparecer no Google, libere-as no robots.txt.",
    run: ({ crawl }) => ({ affectedUrls: crawl.blockedByRobots }),
  }),
  defineCheck({
    id: "sitemap-missing",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap XML não encontrado",
    description: "Nenhum sitemap válido foi encontrado (nem no robots.txt, nem em /sitemap.xml).",
    recommendation: "Gere um sitemap.xml com todas as páginas indexáveis e declare-o no robots.txt e no Google Search Console.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.sitemap.sources.every((s) => s.urlCount === 0) ? crawl.sitemap.sources.map((s) => s.url) : [],
    }),
  }),
  defineCheck({
    id: "sitemap-bad-urls",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap lista URLs com erro ou redirecionamento",
    description: "O sitemap deve conter apenas URLs finais que respondem 200. Estas responderam com erro ou redirecionaram.",
    recommendation: "Remova do sitemap URLs que redirecionam ou falham e liste a URL final.",
    run: ({ crawl }) => {
      const inSitemap = new Set(crawl.sitemap.urls);
      return {
        affectedUrls: crawl.pages
          .filter((p) => inSitemap.has(p.fetch.url) && (p.fetch.status !== 200 || p.fetch.redirectChain.length > 0))
          .map((p) => p.fetch.url),
      };
    },
  }),
];
