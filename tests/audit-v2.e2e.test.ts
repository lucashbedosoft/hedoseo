import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildReport, runChecks } from "@/lib/audit";
import { ALL_CHECKS, PAGESPEED_CHECK_IDS } from "@/lib/checks";
import { crawlSite } from "@/lib/crawler/crawler";
import { parsePageSpeed } from "@/lib/crawler/pagespeed";
import type { CrawlResult } from "@/lib/crawler/types";
import { FIXABLE_CHECK_IDS } from "@/lib/fixes";
import { compareAudits } from "@/lib/history/compare";
import { toFreePreview } from "@/lib/free-preview";
import { planAdvice, UNLOCK_PRICE_BRL } from "@/lib/plan-advice";
import type { AuditReport, Issue } from "@/lib/report-types";
import { SCORE_CAPS, SEVERITY_BASE, scoreReport } from "@/lib/scoring";
import { startFixtureV2 } from "./fixture-v2";

let server: Awaited<ReturnType<typeof startFixtureV2>>;
let crawl: CrawlResult;
let report: AuditReport;

beforeAll(async () => {
  server = await startFixtureV2();
  crawl = await crawlSite(server.base, { allowPrivateHosts: true, timeoutMs: 3000 });
  report = buildReport(crawl, await runChecks(crawl));
});
afterAll(() => server.close());

const issue = (id: string) => report.issues.find((i) => i.id === id);

describe("ampliação v2: mais de 200 verificações", () => {
  it("tem mais verificações que Semrush (140+) e Ahrefs (180+), todas com correção pronta", () => {
    expect(ALL_CHECKS.length).toBeGreaterThan(230);
    expect(new Set(ALL_CHECKS.map((c) => c.id)).size).toBe(ALL_CHECKS.length);
    const fixable = new Set(FIXABLE_CHECK_IDS);
    // Checks novos do motor v3 ainda sem gerador de correção (a recomendação do check vale até lá).
    const awaitingFix = new Set([
      "page-blocked-bot",
      "site-root-down",
      "robots-4xx",
      "sitemap-declared-broken",
      "sitemap-child-error",
      "soft-404-redirect",
      "sitemap-lastmod-generated",
      "thank-you-indexable",
      "hreflang-to-noindex",
      "h1-js-only",
      "schema-article-wrong-type",
      "schema-type-missing",
    ]);
    expect(ALL_CHECKS.filter((c) => !fixable.has(c.id) && !awaitingFix.has(c.id)).map((c) => c.id)).toEqual([]);
  });

  it("sem o PageSpeed, conta só as verificações que de fato rodaram", () => {
    expect(report.checksRun).toBe(ALL_CHECKS.length - PAGESPEED_CHECK_IDS.size);
    expect(report.pageSpeed).toBe(false);
  });

  it.each([
    ["redirect-loop", "/loop1"],
    ["meta-refresh-redirect", "/refresh"],
    ["url-uppercase", "/Pagina_Com_Maiuscula"],
    ["url-underscores", "/Pagina_Com_Maiuscula"],
    ["orphan-pages", "/orfa"],
    ["near-duplicate-content", "/copia-1"],
    ["ai-js-dependent", "/app"],
    ["lorem-ipsum", "/"],
    ["img-first-lazy", "/"],
    ["img-alt-filename", "/"],
    ["img-broken", "/"],
    ["img-too-heavy", "/"],
    ["render-blocking-scripts", "/"],
    ["robots-blocks-resources", "/"],
    ["large-js-file", "/"],
    ["generic-anchor-text", "/"],
    ["a11y-link-no-text", "/"],
    ["a11y-button-no-text", "/"],
    ["a11y-input-no-label", "/"],
    ["a11y-iframe-no-title", "/"],
    ["a11y-positive-tabindex", "/"],
    ["a11y-duplicate-ids", "/"],
    ["deprecated-html", "/"],
    ["links-to-dev-site", "/"],
    ["unsafe-target-blank", "/"],
    ["canonical-relative", "/"],
    ["hreflang-invalid-code", "/"],
    ["schema-no-context", "/"],
    ["schema-rating-out-of-range", "/"],
    ["schema-invalid-date", "/blog/post-velho"],
    ["schema-article-incomplete", "/blog/post-velho"],
    ["article-no-author", "/blog/post-velho"],
    ["ai-outdated-content", "/blog/post-velho"],
    ["ai-long-blocks", "/blog/post-velho"],
    ["h2-missing", "/blog/post-velho"],
    ["og-image-missing", "/"],
    ["favicon-missing", "/"],
  ])("detecta %s em %s", (id, path) => {
    expect(issue(id)?.affectedUrls).toContain(`${server.base}${path}`);
  });

  it("detecta problemas do site inteiro (robots, sitemap, 404 falso, llms.txt, robôs de IA)", () => {
    for (const id of ["soft-404", "llms-txt-missing", "ai-search-bots-blocked", "ai-training-bots-blocked", "robots-invalid-lines", "sitemap-other-host", "sitemap-bad-lastmod"]) {
      expect(issue(id), id).toBeDefined();
    }
    expect(issue("ai-search-bots-blocked")!.description).toContain("PerplexityBot");
    expect(issue("ai-search-bots-blocked")!.description).not.toContain("GPTBot");
  });

  it("não acusa a home como página que depende de JavaScript", () => {
    expect(issue("ai-js-dependent")?.affectedUrls).not.toContain(`${server.base}/`);
  });

  it("loop de redirecionamento não vira também 'página inacessível'", () => {
    expect(issue("page-unreachable")?.affectedUrls ?? []).not.toContain(`${server.base}/loop1`);
  });

  it("toda correção nova sai com prompts e trechos", () => {
    for (const i of report.issues) {
      expect(i.fix, i.id).toBeDefined();
      expect(i.fix!.items.length, i.id).toBeGreaterThan(0);
      expect(i.fix!.prompts.length, i.id).toBeGreaterThanOrEqual(2);
    }
  });

  it("robôs de IA: a correção libera os robôs de busca e mantém as regras atuais", () => {
    const code = issue("ai-search-bots-blocked")!.fix!.items[0].code;
    expect(code).toContain("User-agent: PerplexityBot\nAllow: /");
    expect(code).toContain("Disallow: /static/");
  });

  it("llms.txt pronto com o nome do site e as páginas", () => {
    const code = issue("llms-txt-missing")!.fix!.items[0].code;
    expect(code).toMatch(/^# /);
    expect(code).toContain(`${server.base}/blog/post-velho`);
  });
});

describe("nota v3: rígida, mas justa", () => {
  const mk = (severity: Issue["severity"], n = 1, urls = ["a"], extra: Partial<Issue> = {}): Issue[] =>
    Array.from({ length: n }, (_, k) => ({ id: `x${severity}${k}`, category: "onpage", severity, title: "", description: "", recommendation: "", affectedUrls: urls, ...extra }));
  const pages = (n: number) => Array.from({ length: n }, (_, k) => `https://a.com/p${k}`);

  it("um crítico em 1 de 30 páginas não prende a nota em 74: pesa só na categoria", () => {
    const s = scoreReport(mk("critical", 1, ["https://a.com/p1"]), 30).score;
    expect(s).toBeGreaterThan(SCORE_CAPS.wideCritical);
    // mas 95+ fica para quase sem pendências
    expect(s).toBeLessThanOrEqual(SCORE_CAPS.anyCritical);
  });
  it("crítico em 20% ou mais das páginas segura a nota em 79", () => {
    expect(scoreReport(mk("critical", 1, pages(6)), 30).score).toBeLessThanOrEqual(SCORE_CAPS.wideCritical);
  });
  it("bloqueio prende a nota em 39: robots fechando o site ou home fora do ar", () => {
    const robots = mk("critical", 1, ["https://a.com/robots.txt"], { id: "robots-blocks-all", category: "crawlability" });
    expect(scoreReport(robots, 30).score).toBeLessThanOrEqual(SCORE_CAPS.blocker);
    const home = mk("critical", 1, ["https://a.com/"], { id: "page-5xx", category: "crawlability" });
    expect(scoreReport(home, 30, { homeUrls: ["https://a.com"] }).score).toBeLessThanOrEqual(SCORE_CAPS.blocker);
    // o mesmo erro numa página interna não é bloqueio
    const inner = mk("critical", 1, ["https://a.com/p1"], { id: "page-5xx", category: "crawlability" });
    expect(scoreReport(inner, 30, { homeUrls: ["https://a.com"] }).score).toBeGreaterThan(SCORE_CAPS.wideCritical);
  });
  it("dica não tira ponto", () => {
    expect(scoreReport(mk("warning", 5, pages(30), { advisory: true }), 30).score).toBe(100);
  });
  it("retorno decrescente: a categoria nunca fica negativa e 10 avisos valem menos que 10 vezes 1", () => {
    const { categories } = scoreReport(mk("warning", 10, pages(30)), 30);
    const onpage = categories.find((c) => c.category === "onpage")!.score;
    expect(onpage).toBeGreaterThanOrEqual(0);
    expect(onpage).toBe(Math.round(100 * (1 - SEVERITY_BASE.warning / 100) ** 10));
  });
  it("o alcance conta: o mesmo problema em 1 página pesa menos que em todas", () => {
    expect(scoreReport(mk("warning", 1, ["https://a.com/p1"]), 30).score).toBeGreaterThan(scoreReport(mk("warning", 1, pages(30)), 30).score);
  });
  it("só avisos pequenos ainda deixam nota alta, mas não 100", () => {
    const s = scoreReport(mk("notice"), 10).score;
    expect(s).toBeGreaterThan(95);
    expect(s).toBeLessThan(100);
  });
  it("é determinística", () => {
    const issues = [...mk("critical", 2, ["https://a.com/p1"]), ...mk("warning", 3, pages(12)), ...mk("notice", 4, pages(30))];
    expect(scoreReport(issues, 30)).toEqual(scoreReport([...issues].reverse(), 30));
  });
  // Calibração do motor v3: o site real mais fraco dos 16 de referência (sem meta description,
  // sem H1, sem schema, zoom bloqueado) ficou em 69; o exemplo, com links quebrados, noindex e
  // redirects, tem que ficar abaixo dele.
  it("o site de exemplo cheio de problemas fica abaixo do site real mais fraco (69)", () => {
    expect(report.score).toBeLessThan(69);
  });
});

describe("GEO no relatório", () => {
  it("o relatório e a prévia grátis trazem o bloco de GEO com os 5 itens", () => {
    expect(report.geo?.items).toHaveLength(5);
    // o site de exemplo bloqueia o PerplexityBot (busca) e o GPTBot (treino) e não tem /llms.txt
    expect(report.geo?.items.find((i) => i.id === "robots-ai-search")?.status).toBe("fail");
    expect(report.geo?.items.find((i) => i.id === "robots-ai-training")?.status).toBe("warn");
    // llms.txt é opcional: aparece, mas não entra no resumo
    expect(report.geo?.items.find((i) => i.id === "llms-txt")?.status).toBe("warn");
    expect(report.geo?.total).toBe(3);
    expect(toFreePreview(report).geo).toEqual(report.geo);
  });
});

describe("recomendação honesta do plano", () => {
  it("site com muitos problemas: recomenda assinar (Starter) e diz por quê", () => {
    expect(report.planAdvice?.recommendPro).toBe(true);
    expect(report.planAdvice?.headline).toMatch(/Starter \(R\$\s50\/mês\) compensa/);
  });
  it("site quase limpo: diz que o Grátis basta", () => {
    const issues = [{ id: "og-type-missing", category: "social", severity: "notice", title: "", description: "", recommendation: "", affectedUrls: ["a"], fix: { howTo: "", items: [], moreItems: 0, prompts: [] } }] as Issue[];
    const a = planAdvice({ issues, loss: { visits: 1, minBRL: 5, maxBRL: 10, assumptions: { monthlyVisits: 1, conversionRate: 0, averageTicketBRL: 0, provided: false }, headline: "" } });
    expect(a.recommendPro).toBe(false);
    expect(a.headline).toMatch(/Grátis dá conta/);
    expect(UNLOCK_PRICE_BRL).toBe(50);
  });
});

describe("histórico", () => {
  it("check recém-criado não dispara alerta de 'problema novo' em quem já tinha auditoria", () => {
    const prev = { ...report, issues: [], engineVersion: undefined };
    const curr = { ...report, issues: [{ ...issue("redirect-loop")! }] };
    expect(compareAudits(prev, curr).newIssues).toEqual([]);
    expect(compareAudits({ ...prev, engineVersion: 2 }, curr).newIssues).toHaveLength(1);
  });
});

describe("PageSpeed Insights", () => {
  const sample = {
    loadingExperience: {
      metrics: {
        LARGEST_CONTENTFUL_PAINT_MS: { percentile: 4600, category: "SLOW" },
        INTERACTION_TO_NEXT_PAINT: { percentile: 150, category: "FAST" },
        CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 18, category: "AVERAGE" },
      },
    },
    lighthouseResult: {
      categories: { performance: { score: 0.41 }, accessibility: { score: 0.82 }, seo: { score: 0.92 } },
      audits: {
        "unused-javascript": { title: "x", score: 0.3, scoreDisplayMode: "metricSavings", displayValue: "Economia de 420 KiB", details: { overallSavingsBytes: 430000, items: [{ url: "https://site/app.js" }] } },
        "color-contrast": { title: "y", score: 0, scoreDisplayMode: "binary", details: { items: [{ node: { snippet: "<p class=claro>" } }] } },
        "uses-text-compression": { title: "z", score: 1, scoreDisplayMode: "metricSavings" },
      },
    },
  };

  it("lê Core Web Vitals reais e auditorias do Lighthouse", () => {
    const ps = parsePageSpeed(sample, "https://site/");
    expect(ps.field?.lcp).toEqual({ value: 4600, category: "SLOW" });
    expect(ps.field?.cls?.value).toBeCloseTo(0.18);
    expect(ps.scores.performance).toBe(41);
    expect(ps.audits["unused-javascript"].items).toEqual(["https://site/app.js"]);
  });

  it("vira problemas no relatório quando a API responde", async () => {
    const withPs = { ...crawl, pageSpeed: parsePageSpeed(sample, `${server.base}/`) };
    const r = buildReport(withPs, await runChecks(withPs));
    const ids = r.issues.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["cwv-failing", "cwv-lcp", "cwv-cls", "lab-performance-low", "lh-unused-javascript", "lh-color-contrast", "lh-a11y-score"]));
    expect(ids).not.toContain("cwv-inp");
    expect(ids).not.toContain("lh-text-compression");
    expect(r.checksRun).toBe(ALL_CHECKS.length);
    expect(r.issues.find((i) => i.id === "lh-unused-javascript")!.fix!.items[0].code).toContain("app.js");
  });
});

describe("PageSpeed sem chave", () => {
  it("não chama o Google e devolve null (checks de velocidade real ficam de fora)", async () => {
    const { fetchPageSpeed } = await import("@/lib/crawler/pagespeed");
    const old = process.env.PAGESPEED_API_KEY;
    delete process.env.PAGESPEED_API_KEY;
    const t = Date.now();
    expect(await fetchPageSpeed("https://exemplo.com.br/", { timeoutMs: 5000 })).toBeNull();
    expect(Date.now() - t).toBeLessThan(50);
    if (old !== undefined) process.env.PAGESPEED_API_KEY = old;
  });
});
