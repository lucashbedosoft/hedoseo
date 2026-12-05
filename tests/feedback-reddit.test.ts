/**
 * Feedback do r/WebsiteSEO: ordenar pelo alcance (correção de template primeiro) e mostrar a prova
 * de cada problema (URL + resposta HTTP) para repassar ao dev.
 */
import { describe, expect, it } from "vitest";
import { buildReport, byPriority, evidenceFor } from "@/lib/audit";
import { parsePage } from "@/lib/crawler/parse";
import { parseRobots } from "@/lib/crawler/robots";
import type { CrawlResult, FetchResult, PageData } from "@/lib/crawler/types";
import { isTemplateIssue } from "@/lib/report-meta";
import type { Issue, Severity } from "@/lib/report-types";

const ORIGIN = "https://site.com.br";

function page(path: string, f: Partial<FetchResult> = {}): PageData {
  const url = `${ORIGIN}${path}`;
  const body = "<!doctype html><html><head><title>Oi</title></head><body><h1>Oi</h1></body></html>";
  return parsePage(
    { url, finalUrl: url, status: 200, redirectChain: [], headers: { "content-type": "text/html" }, body, bytes: body.length, ttfbMs: 50, totalMs: 100, ...f },
    ORIGIN,
    1,
  );
}

function crawlOf(pages: PageData[]): CrawlResult {
  return {
    startUrl: `${ORIGIN}/`,
    origin: ORIGIN,
    pages,
    robots: parseRobots(`${ORIGIN}/robots.txt`, 404, "", "Hedoseo-Bot"),
    sitemap: { sources: [], urls: [] },
    linkStatus: new Map([[`${ORIGIN}/sumiu`, { status: 404 }]]),
    inlinks: new Map(),
    blockedByRobots: [],
    durationMs: 0,
  };
}

const urls = (n: number) => Array.from({ length: n }, (_, i) => `${ORIGIN}/p${i}`);
const issue = (id: string, severity: Severity, n: number, extra: Partial<Issue> = {}): Issue => ({
  id,
  category: "crawlability",
  severity,
  title: id,
  description: "",
  recommendation: "",
  affectedUrls: urls(n),
  ...extra,
});

describe("ordem por alcance (correção de template)", () => {
  it("template = metade ou mais das páginas HTML e pelo menos 5", () => {
    expect(isTemplateIssue(5, 10)).toBe(true);
    expect(isTemplateIssue(4, 10)).toBe(false);
    expect(isTemplateIssue(4, 4)).toBe(false);
    expect(isTemplateIssue(5, 0)).toBe(false);
  });

  it("template sobe acima de pontuais um nível mais graves, mas não de template mais grave", () => {
    const pontualCritico = issue("pontual-critico", "critical", 1);
    const templateAviso = issue("template-aviso", "warning", 8);
    const templateCritico = issue("template-critico", "critical", 9);
    const templateNota = issue("template-nota", "notice", 10);
    const pontualAviso = issue("pontual-aviso", "warning", 2);
    const dica = issue("dica", "critical", 10, { advisory: true });
    const all = [dica, pontualAviso, templateNota, pontualCritico, templateAviso, templateCritico];
    const order = [...all].sort((a, b) => byPriority(a, b, 10)).map((i) => i.id);
    expect(order).toEqual(["template-critico", "template-aviso", "pontual-critico", "template-nota", "pontual-aviso", "dica"]);
    // Sem o total de páginas, a ordem volta a ser só por gravidade
    expect([...all].sort((a, b) => byPriority(a, b))[0].id).toBe("template-critico");
    expect([...all].sort((a, b) => byPriority(a, b)).map((i) => i.id).indexOf("pontual-critico")).toBe(1);
  });

  it("buildReport ordena com o template sem mudar a nota", () => {
    const crawl = crawlOf(urls(10).map((u) => page(u.slice(ORIGIN.length))));
    const raw = [issue("pontual-critico", "critical", 1), issue("template-aviso", "warning", 8)];
    const report = buildReport(crawl, raw);
    expect(report.issues.map((i) => i.id)).toEqual(["template-aviso", "pontual-critico"]);
    expect(report.score).toBe(buildReport(crawl, [...raw].reverse()).score);
  });
});

describe("prova de cada problema (URL + resposta)", () => {
  const crawl = crawlOf([
    page("/"),
    page("/velha", { status: 200, finalUrl: `${ORIGIN}/nova`, redirectChain: [{ url: `${ORIGIN}/velha`, status: 302 }] }),
    page("/oculta", { headers: { "content-type": "text/html", "x-robots-tag": "noindex" } }),
    page("/erro", { status: 404 }),
  ]);
  const one = (id: string, path: string) => issue(id, "warning", 0, { affectedUrls: [`${ORIGIN}${path}`] });

  it("status para página com erro e para link quebrado", () => {
    expect(evidenceFor(one("page-4xx", "/erro"), crawl)).toEqual({ url: `${ORIGIN}/erro`, status: 404 });
    expect(evidenceFor(one("broken-internal-links", "/sumiu"), crawl)).toEqual({ url: `${ORIGIN}/sumiu`, status: 404 });
  });

  it("Location do redirecionamento", () => {
    expect(evidenceFor(one("temporary-redirect", "/velha"), crawl)).toEqual({
      url: `${ORIGIN}/velha`,
      status: 302,
      header: "location",
      value: `${ORIGIN}/nova`,
    });
  });

  it("header lido da resposta, e header ausente só nos checks de falta", () => {
    expect(evidenceFor(one("noindex", "/oculta"), crawl)).toMatchObject({ header: "x-robots-tag", value: "noindex" });
    expect(evidenceFor(one("noindex", "/"), crawl)).toEqual({ url: `${ORIGIN}/`, status: 200 });
    expect(evidenceFor(one("no-hsts", "/"), crawl)).toEqual({ url: `${ORIGIN}/`, status: 200, header: "strict-transport-security" });
  });

  it("checks de HTML ficam sem prova, e buildReport anexa a prova", () => {
    expect(evidenceFor(one("title-missing", "/"), crawl)).toBeUndefined();
    const report = buildReport(crawl, [one("page-4xx", "/erro")]);
    expect(report.issues[0].evidence).toEqual({ url: `${ORIGIN}/erro`, status: 404 });
  });
});
