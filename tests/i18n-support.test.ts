import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditErrorResponse, AuditTimeoutError } from "@/lib/audit-errors";
import {
  type AccessErrorCode,
  SiteAccessError,
  accessErrorText,
  explainAccessError,
  technicalText,
} from "@/lib/crawler/access-error";
import { crawlSite } from "@/lib/crawler/crawler";
import { buildAlertEmail } from "@/lib/email";
import type { AuditComparison } from "@/lib/history/compare";
import { estimateLoss } from "@/lib/loss";
import { planAdvice } from "@/lib/plan-advice";
import { buildGeo } from "@/lib/geo";
import { categoryLabel, scoreLabel, severityLabel } from "@/lib/report-meta";
import type { Category, Issue, Severity } from "@/lib/report-types";
import { startFixtureServer } from "./fixture-server";

const PT = /[ãõçáéíóúâêôà]|\b(página|não|seu|sua|para|com|sem|uma)\b/i;

/** Tira o que vem do site analisado (textos entre aspas, URLs, domínios) antes de procurar português. */
const ours = (s: string) =>
  s
    .replace(/"[^"]*"/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\b[\w-]+\.(com|br|txt|xml)\b/g, "");

const expectEnglish = (s: string, ctx: string) => expect(ours(s), ctx).not.toMatch(PT);

const issue = (id: string, severity: Severity, n = 1, category: Category = "onpage", fix = false): Issue => ({
  id,
  category,
  severity,
  title: `Issue ${id}`,
  description: "",
  recommendation: "",
  affectedUrls: Array.from({ length: n }, (_, i) => `https://a.com/${i}`),
  ...(fix ? { fix: { howTo: "", items: [], moreItems: 0, prompts: [] } } : {}),
});

describe("GEO block in English", () => {
  let server: Awaited<ReturnType<typeof startFixtureServer>>;
  let spa: http.Server;
  let spaBase = "";
  const geos: { en: ReturnType<typeof buildGeo>; pt: ReturnType<typeof buildGeo> }[] = [];

  beforeAll(async () => {
    server = await startFixtureServer();
    spa = http.createServer((req, res) => {
      if (req.url === "/robots.txt") {
        res.writeHead(200, { "content-type": "text/plain" });
        return res.end("User-agent: GPTBot\nDisallow: /\nUser-agent: ClaudeBot\nDisallow: /\n");
      }
      if (req.url === "/") {
        res.writeHead(200, { "content-type": "text/html" });
        return res.end('<!doctype html><html><head><title>App</title><script type="application/ld+json">{bad</script></head><body><div id="root"></div></body></html>');
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((r) => spa.listen(0, "127.0.0.1", r));
    spaBase = `http://127.0.0.1:${(spa.address() as AddressInfo).port}`;

    for (const url of [server.base, `${spaBase}/`]) {
      const crawl = await crawlSite(url, { allowPrivateHosts: true, timeoutMs: 3000, maxPages: 5, pageSpeed: false });
      geos.push({ en: buildGeo(crawl, "en"), pt: buildGeo(crawl) });
    }
  });
  afterAll(() => {
    server.close();
    spa.close();
  });

  it("labels and details have no Portuguese", () => {
    for (const { en } of geos) {
      expect(en.items.length).toBe(5);
      for (const i of en.items) {
        expectEnglish(i.label, `${i.id} label`);
        expectEnglish(i.detail, `${i.id} detail: ${i.detail}`);
      }
    }
  });

  it("ids, status and score match the Portuguese block", () => {
    for (const { en, pt } of geos) {
      expect(en.items.map((i) => [i.id, i.status])).toEqual(pt.items.map((i) => [i.id, i.status]));
      expect(en.score).toBe(pt.score);
    }
    // o padrão continua em português
    const llms = (g: (typeof geos)[number]["pt"]) => g.items.find((i) => i.id === "llms-txt")!;
    expect(llms(geos[0].pt).label).toBe("Arquivo /llms.txt (opcional)");
    expect(llms(geos[0].en).label).toBe("/llms.txt file (optional)");
    // o app de exemplo bloqueia GPTBot e ClaudeBot (treino) e chega vazio no HTML
    expect(geos[1].en.items.find((i) => i.id === "robots-ai-training")?.status).toBe("warn");
    expect(geos[1].en.items.find((i) => i.id === "js-content")?.status).toBe("fail");
  });
});

describe("access errors in English", () => {
  const codes: AccessErrorCode[] = [
    "timeout", "dns", "refused", "reset", "tls", "redirect_loop", "private_host",
    "blocked", "auth_required", "not_found", "client_error", "server_error", "not_html", "unreachable",
  ];

  it.each(codes)("%s has an English title, message and hint", (code) => {
    const err = new SiteAccessError(code, "HTTP 500");
    const en = explainAccessError(err, "en");
    for (const [k, v] of Object.entries(en)) {
      expect(v.length, `${code}.${k}`).toBeGreaterThan(10);
      expectEnglish(v, `${code}.${k}`);
    }
    expect(en.title).toBe(accessErrorText(code, "en").title);
    // o erro em si continua em português
    expect(explainAccessError(err)).toEqual({ error: err.message, title: err.title, hint: err.hint });
    expect(err.title).toBe(accessErrorText(code).title);
  });

  it("toJSON('en') keeps code and translates the technical reason", () => {
    const err = new SiteAccessError("blocked", "HTTP 403 (servidor: cloudflare), página de desafio anti-robô");
    const json = err.toJSON("en");
    expect(json.code).toBe("blocked");
    expect(json.technical).toBe("HTTP 403 (server: cloudflare), bot challenge page");
    expect(json.hint).toMatch(/Googlebot/);
    expect(err.toJSON().technical).toBe("HTTP 403 (servidor: cloudflare), página de desafio anti-robô");
    expect(technicalText("a análise passou de 25 s", "en")).toBe("the check took longer than 25 s");
    expect(technicalText("erro de rede: x", "en")).toBe("network error: x");
  });
});

describe("auditErrorResponse in English", () => {
  it("site problem: same status and code, English text", async () => {
    const res = auditErrorResponse(new SiteAccessError("dns", "ENOTFOUND"), "test", "en");
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.code).toBe("dns");
    for (const k of ["error", "title", "hint"]) expectEnglish(body[k], k);
  });

  it("timeout keeps 504", async () => {
    const res = auditErrorResponse(new AuditTimeoutError(25), "test", "en");
    expect(res.status).toBe(504);
    const body = await res.json();
    expect(body.technical).toBe("the check took longer than 25 s");
    expectEnglish(body.title, "title");
  });

  it("internal failure keeps 503 / internal; Portuguese is the default", async () => {
    const orig = console.error;
    console.error = () => {};
    try {
      const en = auditErrorResponse(new Error("boom"), "test", "en");
      expect(en.status).toBe(503);
      const body = await en.json();
      expect(body.code).toBe("internal");
      for (const k of ["error", "title", "hint"]) expectEnglish(body[k], k);
      const pt = await auditErrorResponse(new Error("boom"), "test").json();
      expect(pt.title).toBe("Não conseguimos concluir a análise");
    } finally {
      console.error = orig;
    }
  });
});

describe("alert email in English", () => {
  const comparison: AuditComparison = {
    previousScore: 82,
    currentScore: 70,
    scoreDelta: -12,
    newIssues: [issue("x", "critical", 1), issue("ai-search-bots-blocked", "warning", 3, "ai-search")],
    resolvedIssues: [issue("y", "notice")],
    worsenedIssues: [{ issue: issue("z", "warning", 4), previousCount: 2 }],
    aiRegressions: [issue("ai-search-bots-blocked", "warning", 3, "ai-search")],
  };

  it("subject, text and HTML are in English, with the AI section", () => {
    const e = buildAlertEmail({ siteUrl: "https://shop.example.com/", comparison, historyUrl: "https://hedoseo.com/en/dashboard", lang: "en" });
    expect(e.subject).toBe("shop.example.com: 1 new critical problem");
    expect(e.text).toContain("Weekly re-audit of shop.example.com");
    expect(e.text).toContain("Visibility in AI tools (ChatGPT, Perplexity, Gemini) got worse:");
    expect(e.text).toContain("- [warning] Issue ai-search-bots-blocked (3 pages)");
    expect(e.text).toContain("- [critical] Issue x (1 page)");
    expect(e.html).toContain("Visibility in AI tools got worse");
    expect(e.html).toContain("Got worse");
    expectEnglish(e.subject, "subject");
    expectEnglish(e.text, "text");
    expectEnglish(e.html.replace(/<[^>]+>/g, " "), "html");
  });

  it("AI-only and score-drop subjects", () => {
    const ai = buildAlertEmail({ siteUrl: "https://a.com", comparison: { ...comparison, newIssues: [] }, historyUrl: "https://h", lang: "en" });
    expect(ai.subject).toBe("a.com: a change on your site is keeping ChatGPT and Perplexity from citing you");
    const drop = buildAlertEmail({ siteUrl: "https://a.com", comparison: { ...comparison, newIssues: [], aiRegressions: [] }, historyUrl: "https://h", lang: "en" });
    expect(drop.subject).toBe("a.com: SEO score dropped to 70 (-12)");
    const pt = buildAlertEmail({ siteUrl: "https://a.com", comparison, historyUrl: "https://h" });
    expect(pt.text).toContain("Reauditoria semanal de a.com");
  });
});

describe("loss estimate and plan advice in English", () => {
  const biz = { monthlyVisits: 12000, conversionRate: 0.015, averageTicketBRL: 150 };
  const issues = [
    issue("robots-blocks-all", "critical", 1, "crawlability", true),
    issue("noindex", "critical", 10, "indexability", true),
    ...["a", "b", "c", "d"].map((id) => issue(id, "warning", 3, "onpage", true)),
  ];

  it("loss headline uses English wording, US number formatting and dollars", () => {
    const total = estimateLoss(issues, 10, biz, "en").total!;
    expect(total.headline).toMatch(/^Estimate: these problems may be costing you between \$[\d,]+ and \$[\d,]+ a month/);
    expect(total.headline).not.toContain("R$");
    expect(total.headline).toContain("12,000 visits a month");
    expect(total.headline).toContain("Calculated with your numbers");
    expectEnglish(total.headline, "headline");
    // sem os números do usuário não há valor em reais (opção A)
    expect(estimateLoss(issues, 10, {}, "en").total).toBeUndefined();
    expect(estimateLoss([], 10, biz, "en").total!.headline).toBe("We didn't find any problems that are costing your site visits.");
    // padrão: português
    expect(estimateLoss(issues, 10, biz).total!.headline).toMatch(/^Estimativa: /);
  });

  it("plan advice headline and reasons in English", () => {
    const loss = estimateLoss(issues, 10, biz, "en").total;
    const pro = planAdvice({ issues, loss }, "en");
    expect(pro.recommendPro).toBe(true);
    expect(pro.headline).toMatch(/^For this site, the Starter plan \(\$9\/mo\) is worth it: /);
    for (const r of pro.reasons) expectEnglish(r, r);
    expectEnglish(pro.headline, "pro headline");

    const free = planAdvice({ issues: [issue("a", "warning", 1, "onpage", true)] }, "en");
    expect(free.recommendPro).toBe(false);
    expect(free.headline).toMatch(/^For this site, the Free plan is enough/);
    expectEnglish(free.headline, "free headline");
    expect(planAdvice({ issues: [] }, "en").headline).toMatch(/didn't find anything important/);
    expect(planAdvice({ issues: [] }).headline).toMatch(/^Para este site/);
  });
});

describe("report labels in English", () => {
  it("category, severity and score labels", () => {
    expect(categoryLabel("ai-search", "en")).toBe("AI search");
    expect(categoryLabel("ai-search")).toBe("Busca com IA");
    expect(severityLabel("warning", "en")).toBe("Warning");
    expect(severityLabel("warning")).toBe("Atenção");
    // faixas da nota v3: 90 Excelente, 75 Bom, 50 Precisa melhorar (rótulo e cor da mesma tabela)
    expect(scoreLabel(77, "en")).toBe("Good");
    expect(scoreLabel(77)).toBe("Bom");
    expect(scoreLabel(72)).toBe("Precisa melhorar");
  });
});
