/**
 * Ampliação v2: rastreamento, robots.txt, sitemap, endereços (URLs) e arquitetura de links.
 */
import { decidingRule, hasOwnGroup, isAllowedByRobots, rulesFor } from "../crawler/robots";
import { decodePath, isLocaleRedirect, isPrivatePath, isRoundTripRedirect, isSameSite, normalizeUrl } from "../crawler/url";
import { isUtilityPage, sampleCoverage } from "./crawl-helpers";
import { clickDepths, inlinkCounts, isIndexable, pagesWhere, v2, type CheckContext } from "./types";

/**
 * Campos de robots.txt que os buscadores conhecem, inclusive os não padrão mas usados de propósito:
 * Crawl-delay, Host e Clean-param (Yandex), Request-rate, Content-Signal (bloco gerenciado da
 * Cloudflare) e Content-Usage (proposta do IETF para uso por IA). Nenhum deles é erro.
 */
const KNOWN_ROBOTS_KEYS =
  /^(user-agent|allow|disallow|sitemap|crawl-delay|host|clean-param|noindex|request-rate|visit-time|content-signal|content-usage)$/i;

/** Os campos que valem para o Google: um nome parecido com eles é erro de digitação. */
const CORE_ROBOTS_KEYS = ["user-agent", "allow", "disallow", "sitemap"];

/** Distância de edição (quantas letras trocar, tirar ou pôr) entre dois nomes curtos. */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

/**
 * Linha do robots.txt que o Google ignora sem querer: fora do formato "Campo: valor", ou com um
 * campo que parece erro de digitação de User-agent, Allow, Disallow ou Sitemap ("Dissalow",
 * "Useragent"). Campos desconhecidos bem escritos (ex.: "Agentmap: ...") são extensões de
 * propósito, ignoradas sem prejuízo.
 */
function isBrokenRobotsLine(line: string): boolean {
  const m = line.match(/^([a-z_-]+)\s*:/i);
  if (!m) return true;
  const key = m[1].toLowerCase();
  if (KNOWN_ROBOTS_KEYS.test(key)) return false;
  const bare = key.replace(/[-_]/g, "");
  return CORE_ROBOTS_KEYS.some((k) => bare === k.replace(/-/g, "") || editDistance(key, k) <= 2);
}

/**
 * Arquivos que não montam a página: scripts internos da Cloudflare (/cdn-cgi/), pixels da Shopify
 * (/cdn/wpm/), pré-carga do checkout e scripts de análise ou anúncio. Bloqueados, não mudam o que
 * o Google vê.
 */
const NOT_FOR_RENDERING =
  /\/cdn-cgi\/|\/cdn\/wpm\/|\/wpm@|\/checkouts?\/|\/(cart|carrinho)\/|google-?analytics|googletagmanager|gtag|\bgtm\b|fbevents|facebook|hotjar|clarity|pixel|tracking|tracker|beacon|analytics|\/stats?\b|adsbygoogle|doubleclick/i;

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
          // passou duas vezes pelo mesmo endereço mas abriu a página: teste A/B ou cookie, não loop
          if (isRoundTripRedirect(p.fetch)) return false;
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
      // redirecionamento (para a home, o login...) tem texto próprio em soft-404-redirect
      const direct = !!nf && (nf.redirects === 0 || isLocaleRedirect(nf.redirectChain ?? [], nf.finalUrl));
      return { affectedUrls: nf && nf.status === 200 && direct ? [nf.url] : [] };
    },
  }),
  v2({
    id: "soft-404-redirect",
    category: "crawlability",
    severity: "notice",
    title: "Página inexistente redireciona em vez de dar 404",
    description: "Abrimos um endereço inventado do site e ele redirecionou para outra página em vez de responder 404. O Google costuma tratar isso como 404 falso (soft 404), e o visitante não fica sabendo que a página não existe.",
    recommendation: "Faça endereços que não existem responderem 404 (a página de erro pode ter links para a home e a busca). Redirecione só endereços antigos que têm uma página equivalente.",
    run: ({ crawl }) => {
      const nf = crawl.probes?.notFound;
      if (!nf || nf.status !== 200 || !nf.redirects || isLocaleRedirect(nf.redirectChain ?? [], nf.finalUrl)) return { affectedUrls: [] };
      const final = new URL(nf.finalUrl);
      const toHome = isSameSite(nf.finalUrl, crawl.origin) && (final.pathname === "/" || nf.finalUrl === crawl.pages[0]?.url);
      const toLogin = isPrivatePath(nf.finalUrl) || /\/(login|signin|sign-in|entrar|auth)/i.test(final.pathname + final.search);
      const pt = toHome ? "redirecionou para a página inicial" : toLogin ? `redirecionou para a tela de login (${nf.finalUrl})` : `redirecionou para ${nf.finalUrl}`;
      const en = toHome ? "redirected to the home page" : toLogin ? `redirected to the login screen (${nf.finalUrl})` : `redirected to ${nf.finalUrl}`;
      const loginPt = toLogin ? " Se o endereço é de uma área só para quem tem conta, o redirecionamento é normal; para páginas que não existem, o certo é 404." : "";
      const loginEn = toLogin ? " If the address belongs to a members-only area, the redirect is normal; for pages that don't exist, the right answer is 404." : "";
      return {
        affectedUrls: [nf.url],
        description: {
          pt: `Abrimos um endereço inventado (${nf.url}) e ele ${pt} em vez de responder 404. O Google costuma tratar isso como 404 falso (soft 404).${loginPt}`,
          en: `We opened a made-up address (${nf.url}) and it ${en} instead of responding 404. Google usually treats this as a soft 404.${loginEn}`,
        },
      };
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
    description: "O Google precisa baixar o CSS e o JavaScript do site para ver a página como o visitante. Com eles bloqueados, ele pode ver a página sem estilo ou sem parte do conteúdo.",
    recommendation: "Libere no robots.txt só os arquivos listados (a regra que os bloqueia aparece na descrição), sem mexer nas outras regras.",
    run: (ctx) => {
      const { robots, origin } = ctx.crawl;
      const blockedFiles = new Map<string, string>(); // arquivo -> regra que bloqueia
      let allBackground = true; // todos os bloqueados são scripts async/defer
      const pages = ctx.htmlPages.filter((p) => {
        let hit = false;
        const files = [
          ...(p.scripts ?? []).map((s) => ({ u: s.src, background: s.async || s.defer })),
          ...(p.stylesheets ?? []).map((s) => ({ u: s.href, background: false })),
        ];
        for (const { u, background } of files) {
          // só arquivos do próprio site que montam a página (fora pixels, análise e scripts internos de CDN)
          if (!isSameSite(u, origin) || NOT_FOR_RENDERING.test(u)) continue;
          const rule = decidingRule(robots, u);
          if (!rule || rule.allow) continue;
          hit = true;
          if (!background) allBackground = false;
          if (!blockedFiles.has(u)) blockedFiles.set(u, `Disallow: ${rule.path}`);
        }
        return hit;
      });
      if (!pages.length) return { affectedUrls: [] };
      const rules = [...new Set(blockedFiles.values())].map((r) => `"${r}"`).join(", ");
      const files = [...blockedFiles.keys()].slice(0, 5).join(", ");
      // só scripts em segundo plano (preloads da Shopify, email-decode da Cloudflare): não montam o
      // conteúdo da página, então vira dica sem peso na nota
      if (allBackground)
        return {
          affectedUrls: pages.map((p) => p.url),
          severity: "notice",
          advisory: true,
          description: {
            pt: `A regra ${rules} do robots.txt bloqueia para o Google scripts que as páginas carregam em segundo plano (async/defer): ${files}. Scripts assim costumam não mudar o conteúdo que o Google vê, então o impacto tende a ser nenhum. Confira na Inspeção de URL do Search Console se a página aparece completa.`,
            en: `The robots.txt rule ${rules} blocks Google from scripts the pages load in the background (async/defer): ${files}. Scripts like these usually don't change the content Google sees, so the impact is likely none. Check in Search Console's URL Inspection that the page renders completely.`,
          },
        };
      return {
        affectedUrls: pages.map((p) => p.url),
        description: {
          pt: `A regra ${rules} do robots.txt bloqueia para o Google arquivos CSS ou JavaScript que as páginas usam: ${files}. Sem eles, o Google pode ver a página sem estilo ou sem parte do conteúdo.`,
          en: `The robots.txt rule ${rules} blocks Google from CSS or JavaScript files the pages use: ${files}. Without them, Google may see the page unstyled or missing content.`,
        },
      };
    },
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
    description: "Algumas linhas do robots.txt não seguem o formato \"Campo: valor\" ou têm o nome do campo escrito errado. Elas são ignoradas e a regra que você queria pode não valer.",
    recommendation: "Corrija as linhas listadas. Os campos que o Google usa são User-agent, Allow, Disallow e Sitemap.",
    run: ({ crawl }) => {
      if (!crawl.robots.exists) return { affectedUrls: [] };
      const bad = crawl.robots.body
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .map((l) => l.replace(/#.*$/, "").trim())
        .filter((l) => l && isBrokenRobotsLine(l));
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
      // o sitemap já vem normalizado (acentos em %XX, home com barra); a URL da página também
      // e compara sem www e sem a barra final: a home do Wix vai ao sitemap como "https://site.com"
      // e é rastreada como "https://www.site.com/"
      const loose = (u: string) => {
        try {
          const x = new URL(normalizeUrl(u) ?? u);
          return `${x.hostname.toLowerCase().replace(/^www\./, "")}${x.pathname.replace(/\/+$/, "")}${x.search}`;
        } catch {
          return u;
        }
      };
      const inSitemap = new Set(ctx.crawl.sitemap.urls.map(loose));
      const has = (u: string) => inSitemap.has(loose(u));
      return pagesWhere(ctx, (p) => isIndexable(p) && !isUtilityPage(p.url) && !has(p.url) && !has(p.fetch.url));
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
    id: "sitemap-lastmod-generated",
    category: "crawlability",
    severity: "notice",
    title: "Todas as datas do sitemap são iguais e recentes",
    description: "Quase todas as URLs do sitemap têm a mesma data de atualização (<lastmod>), de poucas horas atrás: é a hora em que o sitemap foi gerado, não a de quando cada página mudou. O Google deixa de usar datas que não batem com a realidade.",
    recommendation: "Faça o <lastmod> de cada URL ser a data da última mudança real daquela página (ou tire o <lastmod>, se não tiver essa informação).",
    run: ({ crawl }) => {
      const values = Object.values(crawl.sitemap.lastmod ?? {});
      if (values.length < 10) return { affectedUrls: [] };
      const freq = new Map<string, number>();
      for (const v of values) freq.set(v, (freq.get(v) ?? 0) + 1);
      const [top, n] = [...freq].sort((a, b) => b[1] - a[1])[0];
      const t = Date.parse(top);
      // 90% ou mais com a mesma data, e essa data é de agora (até 36 h): gerada a cada pedido
      if (n / values.length < 0.9 || Number.isNaN(t) || Math.abs(Date.now() - t) > 36 * 3_600_000) return { affectedUrls: [] };
      return {
        affectedUrls: crawl.sitemap.sources.filter((s) => s.urlCount > 0).map((s) => s.url),
        description: {
          pt: `${n} de ${values.length} URLs do sitemap têm o mesmo <lastmod> (${top}), de menos de um dia e meio atrás. É a hora em que o sitemap foi gerado, não a de quando cada página mudou; quando as datas não batem com a realidade, o Google deixa de usá-las.`,
          en: `${n} of ${values.length} sitemap URLs have the same <lastmod> (${top}), less than a day and a half ago. That's when the sitemap was generated, not when each page changed; when dates don't match reality, Google stops using them.`,
        },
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
    description: "Estas páginas estão no sitemap, mas nenhuma das páginas analisadas tem link para elas no HTML. O Google dá pouca importância a páginas sem links internos.",
    recommendation: "Linke cada página órfã a partir do menu, de categorias ou de páginas relacionadas.",
    run: (ctx) => {
      // com uma amostra pequena do site, "ninguém linka" seria chute: só afirma se cobriu a maior parte
      const cov = sampleCoverage(ctx);
      if (!cov.complete) return { affectedUrls: [] };
      const counts = inlinkCounts(ctx);
      const home = ctx.htmlPages.find((p) => p.depth === 0)?.url;
      const orphans = sitemapPages(ctx).filter((p) => p.url !== home && !counts.get(p.url) && !isUtilityPage(p.url));
      return {
        affectedUrls: orphans.map((p) => p.url),
        description: orphans.length
          ? {
              pt: `Estas páginas estão no sitemap, mas nenhuma das ${cov.analyzed} páginas que analisamos tem link para elas no HTML (links montados só com JavaScript não contam). O Google dá pouca importância a páginas sem links internos.`,
              en: `These pages are in the sitemap, but none of the ${cov.analyzed} pages we analyzed links to them in the HTML (links built only with JavaScript don't count). Google gives little weight to pages without internal links.`,
            }
          : undefined,
      };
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
    description: "Entre as páginas analisadas, só uma linka para estas. Mais links internos ajudam o Google a entender que elas são importantes.",
    recommendation: "Adicione links para estas páginas em conteúdos relacionados.",
    run: (ctx) => {
      const cov = sampleCoverage(ctx);
      if (!cov.complete) return { affectedUrls: [] };
      const counts = inlinkCounts(ctx);
      const found = pagesWhere(ctx, (p) => p.depth > 0 && counts.get(p.url) === 1 && isIndexable(p));
      return {
        ...found,
        description: found.affectedUrls.length
          ? {
              pt: `Entre as ${cov.analyzed} páginas analisadas, só uma linka para estas. Mais links internos ajudam o Google a entender que elas são importantes.`,
              en: `Among the ${cov.analyzed} pages analyzed, only one links to these. More internal links help Google understand that they matter.`,
            }
          : undefined,
      };
    },
  }),

  // ---------- endereços (URLs) ----------
  v2({
    id: "url-too-long",
    category: "crawlability",
    severity: "notice",
    advisory: true,
    title: "Endereços (URLs) longos demais",
    description: "URLs com mais de 115 caracteres são difíceis de ler, compartilhar e aparecem cortadas no Google.",
    recommendation: "Use endereços curtos e descritivos, com 3 a 5 palavras.",
    run: (ctx) => pagesWhere(ctx, (p) => p.url.length > 115),
  }),
  v2({
    id: "url-uppercase",
    category: "crawlability",
    severity: "notice",
    advisory: true,
    title: "URLs com letras maiúsculas",
    description: "Para o servidor, /Pagina e /pagina podem ser endereços diferentes: quem digita ou linka o endereço em minúsculas pode cair numa cópia ou num erro.",
    recommendation: "Prefira letras minúsculas nas URLs novas e faça a versão em minúsculas redirecionar (301) para o endereço certo.",
    run: (ctx) => {
      // o caminho decodificado: "%C3%A3" (o "ã" codificado) não é letra maiúscula
      const found = urlsWhere(ctx, (u) => /[A-Z]/.test(decodePath(u.pathname)));
      if (!found.affectedUrls.length) return found;
      const variants = [...(ctx.crawl.caseVariants ?? [])];
      const same = (a: string, b: string) => (normalizeUrl(a) ?? a).replace(/\/$/, "") === (normalizeUrl(b) ?? b).replace(/\/$/, "");
      // a versão em minúsculas redireciona para a página: o site já trata maiúsculas, nada a corrigir
      if (variants.some(([url, v]) => v.status >= 200 && v.status < 300 && same(v.finalUrl, url) && !same(v.variant, url))) return { affectedUrls: [] };
      const ex = variants.find(([, v]) => v.status >= 400 || (v.status >= 200 && v.status < 300));
      if (!ex) return found;
      const [url, v] = ex;
      const brokenPt = `A versão em minúsculas de ${url} (${v.variant}) responde ${v.status}: quem digitar ou linkar o endereço sem as maiúsculas cai num erro.`;
      const brokenEn = `The lowercase version of ${url} (${v.variant}) responds ${v.status}: anyone who types or links the address without the capitals hits an error.`;
      const dupPt = `A versão em minúsculas de ${url} (${v.variant}) abre a mesma página sem redirecionar: são dois endereços para o mesmo conteúdo.`;
      const dupEn = `The lowercase version of ${url} (${v.variant}) opens the same page without redirecting: two addresses for the same content.`;
      return { ...found, description: v.status >= 400 ? { pt: brokenPt, en: brokenEn } : { pt: dupPt, en: dupEn } };
    },
  }),
  v2({
    id: "url-underscores",
    category: "crawlability",
    severity: "notice",
    advisory: true,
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
    advisory: true,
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
