/**
 * Ampliação v2: rastreamento, robots.txt, sitemap, endereços (URLs) e arquitetura de links.
 */
import { hasOwnGroup, isAllowedByRobots, rulesFor } from "../crawler/robots";
import { isSameSite } from "../crawler/url";
import { clickDepths, inlinkCounts, isIndexable, pagesWhere, v2, type CheckContext } from "./types";

const KNOWN_ROBOTS_KEYS = /^(user-agent|allow|disallow|sitemap|crawl-delay|host|clean-param|noindex|request-rate|visit-time)$/i;

/** Páginas rastreadas cuja URL (a pedida e a final) satisfaz o predicado. */
function urlsWhere(ctx: CheckContext, pred: (u: URL) => boolean) {
  return pagesWhere(ctx, (p) => {
    try {
      return pred(new URL(p.url));
    } catch {
      return false;
    }
  });
}

function sitemapPages(ctx: CheckContext) {
  const inSitemap = new Set(ctx.crawl.sitemap.urls);
  return ctx.htmlPages.filter((p) => inSitemap.has(p.url) || inSitemap.has(p.fetch.url));
}

export const siteStructureChecks = [
  // ---------- respostas e redirecionamentos ----------
  v2({
    id: "redirect-loop",
    category: "crawlability",
    severity: "critical",
    title: "Redirecionamento em loop",
    description: "Estes endereços redirecionam em círculo (A manda para B, que manda de volta para A) ou passam de 10 saltos. Ninguém consegue abrir a página.",
    recommendation: "Revise as regras de redirecionamento e faça cada endereço antigo ir direto para uma página que responde 200.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.pages
        .filter((p) => {
          if (/loop|demais/i.test(p.fetch.error ?? "")) return true;
          const seen = p.fetch.redirectChain.map((h) => h.url);
          return new Set(seen).size !== seen.length;
        })
        .map((p) => p.fetch.url),
    }),
  }),
  v2({
    id: "meta-refresh-redirect",
    category: "crawlability",
    severity: "warning",
    title: "Redirecionamento por meta refresh",
    description: "A página usa <meta http-equiv=\"refresh\"> para mandar o visitante a outro endereço. O Google trata isso pior que um 301 e o visitante vê a página piscar.",
    recommendation: "Troque o meta refresh por um redirecionamento 301 no servidor.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.metaRefresh && /url\s*=/i.test(p.metaRefresh)),
  }),
  v2({
    id: "redirect-to-error",
    category: "crawlability",
    severity: "critical",
    title: "Redirecionamento que termina em erro",
    description: "O endereço redireciona, mas a página final responde com erro. O visitante e o Google caem num beco sem saída.",
    recommendation: "Aponte o redirecionamento para uma página que existe e responde 200.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.pages.filter((p) => p.fetch.redirectChain.length > 0 && p.fetch.status >= 400).map((p) => p.fetch.url),
    }),
  }),
  v2({
    id: "soft-404",
    category: "crawlability",
    severity: "warning",
    title: "Página inexistente responde como se existisse (404 falso)",
    description: "Abrimos um endereço inventado do site e ele respondeu 200 em vez de 404. O Google pode indexar páginas vazias e desperdiça tempo rastreando lixo.",
    recommendation: "Configure o site para responder com status 404 quando a página não existe (a página de erro pode continuar bonita).",
    run: ({ crawl }) => {
      const nf = crawl.probes?.notFound;
      return { affectedUrls: nf && nf.status === 200 ? [nf.url] : [] };
    },
  }),
  v2({
    id: "www-duplicate",
    category: "indexability",
    severity: "warning",
    title: "Site abre com e sem www sem redirecionar",
    description: "O site responde nos dois endereços (com e sem www) sem mandar um para o outro. Para o Google são dois sites com o mesmo conteúdo.",
    recommendation: "Escolha um endereço principal e redirecione o outro com 301 para ele.",
    run: ({ crawl }) => {
      const alt = crawl.probes?.altHost;
      if (!alt || alt.status !== 200) return { affectedUrls: [] };
      const main = new URL(crawl.origin).hostname;
      return { affectedUrls: new URL(alt.finalUrl).hostname !== main ? [alt.url] : [] };
    },
  }),
  v2({
    id: "trailing-slash-duplicate",
    category: "indexability",
    severity: "notice",
    title: "Mesma página com e sem barra no final",
    description: "A mesma página abre em dois endereços (com e sem \"/\" no fim), sem redirecionar. Isso divide a relevância entre duas cópias.",
    recommendation: "Escolha um formato e redirecione o outro com 301 (ou use canonical apontando para o formato escolhido).",
    run: (ctx) => {
      const byKey = new Map<string, string[]>();
      for (const p of ctx.htmlPages) {
        const u = new URL(p.url);
        if (u.pathname === "/") continue;
        const key = `${u.host}${u.pathname.replace(/\/$/, "")}${u.search}`;
        byKey.set(key, [...(byKey.get(key) ?? []), p.url]);
      }
      return { affectedUrls: [...byKey.values()].filter((g) => new Set(g).size > 1).flat() };
    },
  }),

  // ---------- robots.txt ----------
  v2({
    id: "robots-blocks-googlebot",
    category: "crawlability",
    severity: "critical",
    title: "robots.txt bloqueia o Google",
    description: "Existe um grupo \"User-agent: Googlebot\" com \"Disallow: /\". O site fica fora do Google mesmo liberando os outros robôs.",
    recommendation: "Remova o \"Disallow: /\" do grupo do Googlebot.",
    run: ({ crawl }) => ({
      affectedUrls:
        hasOwnGroup(crawl.robots, "googlebot") && !isAllowedByRobots(crawl.robots, `${crawl.origin}/`, rulesFor(crawl.robots, "googlebot"))
          ? [crawl.robots.url]
          : [],
    }),
  }),
  v2({
    id: "robots-blocks-bing",
    category: "crawlability",
    severity: "warning",
    title: "robots.txt bloqueia o Bing (e o Copilot)",
    description: "O robots.txt proíbe o Bingbot. Além do Bing, isso tira o site do Copilot, do DuckDuckGo e de respostas de IA que usam o índice do Bing.",
    recommendation: "Remova o \"Disallow: /\" do grupo do Bingbot.",
    run: ({ crawl }) => ({
      affectedUrls:
        hasOwnGroup(crawl.robots, "bingbot") && !isAllowedByRobots(crawl.robots, `${crawl.origin}/`, rulesFor(crawl.robots, "bingbot"))
          ? [crawl.robots.url]
          : [],
    }),
  }),
  v2({
    id: "robots-blocks-resources",
    category: "crawlability",
    severity: "warning",
    title: "robots.txt bloqueia arquivos CSS ou JavaScript",
    description: "O Google precisa baixar o CSS e o JavaScript para ver a página como o visitante. Bloqueados, ele pode achar que o site não funciona no celular.",
    recommendation: "Libere no robots.txt as pastas de CSS e JS (ex: remova \"Disallow: /wp-includes/\" ou \"Disallow: /assets/\").",
    run: (ctx) =>
      pagesWhere(ctx, (p) =>
        [...(p.scripts ?? []).map((s) => s.src), ...(p.stylesheets ?? []).map((s) => s.href)].some(
          (u) => isSameSite(u, ctx.crawl.origin) && !isAllowedByRobots(ctx.crawl.robots, u),
        ),
      ),
  }),
  v2({
    id: "robots-too-large",
    category: "crawlability",
    severity: "notice",
    title: "robots.txt grande demais",
    description: "O Google lê só os primeiros 500 KB do robots.txt; o resto é ignorado.",
    recommendation: "Simplifique as regras (use * e pastas em vez de listar arquivo por arquivo).",
    run: ({ crawl }) => ({ affectedUrls: crawl.robots.body.length > 500 * 1024 ? [crawl.robots.url] : [] }),
  }),
  v2({
    id: "robots-invalid-lines",
    category: "crawlability",
    severity: "notice",
    title: "robots.txt com linhas que os buscadores não entendem",
    description: "Algumas linhas do robots.txt não seguem o formato \"Campo: valor\" ou usam campos desconhecidos. Elas são ignoradas e a regra que você queria pode não valer.",
    recommendation: "Corrija ou remova as linhas listadas. Os campos válidos são User-agent, Allow, Disallow e Sitemap.",
    run: ({ crawl }) => {
      if (!crawl.robots.exists) return { affectedUrls: [] };
      const bad = crawl.robots.body
        .split(/\r?\n/)
        .map((l) => l.replace(/#.*$/, "").trim())
        .filter((l) => l && (!/^[a-z-]+\s*:/i.test(l) || !KNOWN_ROBOTS_KEYS.test(l.split(":")[0].trim())));
      return {
        affectedUrls: bad.length ? [crawl.robots.url] : [],
        description: bad.length
          ? {
              pt: `Linhas não reconhecidas no robots.txt: ${bad.slice(0, 5).map((l) => `"${l}"`).join(", ")}.`,
              en: `Unrecognized lines in robots.txt: ${bad.slice(0, 5).map((l) => `"${l}"`).join(", ")}.`,
            }
          : undefined,
      };
    },
  }),

  // ---------- sitemap ----------
  v2({
    id: "sitemap-invalid",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap com formato inválido",
    description: "O arquivo do sitemap existe, mas não está no formato XML que o Google espera.",
    recommendation: "Gere o sitemap de novo com um plugin ou gerador confiável e valide no Google Search Console.",
    run: ({ crawl }) => ({ affectedUrls: crawl.sitemap.sources.filter((s) => s.status === 200 && s.error).map((s) => s.url) }),
  }),
  v2({
    id: "sitemap-too-large",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap com mais de 50 mil endereços",
    description: "Cada arquivo de sitemap aceita no máximo 50.000 URLs. Acima disso o Google ignora o arquivo.",
    recommendation: "Divida em vários sitemaps e liste todos num índice (sitemap index).",
    run: ({ crawl }) => ({ affectedUrls: crawl.sitemap.sources.filter((s) => s.urlCount > 50_000).map((s) => s.url) }),
  }),
  v2({
    id: "sitemap-other-host",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap lista endereços de outro domínio",
    description: "O sitemap tem URLs de outro domínio ou subdomínio. O Google ignora essas URLs.",
    recommendation: "Deixe no sitemap só endereços deste site, no formato final (https, com ou sem www, igual ao site).",
    run: ({ crawl }) => ({ affectedUrls: crawl.sitemap.urls.filter((u) => !isSameSite(u, crawl.origin)).slice(0, 200) }),
  }),
  v2({
    id: "sitemap-http-urls",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap lista endereços http:// num site https",
    description: "O site é seguro (https), mas o sitemap manda o Google para a versão antiga (http).",
    recommendation: "Troque http:// por https:// em todas as URLs do sitemap.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.origin.startsWith("https:") ? crawl.sitemap.urls.filter((u) => u.startsWith("http:")).slice(0, 200) : [],
    }),
  }),
  v2({
    id: "sitemap-missing-pages",
    category: "crawlability",
    severity: "notice",
    title: "Páginas indexáveis fora do sitemap",
    description: "Encontramos estas páginas navegando pelo site, mas elas não estão no sitemap. O Google pode demorar mais para achá-las.",
    recommendation: "Inclua no sitemap todas as páginas que devem aparecer no Google.",
    run: (ctx) => {
      if (!ctx.crawl.sitemap.urls.length || ctx.crawl.sitemap.truncated) return { affectedUrls: [] };
      const inSitemap = new Set(ctx.crawl.sitemap.urls);
      return pagesWhere(ctx, (p) => isIndexable(p) && !inSitemap.has(p.url) && !inSitemap.has(p.fetch.url));
    },
  }),
  v2({
    id: "sitemap-repeated-urls",
    category: "crawlability",
    severity: "notice",
    title: "URLs repetidas nos sitemaps",
    description: "O mesmo endereço aparece mais de uma vez nos sitemaps. Não quebra nada, mas indica um sitemap desorganizado.",
    recommendation: "Deixe cada URL em um único sitemap.",
    run: ({ crawl }) => ({ affectedUrls: [...new Set(crawl.sitemap.repeated ?? [])].slice(0, 200) }),
  }),
  v2({
    id: "sitemap-bad-lastmod",
    category: "crawlability",
    severity: "notice",
    title: "Sitemap com data de atualização inválida ou no futuro",
    description: "O <lastmod> diz quando a página mudou. Datas inválidas ou futuras fazem o Google desconfiar de todas as datas do sitemap.",
    recommendation: "Use datas no formato AAAA-MM-DD e só atualize o lastmod quando a página mudar de verdade.",
    run: ({ crawl }) => {
      const tomorrow = Date.now() + 86_400_000;
      return {
        affectedUrls: Object.entries(crawl.sitemap.lastmod ?? {})
          .filter(([, v]) => {
            const t = Date.parse(v);
            return Number.isNaN(t) || t > tomorrow;
          })
          .map(([u]) => u)
          .slice(0, 200),
      };
    },
  }),
  v2({
    id: "sitemap-non-canonical",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap lista páginas que apontam canonical para outra",
    description: "O sitemap pede para indexar páginas que se declaram cópia de outra (canonical). Sinal contraditório para o Google.",
    recommendation: "No sitemap, liste só a versão canonical de cada página.",
    run: (ctx) => ({ affectedUrls: sitemapPages(ctx).filter((p) => !!p.canonical && p.canonical !== p.url).map((p) => p.url) }),
  }),
  v2({
    id: "sitemap-blocked-by-robots",
    category: "crawlability",
    severity: "warning",
    title: "Sitemap lista páginas bloqueadas no robots.txt",
    description: "O sitemap manda o Google indexar páginas que o robots.txt proíbe de rastrear.",
    recommendation: "Tire essas URLs do sitemap ou libere-as no robots.txt.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.sitemap.urls.filter((u) => isSameSite(u, crawl.origin) && !isAllowedByRobots(crawl.robots, u)).slice(0, 200),
    }),
  }),

  // ---------- arquitetura ----------
  v2({
    id: "orphan-pages",
    category: "links",
    severity: "warning",
    title: "Páginas órfãs (nenhum link interno aponta para elas)",
    description: "Estas páginas estão no sitemap, mas nenhuma outra página do site linka para elas. O Google dá pouca importância a páginas sem links internos.",
    recommendation: "Linke cada página órfã a partir do menu, de categorias ou de páginas relacionadas.",
    run: (ctx) => {
      const counts = inlinkCounts(ctx);
      const home = ctx.htmlPages.find((p) => p.depth === 0)?.url;
      return { affectedUrls: sitemapPages(ctx).filter((p) => p.url !== home && !counts.get(p.url)).map((p) => p.url) };
    },
  }),
  v2({
    id: "deep-pages",
    category: "links",
    severity: "notice",
    title: "Páginas a mais de 3 cliques da página inicial",
    description: "Quanto mais cliques da home, menos o Google visita e valoriza a página.",
    recommendation: "Traga as páginas importantes para até 3 cliques: links no menu, em categorias ou na home.",
    run: (ctx) => {
      const d = clickDepths(ctx);
      return pagesWhere(ctx, (p) => (d.get(p.url) ?? 0) > 3);
    },
  }),
  v2({
    id: "single-inlink",
    category: "links",
    severity: "notice",
    title: "Páginas com só um link interno apontando para elas",
    description: "Só uma página do site linka para estas. Mais links internos ajudam o Google a entender que elas são importantes.",
    recommendation: "Adicione links para estas páginas em conteúdos relacionados.",
    run: (ctx) => {
      const counts = inlinkCounts(ctx);
      return pagesWhere(ctx, (p) => p.depth > 0 && counts.get(p.url) === 1 && isIndexable(p));
    },
  }),

  // ---------- endereços (URLs) ----------
  v2({
    id: "url-too-long",
    category: "crawlability",
    severity: "notice",
    title: "Endereços (URLs) longos demais",
    description: "URLs com mais de 115 caracteres são difíceis de ler, compartilhar e aparecem cortadas no Google.",
    recommendation: "Use endereços curtos e descritivos, com 3 a 5 palavras.",
    run: (ctx) => pagesWhere(ctx, (p) => p.url.length > 115),
  }),
  v2({
    id: "url-uppercase",
    category: "crawlability",
    severity: "notice",
    title: "URLs com letras maiúsculas",
    description: "Para o servidor, /Pagina e /pagina podem ser endereços diferentes, o que gera cópias e links quebrados.",
    recommendation: "Use só letras minúsculas nas URLs e redirecione as versões com maiúsculas.",
    run: (ctx) => urlsWhere(ctx, (u) => /[A-Z]/.test(u.pathname)),
  }),
  v2({
    id: "url-underscores",
    category: "crawlability",
    severity: "notice",
    title: "URLs com sublinhado (_)",
    description: "O Google entende hífen como separador de palavras, mas sublinhado não.",
    recommendation: "Troque _ por - nos endereços novos (e redirecione os antigos com 301).",
    run: (ctx) => urlsWhere(ctx, (u) => u.pathname.includes("_")),
  }),
  v2({
    id: "url-many-params",
    category: "crawlability",
    severity: "notice",
    title: "URLs com muitos parâmetros",
    description: "Endereços com vários ?parametro=valor geram combinações quase infinitas e desperdiçam o rastreamento.",
    recommendation: "Use URLs limpas para as páginas importantes e canonical nas variações com filtros.",
    run: (ctx) => urlsWhere(ctx, (u) => [...u.searchParams.keys()].length > 2),
  }),
  v2({
    id: "url-special-chars",
    category: "crawlability",
    severity: "notice",
    title: "URLs com espaço, acento ou caractere especial",
    description: "Espaços e acentos viram códigos como %20 e %C3%A7, que ficam feios e às vezes quebram ao compartilhar.",
    recommendation: "Use só letras sem acento, números e hífen nas URLs.",
    run: (ctx) => urlsWhere(ctx, (u) => /%20|%[c-f][0-9a-f]|[^\x20-\x7e]/i.test(u.pathname)),
  }),
  v2({
    id: "url-double-slash",
    category: "crawlability",
    severity: "notice",
    title: "URLs com barra dupla (//)",
    description: "Barras duplas no caminho costumam vir de links montados errado e criam cópias da mesma página.",
    recommendation: "Corrija os links que geram // e redirecione para a versão com uma barra.",
    run: (ctx) => urlsWhere(ctx, (u) => u.pathname.includes("//")),
  }),
  v2({
    id: "url-session-id",
    category: "crawlability",
    severity: "warning",
    title: "URLs com identificador de sessão",
    description: "Parâmetros como sessionid ou PHPSESSID criam um endereço novo para cada visita: o Google vê milhares de cópias.",
    recommendation: "Guarde a sessão em cookie, não na URL.",
    run: (ctx) => urlsWhere(ctx, (u) => /(^|[?&;])(sid|sessionid|session_id|phpsessid|jsessionid|aspsessionid)=/i.test(u.search + u.pathname)),
  }),
  v2({
    id: "frames-used",
    category: "crawlability",
    severity: "notice",
    title: "Página montada com frames",
    description: "Frames (<frameset>, <frame>) são tecnologia antiga: o Google não liga o conteúdo do frame à página.",
    recommendation: "Refaça a página sem frames.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.framesets ?? 0) > 0),
  }),
];
