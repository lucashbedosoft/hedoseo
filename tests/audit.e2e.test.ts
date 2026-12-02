import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildReport, runChecks } from "@/lib/audit";
import { crawlSite } from "@/lib/crawler/crawler";
import { CATEGORIES, type AuditReport } from "@/lib/report-types";
import { startFixtureServer } from "./fixture-server";

let server: Awaited<ReturnType<typeof startFixtureServer>>;
let report: AuditReport;

beforeAll(async () => {
  server = await startFixtureServer();
  const crawl = await crawlSite(server.base, { allowPrivateHosts: true, timeoutMs: 3000 });
  report = buildReport(crawl, await runChecks(crawl));
});
afterAll(() => server.close());

const issue = (id: string) => report.issues.find((i) => i.id === id);

describe("auditoria ponta a ponta no site de exemplo", () => {
  it("rastreia as páginas internas e respeita o robots.txt", () => {
    expect(report.pagesCrawled).toBeGreaterThanOrEqual(3);
    expect(issue("blocked-by-robots")?.affectedUrls).toEqual([`${server.base}/privado/x`]);
  });

  it.each([
    ["page-4xx", "/nao-existe"],
    ["redirect-chain", "/antigo"],
    ["temporary-redirect", "/antigo"],
    ["structured-data-invalid", "/sobre"],
    ["noindex", "/produtos"],
    ["h1-multiple", "/produtos"],
    ["heading-level-skip", "/sobre"],
    ["title-duplicate", "/ofertas"],
    ["img-missing-alt", "/"],
    ["not-https", "/"],
    ["meta-description-missing", "/sobre"],
  ])("detecta %s em %s", (id, path) => {
    expect(issue(id)?.affectedUrls).toContain(`${server.base}${path}`);
  });

  it("não acusa duplicado em página com noindex nem em URL que redireciona para a mesma página", () => {
    const dup = issue("title-duplicate")?.affectedUrls ?? [];
    expect(dup).not.toContain(`${server.base}/produtos`);
    expect(dup).not.toContain(`${server.base}/sobre`);
    expect(issue("canonical-missing")?.affectedUrls ?? []).not.toContain(`${server.base}/produtos`);
  });

  it("detecta sitemap ausente", () => {
    expect(issue("sitemap-missing")).toBeDefined();
    expect(issue("robots-no-sitemap")).toBeDefined();
  });

  it("não acusa falsos positivos óbvios", () => {
    expect(issue("viewport-missing")).toBeUndefined();
    expect(issue("html-lang-missing")).toBeUndefined();
    expect(issue("structured-data-no-organization")).toBeUndefined();
    expect(issue("robots-blocks-all")).toBeUndefined();
  });

  it("gera relatório no formato acordado com a UI", () => {
    expect(report.score).toBeGreaterThanOrEqual(0);
    expect(report.score).toBeLessThanOrEqual(100);
    expect(report.categories).toHaveLength(CATEGORIES.length);
    expect(report.checksRun).toBeGreaterThan(200);
    expect(report.issues[0].severity).toBe("critical");
    expect(() => new Date(report.scannedAt).toISOString()).not.toThrow();
  });
});
