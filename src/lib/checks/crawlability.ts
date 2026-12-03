import type { CrawlResult, PageData } from "../crawler/types";
import { realRedirectHops } from "../crawler/url";
import { isBlockStatus } from "./crawl-helpers";
import { defineCheck } from "./types";

/** robots.txt com 4xx que não é 404/410/429: o Google trata como se o arquivo não existisse. */
const robots4xx = (s: number) => s >= 400 && s < 500 && s !== 404 && s !== 410 && s !== 429;

/** Sitemaps que tentamos e o que cada um respondeu, para o texto dizer onde procuramos. */
function triedSitemaps(crawl: CrawlResult): { pt: string; en: string } {
  const tried = crawl.sitemap.sources.map((s) => `${s.url} (${s.notSitemap ? "HTML" : s.status || "-"})`).join(", ");
  const robotsPt = crawl.robots.exists ? "no robots.txt (sem linha Sitemap)" : "no robots.txt (o arquivo não existe)";
  const robotsEn = crawl.robots.exists ? "in robots.txt (no Sitemap line)" : "in robots.txt (the file doesn't exist)";
  return { pt: `${robotsPt}${tried ? `, ${tried}` : ""}`, en: `${robotsEn}${tried ? `, ${tried}` : ""}` };
}

/** Por que uma URL do sitemap não deveria estar lá: status de erro ou redirecionamento. */
interface SitemapProblem {
  url: string;
  status: number;
  /** para onde redireciona, quando é redirecionamento */
  to?: string;
}

function sitemapUrlProblem(p: PageData): SitemapProblem | null {
  if (isBlockStatus(p.fetch.status)) return null; // bloqueio do nosso robô: não dá para afirmar nada
  if (p.fetch.status !== 200) return { url: p.fetch.url, status: p.fetch.status };
  const hops = realRedirectHops(p.fetch.redirectChain, p.fetch.finalUrl);
  return hops.length ? { url: p.fetch.url, status: hops[0].status, to: p.fetch.finalUrl } : null;
}

const fmtProblem = (b: SitemapProblem, noResponse: string) =>
  `${b.url} (${b.to ? `${b.status ? `${b.status} ` : ""}→ ${b.to}` : b.status || noResponse})`;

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
    id: "robots-4xx",
    category: "crawlability",
    severity: "warning",
    title: "robots.txt responde com erro (4xx)",
    description: "O endereço /robots.txt responde com erro em vez do arquivo. O Google trata isso como se não houvesse robots.txt: as regras e o sitemap declarados nele não valem.",
    recommendation: "Faça /robots.txt responder 200 com o arquivo (ou 404, se o site não precisar de um). Confira firewall, proteção contra robôs e o plano da hospedagem.",
    run: ({ crawl }) => {
      const s = crawl.robots.status;
      if (!robots4xx(s)) return { affectedUrls: [] };
      return {
        affectedUrls: [crawl.robots.url],
        description: {
          pt: `O endereço ${crawl.robots.url} responde ${s} em vez do arquivo. O Google trata isso como se não houvesse robots.txt: rastreia tudo, sem regras e sem o sitemap declarado.`,
          en: `${crawl.robots.url} responds ${s} instead of the file. Google treats this as if there were no robots.txt: it crawls everything, with no rules and no declared sitemap.`,
        },
      };
    },
  }),
  defineCheck({
    id: "robots-error",
    category: "crawlability",
    severity: "critical",
    title: "robots.txt com erro de servidor",
    description: "O /robots.txt responde com erro de servidor (5xx ou 429) ou não responde, mesmo na segunda tentativa. Enquanto isso durar, o Google pode parar de rastrear o site.",
    recommendation: "Garanta que /robots.txt responda 200 (ou 404 se não existir).",
    run: ({ crawl }) => {
      const s = crawl.robots.status;
      if (!(s >= 500 || s === 429 || s === 0)) return { affectedUrls: [] };
      const st = s || "sem resposta";
      return {
        affectedUrls: [crawl.robots.url],
        description: {
          pt: `O endereço ${crawl.robots.url} respondeu ${st}, mesmo na segunda tentativa. Enquanto o robots.txt der erro de servidor, o Google pode parar de rastrear o site.`,
          en: `${crawl.robots.url} responded ${s || "no response"}, even on a second try. While robots.txt returns a server error, Google may stop crawling the site.`,
        },
      };
    },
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
    description: "Nenhum sitemap foi encontrado: o robots.txt não declara um e os endereços padrão (/sitemap.xml, /sitemap_index.xml, /wp-sitemap.xml) não existem.",
    recommendation: "Gere um sitemap.xml com todas as páginas indexáveis e declare-o no robots.txt e no Google Search Console.",
    run: ({ crawl }) => {
      // sitemap declarado no robots.txt que falha tem check próprio (sitemap-declared-broken)
      if (crawl.robots.sitemaps.length) return { affectedUrls: [] };
      const found = crawl.sitemap.sources.some((s) => s.status >= 200 && s.status < 300 && !s.error && !s.notSitemap);
      if (found) return { affectedUrls: [] };
      const tried = triedSitemaps(crawl);
      return {
        affectedUrls: [`${crawl.origin}/sitemap.xml`],
        description: {
          pt: `Nenhum sitemap foi encontrado. Procuramos ${tried.pt}.`,
          en: `No sitemap was found. We looked ${tried.en}.`,
        },
      };
    },
  }),
  defineCheck({
    id: "sitemap-declared-broken",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap declarado no robots.txt está quebrado",
    description: "O robots.txt aponta para um sitemap que responde com erro. Os buscadores que seguem o robots.txt não conseguem ler a lista de páginas.",
    recommendation: "Corrija a linha \"Sitemap:\" do robots.txt com o endereço certo do sitemap (com https://) ou faça esse endereço voltar a responder.",
    run: ({ crawl }) => {
      const broken = crawl.sitemap.sources.filter((s) => s.origin === "robots" && (s.status < 200 || s.status >= 300));
      if (!broken.length) return { affectedUrls: [] };
      const list = broken.map((s) => `${s.url} (${s.status || "-"})`).join(", ");
      const https = crawl.origin.startsWith("https:") && broken.some((s) => s.url.startsWith("http:"));
      const ok = crawl.sitemap.sources.find((s) => s.origin === "guess" && s.status >= 200 && s.status < 300 && !s.error && !s.notSitemap);
      return {
        affectedUrls: broken.map((s) => s.url),
        description: {
          pt: `O robots.txt declara ${list}, que responde com erro.${https ? " O endereço declarado usa http://, mas o site é https." : ""}${ok ? ` Achamos um sitemap válido em ${ok.url}: troque a linha Sitemap do robots.txt por ele.` : ""}`,
          en: `robots.txt declares ${list}, which responds with an error.${https ? " The declared address uses http://, but the site is https." : ""}${ok ? ` We found a valid sitemap at ${ok.url}: point the robots.txt Sitemap line to it.` : ""}`,
        },
      };
    },
  }),
  defineCheck({
    id: "sitemap-child-error",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap filho com erro",
    description: "O índice de sitemaps lista arquivos que respondem com erro. As páginas desses arquivos não chegam ao Google pelo sitemap.",
    recommendation: "Veja por que esses sitemaps dão erro (geralmente o plugin ou a rota que gera o sitemap) e faça-os responder 200, ou tire-os do índice.",
    run: ({ crawl }) => {
      const bad = crawl.sitemap.sources.filter((s) => s.origin === "child" && s.status >= 400);
      if (!bad.length) return { affectedUrls: [] };
      const list = bad
        .slice(0, 5)
        .map((s) => `${s.url} (${s.status})`)
        .join(", ");
      const parent = bad[0].parent ?? "";
      return {
        affectedUrls: bad.map((s) => s.url),
        description: {
          pt: `O índice de sitemaps ${parent} lista arquivos que respondem com erro: ${list}. As páginas desses arquivos não chegam ao Google pelo sitemap.`,
          en: `The sitemap index ${parent} lists files that respond with an error: ${list}. The pages in those files don't reach Google through the sitemap.`,
        },
      };
    },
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
      const bad: SitemapProblem[] = [];
      for (const p of crawl.pages) {
        if (!inSitemap.has(p.fetch.url)) continue;
        const problem = sitemapUrlProblem(p);
        if (problem) bad.push(problem);
      }
      // URLs do sitemap que não viraram página: redirecionam para outro domínio ou para página já vista
      for (const [url, s] of crawl.linkStatus) {
        if (s.crawled || !inSitemap.has(url) || !s.redirects || s.localeRedirect || !s.finalUrl) continue;
        bad.push({ url, status: 0, to: s.finalUrl });
      }
      if (!bad.length) return { affectedUrls: [] };
      const list = (noResponse: string) =>
        bad
          .slice(0, 5)
          .map((b) => fmtProblem(b, noResponse))
          .join("; ");
      return {
        affectedUrls: bad.map((b) => b.url),
        description: {
          pt: `O sitemap deve conter apenas URLs finais que respondem 200. Estas responderam com erro ou redirecionaram: ${list("sem resposta")}`,
          en: `The sitemap should only contain final URLs that respond with 200. These responded with an error or redirected: ${list("no response")}`,
        },
      };
    },
  }),
];
