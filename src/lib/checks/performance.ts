import { defineCheck, pagesWhere } from "./types";

export const PERF_LIMITS = { ttfbMs: 800, htmlBytes: 300 * 1024 };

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
    run: (ctx) => pagesWhere(ctx, (p) => p.fetch.ttfbMs > PERF_LIMITS.ttfbMs),
  }),
  defineCheck({
    id: "large-html",
    category: "performance",
    severity: "warning",
    title: "HTML muito pesado (> 300 KB)",
    description: "Documentos HTML grandes demoram para baixar e processar, principalmente no celular.",
    recommendation: "Remova CSS/JS inline excessivo, dados embutidos e markup desnecessário.",
    run: (ctx) => pagesWhere(ctx, (p) => p.fetch.bytes > PERF_LIMITS.htmlBytes),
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
];
