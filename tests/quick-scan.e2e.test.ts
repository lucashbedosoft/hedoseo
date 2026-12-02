import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SiteAccessError, classifyNetworkError, startPageError } from "@/lib/crawler/access-error";
import { crawlSite } from "@/lib/crawler/crawler";
import type { FetchResult } from "@/lib/crawler/types";
import { buildChecklist, quickAudit } from "@/lib/quick-scan";
import type { FreeAuditPreview } from "@/lib/report-types";
import { startFixtureServer } from "./fixture-server";

const res = (o: Partial<FetchResult>): FetchResult => ({
  url: "https://ex.com/",
  finalUrl: "https://ex.com/",
  status: 200,
  redirectChain: [],
  headers: { "content-type": "text/html" },
  body: "<html></html>",
  bytes: 13,
  ttfbMs: 100,
  totalMs: 120,
  ...o,
});

describe("classificação de falhas ao abrir o site", () => {
  it.each([
    ["TIMEOUT", "timeout"],
    ["UND_ERR_CONNECT_TIMEOUT", "timeout"],
    ["ENOTFOUND", "dns"],
    ["ECONNREFUSED", "refused"],
    ["ECONNRESET", "reset"],
    ["CERT_HAS_EXPIRED", "tls"],
    ["ERR_TLS_CERT_ALTNAME_INVALID", "tls"],
    ["DEPTH_ZERO_SELF_SIGNED_CERT", "tls"],
    ["REDIRECT_LOOP", "redirect_loop"],
    ["PRIVATE_HOST", "private_host"],
    ["QUALQUER", "unreachable"],
  ])("erro de rede %s -> %s", (code, expected) => {
    expect(classifyNetworkError(code)).toBe(expected);
  });

  it("reconhece bloqueio de firewall e desafio anti-robô", () => {
    expect(startPageError(res({ status: 403, headers: { server: "cloudflare" } }))?.code).toBe("blocked");
    expect(startPageError(res({ status: 429 }))?.code).toBe("blocked");
    expect(startPageError(res({ status: 503, body: "<title>Just a moment...</title>" }))?.code).toBe("blocked");
    expect(startPageError(res({ status: 200, headers: { "cf-mitigated": "challenge", "content-type": "text/html" } }))?.code).toBe("blocked");
  });

  it("separa erro do servidor, 404, login e arquivo que não é página", () => {
    expect(startPageError(res({ status: 503 }))?.code).toBe("server_error");
    expect(startPageError(res({ status: 500 }))?.code).toBe("server_error");
    expect(startPageError(res({ status: 404 }))?.code).toBe("not_found");
    expect(startPageError(res({ status: 401 }))?.code).toBe("auth_required");
    expect(startPageError(res({ headers: { "content-type": "application/pdf" } }))?.code).toBe("not_html");
    expect(startPageError(res({}))).toBeNull();
  });

  it("a resposta da API traz título, explicação, dica e o motivo técnico, sem stack", () => {
    const err = startPageError(res({ status: 403, headers: { server: "cloudflare" } }))!;
    const json = err.toJSON();
    expect(json).toMatchObject({ code: "blocked", technical: expect.stringContaining("403") });
    expect(json.title.length).toBeGreaterThan(10);
    expect(json.hint).toMatch(/Googlebot/);
    expect(JSON.stringify(json)).not.toMatch(/at \w+ \(/);
  });
});

describe("análise rápida no site de exemplo", () => {
  let server: Awaited<ReturnType<typeof startFixtureServer>>;
  let preview: FreeAuditPreview;

  beforeAll(async () => {
    server = await startFixtureServer();
    preview = await quickAudit(server.base, { allowPrivateHosts: true, timeoutMs: 3000 });
  });
  afterAll(() => server.close());

  const check = (id: string) => preview.checklist?.find((c) => c.id === id);

  it("devolve nota, problemas e o checklist da home em poucos segundos", () => {
    expect(preview.score).toBeGreaterThanOrEqual(0);
    expect(preview.pagesCrawled).toBeLessThanOrEqual(6);
    expect(preview.topIssues.length).toBeGreaterThan(0);
    expect(preview.durationMs).toBeLessThan(12_000);
  });

  it("checa os itens pedidos: title, description, H1-H3, canonical, OG, robots, sitemap, tempo, JSON-LD e IA", () => {
    for (const id of ["title", "meta-description", "h1", "headings", "canonical", "open-graph", "robots", "sitemap", "response-time", "json-ld", "ai-bots", "no-js"]) {
      expect(check(id), id).toBeDefined();
    }
    expect(check("h1")?.status).toBe("pass");
    expect(check("canonical")?.status).toBe("pass");
    expect(check("open-graph")?.status).toBe("fail");
    expect(check("sitemap")?.status).toBe("fail");
    expect(check("robots")?.status).toBe("pass");
    expect(check("https")?.status).toBe("fail");
    expect(check("json-ld")).toMatchObject({ group: "ai", status: "pass" });
    expect(check("json-ld")?.found).toContain("Organization");
  });

  it("cada item explica o que achou e o impacto", () => {
    for (const c of preview.checklist!) {
      expect(c.found.length, c.id).toBeGreaterThan(3);
      expect(c.impact.length, c.id).toBeGreaterThan(10);
    }
  });
});

describe("site que bloqueia ou cai", () => {
  let base = "";
  let srv: http.Server;
  beforeAll(async () => {
    srv = http.createServer((req, res) => {
      if (req.url === "/robots.txt") {
        res.writeHead(200, { "content-type": "text/plain" });
        return res.end("User-agent: GPTBot\nDisallow: /\nUser-agent: PerplexityBot\nDisallow: /\n");
      }
      if (req.url?.startsWith("/cf")) {
        res.writeHead(403, { "content-type": "text/html", server: "cloudflare", "cf-mitigated": "challenge" });
        return res.end("<title>Just a moment...</title>");
      }
      if (req.url?.startsWith("/quebrado")) {
        res.writeHead(500, { "content-type": "text/html" });
        return res.end("erro");
      }
      if (req.url?.startsWith("/spa")) {
        res.writeHead(200, { "content-type": "text/html" });
        return res.end('<!doctype html><html><head><title>App</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  });
  afterAll(() => srv.close());

  it("Cloudflare com desafio vira erro 'blocked' explicado, não uma nota falsa", async () => {
    const err = await crawlSite(`${base}/cf`, { allowPrivateHosts: true, timeoutMs: 2000 }).catch((e) => e);
    expect(err).toBeInstanceOf(SiteAccessError);
    expect(err.code).toBe("blocked");
  });

  it("servidor com erro 500 vira 'server_error'", async () => {
    const err = await crawlSite(`${base}/quebrado`, { allowPrivateHosts: true, timeoutMs: 2000 }).catch((e) => e);
    expect(err.code).toBe("server_error");
  });

  it("porta fechada vira 'refused'", async () => {
    // porta que estava livre e foi fechada (a 9 e outras são proibidas pelo próprio fetch)
    const tmp = http.createServer();
    await new Promise<void>((r) => tmp.listen(0, "127.0.0.1", r));
    const port = (tmp.address() as AddressInfo).port;
    await new Promise((r) => tmp.close(r));
    const err = await crawlSite(`http://127.0.0.1:${port}/`, { allowPrivateHosts: true, timeoutMs: 2000 }).catch((e) => e);
    expect(err).toBeInstanceOf(SiteAccessError);
    expect(err.code).toBe("refused");
  });

  it("site montado só por JavaScript e robôs de IA bloqueados aparecem no checklist de IA", async () => {
    const crawl = await crawlSite(`${base}/spa`, { allowPrivateHosts: true, timeoutMs: 2000, maxPages: 1, pageSpeed: false, probes: false });
    const list = buildChecklist(crawl);
    expect(list.find((c) => c.id === "no-js")?.status).toBe("fail");
    const bots = list.find((c) => c.id === "ai-bots");
    expect(bots?.status).toBe("fail");
    expect(bots?.found).toContain("PerplexityBot");
  });
});
