import { describe, expect, it, vi } from "vitest";
import { evidenceFor } from "@/lib/audit";
import { ALL_CHECKS } from "@/lib/checks";
import { buildCompetitorComparison, completeCompetitorAudit } from "@/lib/competitor";
import { parsePage } from "@/lib/crawler/parse";
import type { CrawlResult, FetchResult } from "@/lib/crawler/types";
import { buildInternalLinkGraph } from "@/lib/link-graph";
import type { AuditReport } from "@/lib/report-types";

function makeFetch(url: string, body: string, headers: Record<string, string> = { "content-type": "text/html" }): FetchResult {
  return {
    url,
    finalUrl: url,
    status: 200,
    headers,
    body,
    bytes: Buffer.byteLength(body),
    ttfbMs: 20,
    totalMs: 25,
    redirectChain: [],
  };
}

describe("inline-media-bloat advisory check", () => {
  it("marca SVG grande ou imagem base64 como dica (advisory: true) sem tirar ponto", async () => {
    const bigSvg = `<svg>${"x".repeat(26_000)}</svg>`;
    const html = `<!doctype html><html lang="pt"><head><title>Teste</title></head><body>${bigSvg}</body></html>`;
    const page = parsePage(makeFetch("https://ex.com/", html), "https://ex.com", 0);
    const crawl: CrawlResult = {
      startUrl: "https://ex.com/",
      origin: "https://ex.com",
      pages: [page],
      linkStatus: new Map(),
      resources: new Map(),
      robots: { exists: true, status: 200, blocksAll: false, sitemaps: [], raw: "" } as never,
      sitemap: { urls: [], sitemaps: [] } as never,
      probes: {},
      blockedByRobots: [],
      inlinks: new Map(),
      durationMs: 50,
    };
    const check = ALL_CHECKS.find((c) => c.id === "inline-media-bloat")!;
    expect(check.advisory).toBe(true);
    const finding = await check.run({ crawl, htmlPages: [page], lang: "pt" });
    expect(finding.affectedUrls).toEqual(["https://ex.com/"]);
  });
});

describe("evidenceFor: HTML snippets e probes", () => {
  it("gera prova com snippet HTML e com resultado de probe", () => {
    const page = parsePage(makeFetch("https://ex.com/", "<!doctype html><html><head></head><body>Oi</body></html>"), "https://ex.com", 0);
    const crawl: CrawlResult = {
      startUrl: "https://ex.com/",
      origin: "https://ex.com",
      pages: [page],
      linkStatus: new Map(),
      resources: new Map(),
      robots: { exists: false, status: 404, blocksAll: false, sitemaps: [], raw: "" } as never,
      sitemap: { urls: [], sitemaps: [] } as never,
      probes: {
        notFound: { url: "https://ex.com/nao-existe", status: 200, finalUrl: "https://ex.com/nao-existe", redirects: 0 },
      },
      blockedByRobots: [],
      inlinks: new Map(),
      durationMs: 50,
    };
    const titleEv = evidenceFor(
      { id: "missing-title", category: "onpage", severity: "critical", title: "t", description: "d", affectedUrls: ["https://ex.com/"], recommendation: "r" },
      crawl,
    );
    expect(titleEv?.snippet).toContain("<title>");

    const probeEv = evidenceFor(
      { id: "fake-404", category: "crawlability", severity: "warning", title: "f", description: "d", affectedUrls: ["https://ex.com/nao-existe"], recommendation: "r" },
      crawl,
    );
    expect(probeEv?.status).toBe(200);
    expect(probeEv?.snippet).toContain("HTTP 200");
  });
});

describe("buildInternalLinkGraph & buildCompetitorComparison", () => {
  it("monta grafo de links internos e detecta página órfã", () => {
    const p0 = parsePage(makeFetch("https://ex.com/", '<html><body><a href="/a">A</a></body></html>'), "https://ex.com", 0);
    const p1 = parsePage(makeFetch("https://ex.com/a", "<html><body>A</body></html>"), "https://ex.com", 1);
    const pOrphan = parsePage(makeFetch("https://ex.com/orfa", "<html><body>Orfa</body></html>"), "https://ex.com", 2);
    const crawl: CrawlResult = {
      startUrl: "https://ex.com/",
      origin: "https://ex.com",
      pages: [p0, p1, pOrphan],
      linkStatus: new Map(),
      resources: new Map(),
      robots: { exists: true, status: 200, blocksAll: false, sitemaps: [], raw: "" } as never,
      sitemap: { urls: [], sitemaps: [] } as never,
      probes: {},
      blockedByRobots: [],
      inlinks: new Map(),
      durationMs: 50,
    };
    const graph = buildInternalLinkGraph(crawl)!;
    expect(graph.totalPages).toBe(3);
    expect(graph.orphanCount).toBe(1);
    expect(graph.edges.length).toBe(1);
  });

  it("compara dois relatórios e separa problemas exclusivos", () => {
    const base: AuditReport = {
      url: "https://a.com/",
      scannedAt: "2026-12-05T00:00:00Z",
      pagesCrawled: 10,
      score: 82,
      categories: [{ category: "onpage", score: 80 }],
      issues: [{ id: "missing-h1", category: "onpage", severity: "warning", title: "Sem H1", description: "d", affectedUrls: ["https://a.com/"], recommendation: "r" }],
    };
    const comp: AuditReport = {
      url: "https://b.com/",
      scannedAt: "2026-12-05T00:00:00Z",
      pagesCrawled: 12,
      score: 91,
      categories: [{ category: "onpage", score: 95 }],
      issues: [{ id: "no-hsts", category: "security", severity: "notice", title: "Sem HSTS", description: "d", affectedUrls: ["https://b.com/"], recommendation: "r" }],
    };
    const cmp = buildCompetitorComparison(base, comp);
    expect(cmp.score).toBe(91);
    expect(cmp.onlyYours.map((i) => i.id)).toEqual(["missing-h1"]);
    expect(cmp.onlyTheirs.map((i) => i.id)).toEqual(["no-hsts"]);
    expect(cmp.sharedCount).toBe(0);
  });
});

describe("competitor audit recovery", () => {
  const primary: AuditReport = {
    url: "https://example.com/",
    scannedAt: "2026-12-06T00:00:00Z",
    pagesCrawled: 10,
    score: 82,
    categories: [],
    issues: [],
  };

  it("delivers the primary report when the competitor cannot be crawled", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const report = await completeCompetitorAudit(Promise.resolve(primary), Promise.reject(new Error("unavailable")));
      expect(report).toEqual({ ...primary, competitorUnavailable: true });
    } finally {
      warn.mockRestore();
    }
  });

  it("still propagates failure when the primary audit fails", async () => {
    const error = new Error("primary unavailable");
    await expect(completeCompetitorAudit(Promise.reject(error), Promise.resolve(primary))).rejects.toBe(error);
  });
});
