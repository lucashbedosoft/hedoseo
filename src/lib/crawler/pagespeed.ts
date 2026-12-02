import type { PageSpeedMetric, PageSpeedResult } from "./types";

/**
 * Google PageSpeed Insights: Core Web Vitals reais (dados do Chrome, CrUX) e o
 * Lighthouse rodado pelo Google. Roda em paralelo ao rastreio, só na página inicial.
 *
 * Sem PAGESPEED_API_KEY o Google aceita poucas chamadas por dia e costuma responder 429;
 * nesse caso devolvemos null e os checks de velocidade real simplesmente não aparecem.
 * A chave é grátis: console.cloud.google.com > APIs > PageSpeed Insights API > Credenciais.
 */
const ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

export async function fetchPageSpeed(
  url: string,
  opts: { timeoutMs: number; strategy?: "mobile" | "desktop"; apiKey?: string; locale?: "pt_BR" | "en" },
): Promise<PageSpeedResult | null> {
  const strategy = opts.strategy ?? "mobile";
  const q = new URLSearchParams({ url, strategy, locale: opts.locale ?? "pt_BR" });
  for (const c of ["performance", "accessibility", "best-practices", "seo"]) q.append("category", c);
  const key = opts.apiKey ?? process.env.PAGESPEED_API_KEY;
  // Sem chave o Google quase sempre responde 429: nem tenta. Os checks de velocidade real
  // ficam de fora (não contam em checksRun) e ligam sozinhos quando a chave for configurada.
  if (!key) return null;
  q.set("key", key);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const res = await fetch(`${ENDPOINT}?${q}`, { signal: controller.signal });
    if (!res.ok) {
      console.warn(`[pagespeed] ${res.status} para ${url}`);
      return null;
    }
    return parsePageSpeed(await res.json(), url, strategy);
  } catch (err) {
    console.warn("[pagespeed] falhou", err instanceof Error ? err.message : err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" ? (v as Json) : {});

function metric(m: unknown, scale = 1): PageSpeedMetric | undefined {
  const o = obj(m);
  if (typeof o.percentile !== "number") return undefined;
  const cat = o.category;
  return {
    value: o.percentile / scale,
    category: cat === "FAST" || cat === "AVERAGE" || cat === "SLOW" ? cat : null,
  };
}

/** Converte a resposta da API no formato enxuto que os checks usam (exportado para testes). */
export function parsePageSpeed(json: unknown, url: string, strategy: "mobile" | "desktop" = "mobile"): PageSpeedResult {
  const root = obj(json);
  const exp = obj(root.loadingExperience);
  // só vale o dado da própria URL ou da origem; sem dados o Google manda "metrics" vazio
  const m = obj(exp.metrics);
  const field = Object.keys(m).length
    ? {
        lcp: metric(m.LARGEST_CONTENTFUL_PAINT_MS),
        inp: metric(m.INTERACTION_TO_NEXT_PAINT),
        cls: metric(m.CUMULATIVE_LAYOUT_SHIFT_SCORE, 100),
        fcp: metric(m.FIRST_CONTENTFUL_PAINT_MS),
        ttfb: metric(m.EXPERIMENTAL_TIME_TO_FIRST_BYTE),
      }
    : null;
  const lh = obj(root.lighthouseResult);
  const cats = obj(lh.categories);
  const score = (k: string) => {
    const s = obj(cats[k]).score;
    return typeof s === "number" ? Math.round(s * 100) : undefined;
  };
  const audits: PageSpeedResult["audits"] = {};
  for (const [id, raw] of Object.entries(obj(lh.audits))) {
    const a = obj(raw);
    const sc = typeof a.score === "number" ? a.score : null;
    const mode = a.scoreDisplayMode;
    if (mode === "notApplicable" || mode === "manual" || (mode === "informative" && !obj(a.details).overallSavingsMs)) continue;
    const details = obj(a.details);
    const items = Array.isArray(details.items)
      ? (details.items as unknown[])
          .map((it) => {
            const i = obj(it);
            const u = i.url ?? obj(i.node).snippet ?? i.source ?? i.label;
            return typeof u === "string" ? u : typeof obj(u).url === "string" ? (obj(u).url as string) : null;
          })
          .filter((x): x is string => !!x)
          .slice(0, 8)
      : undefined;
    audits[id] = {
      title: typeof a.title === "string" ? a.title : id,
      score: sc,
      displayValue: typeof a.displayValue === "string" ? a.displayValue : undefined,
      savingsMs: typeof details.overallSavingsMs === "number" ? Math.round(details.overallSavingsMs) : undefined,
      savingsBytes: typeof details.overallSavingsBytes === "number" ? Math.round(details.overallSavingsBytes) : undefined,
      items,
    };
  }
  return {
    url,
    strategy,
    field,
    scores: { performance: score("performance"), accessibility: score("accessibility"), bestPractices: score("best-practices"), seo: score("seo") },
    audits,
  };
}
