/**
 * Ampliação v2: peso e carregamento (scripts, CSS, DOM, cache) e imagens.
 * Os números de imagens/JS/CSS vêm de uma amostra checada por HEAD (crawl.resources).
 */
import type { ImageRef, PageData, ResourceStatus } from "../crawler/types";
import type { L } from "../lang";
import { timingFinding } from "./performance";
import { pagesWhere, v2, type CheckContext } from "./types";

const KB = 1024;
const RASTER = /\.(jpe?g|png|gif|bmp|tiff?)(\?|$)/i;
const SKIP_IMG = (src: string) => !src || src.startsWith("data:") || /\.svg(\?|$)/i.test(src);

/** O arquivo que o navegador baixa para a imagem (candidato do srcset/<picture>); dados antigos: o src. */
const shown = (i: ImageRef) => i.effectiveSrc ?? i.src;

/**
 * Endereços de imagem que algum navegador de fato baixa. O src de reserva de um <img srcset> (ex.: o
 * w=3840 do next/image) não entra: medir ele mostraria um peso que ninguém baixa.
 */
function downloadedImages(ctx: CheckContext): Set<string> {
  const out = new Set<string>();
  for (const p of ctx.htmlPages) for (const i of p.images) out.add(shown(i));
  return out;
}

/**
 * Serviços que entregam WebP/AVIF sozinhos quando o navegador aceita (o arquivo pode terminar em .jpg):
 * otimizador do Next.js/Vercel, imgix/DatoCMS (auto=format), Cloudinary (f_auto), Shopify, Wix (enc_avif).
 */
const NEGOTIATED_FORMAT = /\/_next\/image\?|\/_vercel\/image\?|[?&]auto=[^&]*format|[?&]format=auto|[,/_]f_auto\b|[?&]fm=(webp|avif)|cdn\.shopify\.com|\/cdn\/shop\/|enc_(avif|webp)/i;

/** Recurso do próprio site (mesmo domínio ou subdomínio dele): o dono consegue mudar a configuração. */
function ownResource(url: string, origin: string): boolean {
  try {
    const host = (u: string) => new URL(u).hostname.toLowerCase().replace(/^www\./, "");
    const h = host(url);
    const base = host(origin);
    return h === base || h.endsWith(`.${base}`);
  } catch {
    return false;
  }
}

/**
 * A imagem que deve ser o banner da página (candidata a LCP), se ela estiver com loading="lazy".
 * Ordem: a que o site marcou com fetchpriority="high"; a pré-carregada com <link rel="preload">;
 * senão, a primeira imagem grande do topo (antes da segunda seção, fora de menu, rodapé, tabela e
 * depoimento, e que não é ícone, avatar, logo ou selo). Sem medir no navegador, é uma suspeita.
 */
export function lazyHeroImage(p: PageData): ImageRef | null {
  const imgs = p.images.filter((i) => !SKIP_IMG(shown(i)));
  const high = imgs.find((i) => i.fetchPriority === "high");
  if (high) return high.lazy ? high : null;
  const preload = new Set(p.preloadImages ?? []);
  if (preload.size) {
    const isPre = (i: ImageRef) => preload.has(shown(i)) || preload.has(i.src);
    const pre = imgs.find((i) => isPre(i) && i.heroCandidate !== false);
    if (pre) return pre.lazy ? pre : null;
    // o arquivo pré-carregado não é uma <img> da página (fundo em CSS): o banner já está priorizado
    if (!imgs.some(isPre)) return null;
  }
  // dados antigos (sem heroCandidate): primeira imagem fora de cabeçalho, menu e rodapé
  const first = imgs.find((i) => i.heroCandidate ?? !i.inChrome);
  return first?.lazy ? first : null;
}

function resources(ctx: CheckContext, kind: ResourceStatus["kind"], pred: (r: ResourceStatus, url: string) => boolean) {
  const out: [string, ResourceStatus][] = [];
  for (const [url, r] of ctx.crawl.resources ?? []) if (r.kind === kind && pred(r, url)) out.push([url, r]);
  return out;
}

/** Páginas que usam os recursos + descrição com exemplos. */
function resourceFinding(found: [string, ResourceStatus][], base: L, fmt: (r: ResourceStatus) => string | L = () => "") {
  if (!found.length) return { affectedUrls: [] };
  const sample = (lang: keyof L) =>
    found
      .slice(0, 5)
      .map(([u, r]) => {
        const f = fmt(r);
        return `${u}${typeof f === "string" ? f : f[lang]}`;
      })
      .join("; ");
  return {
    affectedUrls: [...new Set(found.flatMap(([, r]) => r.usedBy))],
    description: { pt: `${base.pt} Exemplos: ${sample("pt")}`, en: `${base.en} Examples: ${sample("en")}` },
  };
}

const kb = (r: ResourceStatus) => (r.bytes ? ` (${Math.round(r.bytes / KB)} KB)` : "");
const longCache = (cc: string | null) => {
  const m = cc?.match(/max-age=(\d+)/i);
  return !!m && Number(m[1]) >= 7 * 86_400 && !/no-store|no-cache/i.test(cc ?? "");
};

export const assetChecks = [
  // ---------- carregamento ----------
  v2({
    id: "render-blocking-scripts",
    category: "performance",
    severity: "warning",
    title: "Scripts bloqueando a exibição da página",
    description: "A página carrega 3 ou mais scripts no <head> sem async/defer. O navegador para tudo até baixar e rodar cada um, e o visitante vê a tela branca por mais tempo.",
    recommendation: "Adicione defer aos scripts que não precisam rodar antes da página aparecer, ou mova-os para o fim do <body>.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.scripts ?? []).filter((s) => s.inHead && !s.async && !s.defer && !s.module).length >= 3),
  }),
  v2({
    id: "too-many-scripts",
    category: "performance",
    severity: "notice",
    title: "Muitos arquivos JavaScript (> 25)",
    description: "Cada script é uma requisição a mais e mais trabalho para o celular.",
    recommendation: "Remova plugins e rastreadores que não usa e junte scripts quando possível.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.scripts ?? []).length > 25),
  }),
  v2({
    id: "too-many-stylesheets",
    category: "performance",
    severity: "notice",
    title: "Muitos arquivos CSS (> 10)",
    description: "Cada CSS bloqueia a exibição até ser baixado.",
    recommendation: "Junte os CSS e remova os de plugins que não usa.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.stylesheets ?? []).length > 10),
  }),
  v2({
    id: "large-inline-code",
    category: "performance",
    severity: "notice",
    title: "Muito código embutido no HTML (> 100 KB)",
    description: "Scripts e estilos escritos dentro do HTML não ficam em cache e são baixados de novo em toda página.",
    recommendation: "Mova o código embutido para arquivos .js e .css externos.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.inlineScriptBytes ?? 0) + (p.inlineStyleBytes ?? 0) > 100 * KB),
  }),
  v2({
    id: "large-dom",
    category: "performance",
    // não é fator de ranqueamento: só pesa se o INP real estiver ruim (MDN, Vercel e g1 passam no INP)
    severity: "notice",
    title: "Página com elementos HTML demais (> 1.500)",
    description: "Páginas com muitos elementos podem demorar para desenhar e responder ao toque em celulares fracos (INP). Não é fator de ranqueamento: só vale mexer se o INP medido no PageSpeed estiver ruim.",
    recommendation: "Se o INP estiver ruim, simplifique o layout: menos divs aninhadas, carregue listas longas por partes.",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => (p.domElements ?? 0) > 1500).sort((a, b) => (b.domElements ?? 0) - (a.domElements ?? 0));
      if (!pages.length) return { affectedUrls: [] };
      const ex = pages.slice(0, 3);
      return {
        affectedUrls: pages.map((p) => p.url),
        description: {
          pt: `Páginas com mais de 1.500 elementos HTML (${ex.map((p) => `${p.url}: ${(p.domElements ?? 0).toLocaleString("pt-BR")}`).join("; ")}). Muitos elementos podem demorar para desenhar e responder ao toque em celulares fracos (INP). Não é fator de ranqueamento: só vale mexer se o INP medido no PageSpeed estiver ruim.`,
          en: `Pages with more than 1,500 HTML elements (${ex.map((p) => `${p.url}: ${(p.domElements ?? 0).toLocaleString("en-US")}`).join("; ")}). Many elements can be slow to draw and respond to taps on low-end phones (INP). It isn't a ranking factor: only worth changing if the INP measured in PageSpeed is poor.`,
        },
      };
    },
  }),
  v2({
    id: "slow-page-download",
    category: "performance",
    severity: "warning",
    title: "Página demora mais de 3 segundos para baixar",
    description: "Só o HTML da página levou mais de 3 s para chegar. Somado a imagens e scripts, o visitante espera ainda mais.",
    recommendation: "Ative cache de página/CDN e reduza o tamanho do HTML.",
    run: (ctx) => timingFinding(ctx, "total", 3000),
  }),
  v2({
    id: "too-many-requests",
    category: "performance",
    severity: "notice",
    title: "Página carrega mais de 100 arquivos",
    description: "Somando imagens, scripts e CSS, a página pede mais de 100 arquivos. Isso pesa em conexões de celular.",
    recommendation: "Carregue imagens sob demanda (lazy), junte arquivos e remova o que não é usado.",
    run: (ctx) => pagesWhere(ctx, (p) => p.images.length + (p.scripts ?? []).length + (p.stylesheets ?? []).length > 100),
  }),
  v2({
    id: "large-js-file",
    category: "performance",
    severity: "warning",
    title: "Arquivos JavaScript pesados (> 250 KB)",
    description: "Scripts grandes demoram para baixar e travam o celular enquanto rodam.",
    recommendation: "Divida o código, remova bibliotecas que não usa e ative compressão.",
    run: (ctx) =>
      resourceFinding(resources(ctx, "script", (r) => (r.bytes ?? 0) > 250 * KB), { pt: "Scripts com mais de 250 KB.", en: "Scripts over 250 KB." }, kb),
  }),
  v2({
    id: "large-css-file",
    category: "performance",
    severity: "notice",
    title: "Arquivos CSS pesados (> 100 KB)",
    description: "CSS grande atrasa a primeira exibição da página.",
    recommendation: "Remova estilos não usados (de temas e plugins) e ative compressão.",
    run: (ctx) => resourceFinding(resources(ctx, "style", (r) => (r.bytes ?? 0) > 100 * KB), { pt: "CSS com mais de 100 KB.", en: "CSS files over 100 KB." }, kb),
  }),
  v2({
    id: "uncompressed-assets",
    category: "performance",
    severity: "warning",
    title: "JavaScript e CSS sem compressão",
    description: "Estes arquivos do seu site chegam sem gzip/brotli, gastando até 70% mais banda.",
    recommendation: "Ative gzip ou brotli no servidor ou CDN para .js e .css.",
    run: (ctx) => {
      // só arquivos do próprio site: scripts de terceiros (AdSense, chat, pixel) o dono não controla
      const plain = (r: ResourceStatus, u: string) => r.status === 200 && !r.encoding && (r.bytes ?? 0) > 2 * KB && ownResource(u, ctx.crawl.origin);
      return resourceFinding(
        [...resources(ctx, "script", plain), ...resources(ctx, "style", plain)],
        { pt: "Arquivos do site sem compressão.", en: "Site files without compression." },
        kb,
      );
    },
  }),
  v2({
    id: "no-browser-cache",
    category: "performance",
    severity: "notice",
    title: "Arquivos sem cache no navegador",
    description: "Imagens, scripts e CSS sem cache longo são baixados de novo a cada visita.",
    recommendation: "Envie Cache-Control: max-age=31536000 para arquivos estáticos com nome versionado.",
    run: (ctx) =>
      resourceFinding(
        [...(ctx.crawl.resources ?? [])].filter(([u, r]) => r.status === 200 && !longCache(r.cacheControl) && !SKIP_IMG(u)),
        { pt: "Arquivos sem cache de pelo menos 7 dias.", en: "Files without a cache of at least 7 days." },
        (r) => ({ pt: ` (Cache-Control: ${r.cacheControl ?? "nenhum"})`, en: ` (Cache-Control: ${r.cacheControl ?? "none"})` }),
      ),
  }),
  v2({
    id: "broken-js-css",
    category: "performance",
    severity: "critical",
    title: "Arquivos JavaScript ou CSS quebrados",
    description: "A página tenta carregar scripts ou estilos que não existem. Partes do site podem não funcionar ou aparecer sem formatação.",
    recommendation: "Corrija o endereço do arquivo ou remova a referência.",
    run: (ctx) =>
      resourceFinding(
        [...resources(ctx, "script", (r) => r.status === 404 || r.status === 410 || (r.status >= 500 && r.status <= 599)), ...resources(ctx, "style", (r) => r.status === 404 || r.status === 410 || (r.status >= 500 && r.status <= 599))],
        { pt: "Arquivos que responderam com erro.", en: "Files that responded with an error." },
        (r) => ` (${r.status})`,
      ),
  }),

  // ---------- imagens ----------
  v2({
    id: "img-broken",
    category: "images",
    severity: "warning",
    title: "Imagens quebradas",
    description: "A página mostra imagens que não existem mais (erro 404 ou servidor fora). O visitante vê um ícone de imagem quebrada.",
    recommendation: "Suba a imagem de novo, corrija o endereço ou remova a tag <img>.",
    run: (ctx) => {
      // só o arquivo que o navegador baixa: um src de reserva quebrado com srcset bom ninguém vê
      const used = downloadedImages(ctx);
      return resourceFinding(
        resources(ctx, "image", (r, u) => used.has(u) && (r.status === 404 || r.status === 410 || (r.status >= 500 && r.status <= 599))),
        { pt: "Imagens que responderam com erro.", en: "Images that responded with an error." },
        (r) => ` (${r.status})`,
      );
    },
  }),
  v2({
    id: "img-too-heavy",
    category: "images",
    severity: "warning",
    title: "Imagens pesadas (> 200 KB)",
    description: "Imagens grandes são o principal motivo de site lento no celular e pioram o LCP (Core Web Vitals).",
    recommendation: "Redimensione para o tamanho exibido e comprima (WebP/AVIF, qualidade 75-80). Plugins e CDNs de imagem fazem isso sozinhos.",
    run: (ctx) => {
      // mede a versão que um computador baixa (candidato do srcset ou WebP/AVIF do <picture>)
      const used = downloadedImages(ctx);
      // serviço que escolhe o formato pelo navegador (auto=format): sem pedir como navegador, vem o
      // PNG/JPEG original (Nubank: 713 KB em PNG, 23 KB em AVIF). Só vale o peso medido em WebP/AVIF.
      const trusted = (r: ResourceStatus, u: string) => !NEGOTIATED_FORMAT.test(u) || /image\/(webp|avif)/i.test(r.contentType ?? "");
      return resourceFinding(
        resources(ctx, "image", (r, u) => used.has(u) && trusted(r, u) && (r.bytes ?? 0) > 200 * KB),
        { pt: "Imagens com mais de 200 KB.", en: "Images over 200 KB." },
        kb,
      );
    },
  }),
  v2({
    id: "img-legacy-format",
    category: "images",
    severity: "notice",
    title: "Imagens em formato antigo (JPG/PNG/GIF)",
    description: "WebP e AVIF deixam a mesma imagem 25% a 50% mais leve, e todos os navegadores atuais suportam.",
    recommendation: "Converta as imagens para WebP ou AVIF (ou ative a conversão automática na CDN).",
    run: (ctx) => {
      const used = downloadedImages(ctx);
      const found = resources(
        ctx,
        "image",
        (r, u) =>
          used.has(u) &&
          !NEGOTIATED_FORMAT.test(u) &&
          r.status === 200 &&
          (/image\/(jpeg|png|gif|bmp)/i.test(r.contentType ?? "") || (!r.contentType && RASTER.test(u))) &&
          (r.bytes ?? 50 * KB) > 30 * KB,
      );
      // com amostra de imagens checadas, vale o que a amostra mostrou (o nome .png pode vir como WebP)
      const sampled = [...(ctx.crawl.resources?.values() ?? [])].some((r) => r.kind === "image");
      if (found.length || sampled) return resourceFinding(found, { pt: "Imagens que poderiam ser WebP/AVIF.", en: "Images that could be WebP/AVIF." }, kb);
      // sem amostra de recursos: usa a extensão do arquivo que o navegador baixa
      return pagesWhere(ctx, (p) => p.images.filter((i) => RASTER.test(shown(i)) && !NEGOTIATED_FORMAT.test(shown(i))).length >= 3);
    },
  }),
  v2({
    id: "img-no-dimensions",
    category: "images",
    severity: "notice",
    title: "Imagens sem largura e altura no HTML",
    description: "Estas imagens não têm width e height no HTML nem tamanho no atributo style. Se o CSS do site não reservar o espaço delas, a página \"pula\" quando a imagem carrega (piora o CLS).",
    recommendation: "Coloque width e height (o tamanho original) em cada <img>; o CSS continua deixando a imagem responsiva. Se o CSS já reserva o espaço (aspect-ratio na classe), pode ignorar.",
    run: (ctx) => {
      // na página medida pelo Google, o lh-image-aspect (que lê o CSS de verdade) já responde isso
      const measured = ctx.crawl.pageSpeed?.url;
      return pagesWhere(ctx, (p) => p.url !== measured && p.images.filter((i) => !SKIP_IMG(shown(i)) && !i.decorative && i.hasDimensions === false).length >= 2);
    },
  }),
  v2({
    id: "img-first-lazy",
    category: "images",
    severity: "notice",
    title: "Imagem do topo da página com carregamento tardio",
    description: "A imagem que parece ser o banner do topo tem loading=\"lazy\". Se ela aparece na primeira tela, o navegador só começa a baixar depois do resto, e o maior elemento da tela (LCP) demora mais.",
    recommendation: "Se essa imagem aparece sem rolar a página, tire o loading=\"lazy\" dela e coloque fetchpriority=\"high\". Se ela fica mais abaixo, pode ignorar.",
    run: (ctx) => {
      // na página medida pelo Google, o lh-lcp-image (medição real) já diz isso: não repete o palpite
      const measured = ctx.crawl.pageSpeed?.url;
      const found = ctx.htmlPages
        .filter((p) => p.url !== measured)
        .map((p) => [p, lazyHeroImage(p)] as const)
        .filter((x): x is readonly [PageData, ImageRef] => !!x[1]);
      if (!found.length) return { affectedUrls: [] };
      const ex = found.slice(0, 3).map(([p, i]) => `${p.url} → ${shown(i)}`).join("; ");
      return {
        affectedUrls: found.map(([p]) => p.url),
        description: {
          pt: `A imagem que parece ser o banner do topo tem loading="lazy". Se ela aparece na primeira tela, o navegador só começa a baixar depois do resto, e o maior elemento da tela (LCP) demora mais. Exemplos: ${ex}`,
          en: `The image that looks like the top banner has loading="lazy". If it shows on the first screen, the browser only starts downloading it after everything else, and the largest element on the screen (LCP) takes longer. Examples: ${ex}`,
        },
      };
    },
  }),
  v2({
    id: "img-not-responsive",
    category: "images",
    severity: "notice",
    title: "Imagens sem versões para celular (srcset)",
    description: "Sem srcset, o celular baixa a mesma imagem enorme do computador.",
    recommendation: "Use srcset/sizes ou <picture> para servir tamanhos menores no celular.",
    run: (ctx) => pagesWhere(ctx, (p) => p.images.filter((i) => RASTER.test(i.src) && i.responsive === false).length >= 3),
  }),
  v2({
    id: "img-alt-too-long",
    category: "images",
    severity: "notice",
    title: "Texto alternativo longo demais (> 125 caracteres)",
    description: "Leitores de tela cortam alts muito longos e o Google pode considerar excesso de palavras-chave.",
    recommendation: "Descreva a imagem em uma frase curta.",
    run: (ctx) => pagesWhere(ctx, (p) => p.images.some((i) => (i.alt?.length ?? 0) > 125)),
  }),
  v2({
    id: "img-alt-filename",
    category: "images",
    severity: "notice",
    title: "Texto alternativo que é só o nome do arquivo",
    description: "Alts como \"IMG_2034.jpg\" ou \"banner-final-2\" não descrevem nada para quem não enxerga nem para o Google Imagens.",
    recommendation: "Troque por uma descrição do que aparece na imagem.",
    run: (ctx) => pagesWhere(ctx, (p) => p.images.some((i) => !!i.alt && /(\.(jpe?g|png|webp|gif|svg)$)|^(img|dsc|image|foto|photo)[-_ ]?\d+/i.test(i.alt.trim()))),
  }),
  v2({
    id: "img-empty-src",
    category: "images",
    severity: "notice",
    title: "Imagens com src vazio",
    description: "Há tags <img src=\"\"> sem endereço nem srcset. É HTML inválido: se o script que deveria preencher a imagem falhar, o visitante vê o ícone de imagem quebrada.",
    recommendation: "Preencha o src, use um placeholder (data-src para lazy-load) ou remova a tag.",
    // só src="" escrito no HTML; <img> sem src e com data-src é placeholder de lazy-load, não erro
    run: (ctx) => pagesWhere(ctx, (p) => p.images.some((i) => i.emptySrc ?? !i.src.trim())),
  }),
];
