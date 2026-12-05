import { brotliCompressSync, constants as zlibConstants, gzipSync } from "node:zlib";
import type { PageData } from "../crawler/types";
import { PERF_LIMITS } from "./limits";
import { defineCheck, pagesWhere, type CheckContext, type CheckFinding } from "./types";

export { PERF_LIMITS };

const gzipCache = new WeakMap<PageData, number>();
/** Folga sobre o limite quando o tamanho comprimido é só estimado (não medido na rede). */
const ESTIMATE_MARGIN = 1.25;

/**
 * Bytes do HTML comprimido, que é o que passa pela rede: o medido pelo crawler quando existe; se o
 * servidor comprimiu mas o tamanho não foi medido, comprime o HTML aqui com gzip (o brotli dos
 * servidores costuma dar ainda menos). Sem compressão no servidor, vale o tamanho aberto.
 * Assim um HTML de 813 KB aberto e 52 KB na rede (Ahrefs) não conta como pesado.
 */
export function htmlWireBytes(p: PageData): number {
  if (p.fetch.transferBytes !== undefined && p.fetch.transferBytes > 0) return p.fetch.transferBytes;
  // comprimido nunca é maior que aberto: abaixo do limite nem precisa comprimir
  if (!p.fetch.headers["content-encoding"] || p.fetch.bytes <= PERF_LIMITS.htmlBytes || !p.fetch.body) return p.fetch.bytes;
  let n = gzipCache.get(p);
  if (n === undefined) {
    // mesmo algoritmo que o servidor usou (brotli nível 5 é o comum em CDN; gzip nível 6)
    n = /br/i.test(p.fetch.headers["content-encoding"])
      ? brotliCompressSync(p.fetch.body, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 } }).length
      : gzipSync(p.fetch.body).length;
    gzipCache.set(p, n);
  }
  return n;
}

/**
 * Achado de tempo com os números medidos: mediana e amostras de cada página (até 3 exemplos).
 * Medido do nosso servidor, só a última resposta (sem contar redirecionamentos).
 */
export function timingFinding(ctx: CheckContext, kind: "ttfb" | "total", limitMs: number): CheckFinding {
  const ms = (p: PageData) => (kind === "ttfb" ? p.fetch.ttfbMs : p.fetch.totalMs);
  // só conta se TODAS as medições passaram do limite: uma resposta rápida (Vercel: 915 / 108 / 1.114 ms)
  // mostra que o servidor responde rápido e o lento foi oscilação da rede entre nós e ele
  const fastest = (p: PageData) => Math.min(ms(p), ...((kind === "ttfb" ? p.fetch.ttfbSamples : p.fetch.totalSamples) ?? []));
  // o crawler mede de novo as páginas lentas; com uma amostra só (sem tempo para medir de novo), um
  // pico (cache frio da CDN: analoghq 880 ms e depois 100 ms) não é prova de servidor lento
  const confirmed = (p: PageData) => ((kind === "ttfb" ? p.fetch.ttfbSamples : p.fetch.totalSamples)?.length ?? 2) > 1;
  const slow = ctx.htmlPages.filter((p) => confirmed(p) && fastest(p) > limitMs).sort((a, b) => ms(b) - ms(a));
  if (!slow.length) return { affectedUrls: [] };
  const fmt = (p: PageData, loc: string) => {
    const samples = kind === "ttfb" ? p.fetch.ttfbSamples : p.fetch.totalSamples;
    const n = (x: number) => Math.round(x).toLocaleString(loc);
    const extra = samples && samples.length > 1 ? ` (${samples.map(n).join(" / ")})` : "";
    return `${p.url}: ${n(ms(p))} ms${extra}`;
  };
  const ex = slow.slice(0, 3);
  const what = kind === "ttfb" ? { pt: "até o primeiro byte", en: "to the first byte" } : { pt: "para baixar o HTML", en: "to download the HTML" };
  // Wix e Shopify: robôs (nós e o Googlebot) recebem a página montada na hora (0,8 a 1,2 s);
  // navegadores, do cache (15 ms). Medido com curl em feitodeno.com.br e zerezes.com.br.
  // Para o visitante não vale "servidor lento".
  const platformOf = (p: PageData) =>
    p.fetch.headers["x-wix-request-id"] ? "Wix" : /shopify/i.test(p.fetch.headers["powered-by"] ?? "") || p.fetch.headers["x-shopid"] ? "Shopify" : null;
  const platform = platformOf(slow[0]);
  if (platform && slow.every((p) => platformOf(p) === platform))
    return {
      affectedUrls: slow.map((p) => p.url),
      severity: "notice",
      description: {
        pt: `Para robôs, o site demorou mais de ${n0(limitMs, "pt-BR")} ms ${what.pt} (${ex.map((p) => fmt(p, "pt-BR")).join("; ")}). A plataforma (${platform}) monta a página na hora para robôs, inclusive o Googlebot, e entrega do cache para quem visita pelo navegador, que costuma receber em menos de 100 ms. Isso pode deixar o Google rastrear o site mais devagar, mas não atrasa o visitante; confirme no PageSpeed Insights.`,
        en: `For bots, the site took more than ${n0(limitMs, "en-US")} ms ${what.en} (${ex.map((p) => fmt(p, "en-US")).join("; ")}). The platform (${platform}) builds the page on the fly for bots, Googlebot included, and serves it from cache to people browsing, who usually get it in under 100 ms. This may make Google crawl the site more slowly, but it doesn't delay visitors; confirm in PageSpeed Insights.`,
      },
    };
  return {
    affectedUrls: slow.map((p) => p.url),
    description: {
      pt: `Tempo ${what.pt} acima de ${n0(limitMs, "pt-BR")} ms. Medido do nosso servidor, na última resposta (sem contar redirecionamentos); com mais de uma medição, vale a mediana: ${ex.map((p) => fmt(p, "pt-BR")).join("; ")}${slow.length > 3 ? ` e mais ${slow.length - 3}` : ""}. O tempo de quem visita depende de onde ele está; confirme no PageSpeed Insights.`,
      en: `Time ${what.en} over ${n0(limitMs, "en-US")} ms. Measured from our server, on the final response (redirects not counted); with more than one measurement, the median counts: ${ex.map((p) => fmt(p, "en-US")).join("; ")}${slow.length > 3 ? ` and ${slow.length - 3} more` : ""}. Visitors' times depend on where they are; confirm in PageSpeed Insights.`,
    },
  };
}
const n0 = (x: number, loc: string) => x.toLocaleString(loc);

/**
 * Métricas de servidor medidas pelo crawler. Core Web Vitals (LCP, CLS, INP)
 * exigem navegador real: ver docs/DECISIONS.md (próximos passos: PageSpeed API).
 */
export const performanceChecks = [
  defineCheck({
    id: "slow-ttfb",
    category: "performance",
    severity: "warning",
    title: `Servidor lento (TTFB > ${PERF_LIMITS.ttfbMs} ms)`,
    description: "O servidor demora para começar a responder, atrasando tudo que vem depois (LCP incluso).",
    recommendation: "Use cache de página/CDN, otimize consultas ao banco e verifique a hospedagem.",
    run: (ctx) => timingFinding(ctx, "ttfb", PERF_LIMITS.ttfbMs),
  }),
  defineCheck({
    id: "large-html",
    category: "performance",
    severity: "warning",
    title: "HTML muito grande (> 300 KB comprimido)",
    description: "O HTML da página passa de 300 KB mesmo comprimido (bem mais depois de aberto). O celular gasta tempo lendo esse documento e montando a página antes de mostrar tudo.",
    recommendation: "Remova CSS/JS embutido em excesso, dados JSON grandes dentro da página e markup repetido; pagine listas longas.",
    run: (ctx) => {
      // sem a medida do crawler, o tamanho comprimido é estimado aqui: o texto diz "cerca de" e a
      // margem é maior (a compressão de cada servidor varia ~20%; Wix: estimado 303 KB, real 296 KB)
      const measured = (p: PageData) => !!p.fetch.transferBytes || !p.fetch.headers["content-encoding"];
      const heavy = ctx.htmlPages.filter((p) => htmlWireBytes(p) > PERF_LIMITS.htmlBytes * (measured(p) ? 1 : ESTIMATE_MARGIN));
      const kb = (n: number, loc: string) => Math.round(n / 1024).toLocaleString(loc);
      const ex = heavy.slice(0, 3);
      return {
        affectedUrls: heavy.map((p) => p.url),
        description: ex.length
          ? {
              pt: `O HTML destas páginas passa de 300 KB mesmo comprimido. O celular gasta tempo lendo esse documento e montando a página antes de mostrar tudo. Exemplos: ${ex.map((p) => `${p.url} (${measured(p) ? "" : "cerca de "}${kb(htmlWireBytes(p), "pt-BR")} KB comprimido, ${kb(p.fetch.bytes, "pt-BR")} KB aberto)`).join("; ")}`,
              en: `The HTML of these pages is over 300 KB even compressed. Phones spend time reading this document and building the page before showing everything. Examples: ${ex.map((p) => `${p.url} (${measured(p) ? "" : "about "}${kb(htmlWireBytes(p), "en-US")} KB compressed, ${kb(p.fetch.bytes, "en-US")} KB uncompressed)`).join("; ")}`,
            }
          : undefined,
      };
    },
  }),
  defineCheck({
    id: "no-compression",
    category: "performance",
    severity: "warning",
    title: "HTML sem compressão (gzip/brotli)",
    description: "O servidor envia o HTML sem compressão, gastando até 70% mais banda.",
    recommendation: "Ative gzip ou brotli no servidor ou CDN.",
    run: (ctx) => pagesWhere(ctx, (p) => p.fetch.bytes > 1024 && !p.fetch.headers["content-encoding"]),
  }),
  defineCheck({
    id: "img-lazy-missing",
    category: "performance",
    severity: "notice",
    title: "Muitas imagens sem lazy loading",
    description: "Páginas com mais de 10 imagens sem loading=\"lazy\" carregam tudo de uma vez.",
    recommendation: "Adicione loading=\"lazy\" às imagens abaixo da dobra.",
    run: (ctx) => pagesWhere(ctx, (p) => p.images.filter((i) => !i.lazy).length > 10),
  }),
  defineCheck({
    id: "inline-media-bloat",
    category: "performance",
    severity: "notice",
    advisory: true,
    since: 5,
    title: "SVG grande ou imagem em base64 no HTML",
    description: "SVG embutido muito grande ou imagem em base64 aumenta o HTML inicial sem aproveitar cache.",
    recommendation: "Mova SVGs pesados e imagens em base64 para arquivos externos (.svg, .webp ou .avif) com cache.",
    run: (ctx) => {
      const hit = ctx.htmlPages.filter(
        (p) => (p.largeInlineSvgBytes ?? 0) >= 25_000 || (p.base64ImageBytes ?? 0) >= 20_000,
      );
      if (!hit.length) return { affectedUrls: [] };
      const ex = hit[0];
      const svgKb = Math.round((ex.largeInlineSvgBytes ?? 0) / 1024);
      const b64Kb = Math.round((ex.base64ImageBytes ?? 0) / 1024);
      return {
        affectedUrls: hit.map((p) => p.url),
        description: {
          pt: `Estas páginas embutem mídia pesada direto no HTML (ex.: ${ex.url}: ${svgKb} KB em SVG, ${b64Kb} KB em base64), o que impede o navegador de guardar em cache.`,
          en: `These pages embed heavy media directly in the HTML (e.g. ${ex.url}: ${svgKb} KB in inline SVG, ${b64Kb} KB in base64), preventing browser caching.`,
        },
      };
    },
  }),
];
