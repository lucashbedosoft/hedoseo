/**
 * Ampliação v2: peso e carregamento (scripts, CSS, DOM, cache) e imagens.
 * Os números de imagens/JS/CSS vêm de uma amostra checada por HEAD (crawl.resources).
 */
import type { ResourceStatus } from "../crawler/types";
import type { L } from "../lang";
import { pagesWhere, v2, type CheckContext } from "./types";

const KB = 1024;
const RASTER = /\.(jpe?g|png|gif|bmp|tiff?)(\?|$)/i;
const SKIP_IMG = (src: string) => !src || src.startsWith("data:") || /\.svg(\?|$)/i.test(src);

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
    severity: "warning",
    title: "Página com elementos HTML demais (> 1.500)",
    description: "Páginas com muitos elementos ficam lentas para desenhar e responder ao toque, principalmente no celular (afeta o INP).",
    recommendation: "Simplifique o layout: menos divs aninhadas, carregue listas longas por partes.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.domElements ?? 0) > 1500),
  }),
  v2({
    id: "slow-page-download",
    category: "performance",
    severity: "warning",
    title: "Página demora mais de 3 segundos para baixar",
    description: "Só o HTML da página levou mais de 3 s para chegar. Somado a imagens e scripts, o visitante espera ainda mais.",
    recommendation: "Ative cache de página/CDN e reduza o tamanho do HTML.",
    run: (ctx) => pagesWhere(ctx, (p) => p.fetch.totalMs > 3000),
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
    description: "Estes arquivos chegam sem gzip/brotli, gastando até 70% mais banda.",
    recommendation: "Ative gzip ou brotli no servidor ou CDN para .js e .css.",
    run: (ctx) =>
      resourceFinding(
        [...resources(ctx, "script", (r) => r.status === 200 && !r.encoding && (r.bytes ?? 0) > 2 * KB), ...resources(ctx, "style", (r) => r.status === 200 && !r.encoding && (r.bytes ?? 0) > 2 * KB)],
        { pt: "Arquivos sem compressão.", en: "Uncompressed files." },
        kb,
      ),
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
        [...resources(ctx, "script", (r) => r.status === 404 || r.status === 410 || r.status >= 500), ...resources(ctx, "style", (r) => r.status === 404 || r.status === 410 || r.status >= 500)],
        { pt: "Arquivos que responderam com erro.", en: "Files that responded with an error." },
        (r) => ` (${r.status})`,
      ),
  }),

  // ---------- imagens ----------
  v2({
    id: "img-broken",
    category: "images",
    severity: "critical",
    title: "Imagens quebradas",
    description: "A página mostra imagens que não existem mais (erro 404 ou servidor fora). O visitante vê um ícone de imagem quebrada.",
    recommendation: "Suba a imagem de novo, corrija o endereço ou remova a tag <img>.",
    run: (ctx) =>
      resourceFinding(resources(ctx, "image", (r) => r.status === 404 || r.status === 410 || r.status >= 500), { pt: "Imagens que responderam com erro.", en: "Images that responded with an error." }, (r) => ` (${r.status})`),
  }),
  v2({
    id: "img-too-heavy",
    category: "images",
    severity: "warning",
    title: "Imagens pesadas (> 200 KB)",
    description: "Imagens grandes são o principal motivo de site lento no celular e pioram o LCP (Core Web Vitals).",
    recommendation: "Redimensione para o tamanho exibido e comprima (WebP/AVIF, qualidade 75-80). No WordPress, plugins como Smush ou ShortPixel fazem isso sozinhos.",
    run: (ctx) => resourceFinding(resources(ctx, "image", (r) => (r.bytes ?? 0) > 200 * KB), { pt: "Imagens com mais de 200 KB.", en: "Images over 200 KB." }, kb),
  }),
  v2({
    id: "img-legacy-format",
    category: "images",
    severity: "notice",
    title: "Imagens em formato antigo (JPG/PNG/GIF)",
    description: "WebP e AVIF deixam a mesma imagem 25% a 50% mais leve, e todos os navegadores atuais suportam.",
    recommendation: "Converta as imagens para WebP ou AVIF (ou ative a conversão automática na CDN).",
    run: (ctx) => {
      const found = resources(ctx, "image", (r, u) => r.status === 200 && (/image\/(jpeg|png|gif|bmp)/i.test(r.contentType ?? "") || (!r.contentType && RASTER.test(u))) && (r.bytes ?? 50 * KB) > 30 * KB);
      if (found.length) return resourceFinding(found, { pt: "Imagens que poderiam ser WebP/AVIF.", en: "Images that could be WebP/AVIF." }, kb);
      // sem amostra de recursos: usa a extensão do arquivo no HTML
      return pagesWhere(ctx, (p) => p.images.filter((i) => RASTER.test(i.src)).length >= 3);
    },
  }),
  v2({
    id: "img-no-dimensions",
    category: "images",
    severity: "notice",
    title: "Imagens sem largura e altura definidas",
    description: "Sem width e height, a página \"pula\" quando a imagem carrega (piora o CLS, uma das Core Web Vitals) e o visitante clica no lugar errado.",
    recommendation: "Coloque width e height (o tamanho original) em cada <img>; o CSS continua deixando a imagem responsiva.",
    run: (ctx) => pagesWhere(ctx, (p) => p.images.filter((i) => !SKIP_IMG(i.src) && i.hasDimensions === false).length >= 2),
  }),
  v2({
    id: "img-first-lazy",
    category: "images",
    severity: "warning",
    title: "Primeira imagem da página com carregamento tardio",
    description: "A primeira imagem (geralmente o banner) tem loading=\"lazy\". Ela é a maior coisa da tela e só começa a baixar depois de tudo, atrasando o LCP.",
    recommendation: "Tire loading=\"lazy\" da primeira imagem (e coloque fetchpriority=\"high\" nela).",
    // primeira imagem do conteúdo (fora de cabeçalho, menu e rodapé, onde ficam logo e ícones)
    run: (ctx) => pagesWhere(ctx, (p) => !!p.images.find((i) => !SKIP_IMG(i.src) && !i.inChrome)?.lazy),
  }),
  v2({
    id: "img-not-responsive",
    category: "images",
    severity: "notice",
    title: "Imagens sem versões para celular (srcset)",
    description: "Sem srcset, o celular baixa a mesma imagem enorme do computador.",
    recommendation: "Use srcset/sizes ou <picture> para servir tamanhos menores no celular (WordPress já faz isso nas imagens do editor).",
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
    severity: "warning",
    title: "Imagens sem endereço (src vazio)",
    description: "Tags <img> sem src fazem o navegador pedir a própria página de novo e mostram um espaço quebrado.",
    recommendation: "Preencha o src ou remova a tag.",
    run: (ctx) => pagesWhere(ctx, (p) => p.images.some((i) => !i.src.trim())),
  }),
];
