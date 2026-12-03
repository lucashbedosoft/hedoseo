/**
 * Etapa 1, integração das frentes do motor v3: pedidos que uma frente deixou para outra
 * (scratchpad/integracao.md), cada um com o caso real que o motivou.
 */
import { describe, expect, it } from "vitest";
import { ALL_CHECKS } from "@/lib/checks";
import { toIssue } from "@/lib/checks/types";
import { parsePage } from "@/lib/crawler/parse";
import { parseRobots } from "@/lib/crawler/robots";
import type { CrawlResult, FetchResult, PageData } from "@/lib/crawler/types";
import { createFixContext, buildFix } from "@/lib/fixes";

const ORIGIN = "https://www.site.com";

function page(html: string, path = "/", fetch: Partial<FetchResult> = {}, depth = 0): PageData {
  const url = `${ORIGIN}${path}`;
  const body = /<html/i.test(html) ? html : `<!doctype html><html lang="pt-BR"><head><title>T</title></head><body>${html}</body></html>`;
  return parsePage(
    {
      url,
      finalUrl: url,
      status: 200,
      redirectChain: [],
      headers: { "content-type": "text/html; charset=utf-8" },
      body,
      bytes: Buffer.byteLength(body),
      ttfbMs: 10,
      totalMs: 20,
      ...fetch,
    },
    ORIGIN,
    depth,
  );
}

function crawl(pages: PageData[], extra: Partial<CrawlResult> = {}): CrawlResult {
  return {
    startUrl: `${ORIGIN}/`,
    origin: ORIGIN,
    pages,
    robots: { url: `${ORIGIN}/robots.txt`, status: 200, exists: true, body: "", sitemaps: [], rules: [] },
    sitemap: { sources: [], urls: [] },
    linkStatus: new Map(),
    inlinks: new Map(),
    blockedByRobots: [],
    durationMs: 1,
    ...extra,
  };
}

const check = (id: string) => {
  const c = ALL_CHECKS.find((x) => x.id === id);
  if (!c) throw new Error(`check ${id} não existe`);
  return c;
};

async function issueOf(id: string, c: CrawlResult, lang: "pt" | "en" = "pt") {
  return toIssue(check(id), await check(id).run({ crawl: c, htmlPages: c.pages, lang }), lang);
}

describe("http-not-redirected", () => {
  const probe = (canonical: string | null) => ({ url: "http://www.site.com/", status: 200, finalUrl: "http://www.site.com/", redirects: 0, canonical });

  it("com canonical https e HSTS (rocketseat) vira aviso com texto preciso", async () => {
    const home = page("<p>oi</p>", "/", { headers: { "content-type": "text/html", "strict-transport-security": "max-age=31536000" } });
    const i = await issueOf("http-not-redirected", crawl([home], { probes: { http: probe(`${ORIGIN}/`) } }));
    expect(i?.severity).toBe("warning");
    expect(i?.description).toMatch(/canonical para https:\/\/ e o site manda HSTS/);
    const en = await issueOf("http-not-redirected", crawl([home], { probes: { http: probe(`${ORIGIN}/`) } }), "en");
    expect(en?.description).toMatch(/sends HSTS/);
  });

  it("sem HSTS continua crítico", async () => {
    const i = await issueOf("http-not-redirected", crawl([page("<p>oi</p>")], { probes: { http: probe(`${ORIGIN}/`) } }));
    expect(i?.severity).toBe("critical");
  });
});

describe("tempo medido no texto", () => {
  it("slow-ttfb mostra a mediana e as amostras em ms", async () => {
    const p = page("<p>oi</p>", "/lenta", { ttfbMs: 1200, ttfbSamples: [1100, 1200, 1900] });
    const i = await issueOf("slow-ttfb", crawl([p]));
    expect(i?.description).toContain("1.200 ms (1.100 / 1.200 / 1.900)");
    expect(i?.description).toMatch(/nosso servidor/);
  });

  it("slow-page-download mostra o tempo total", async () => {
    const p = page("<p>oi</p>", "/lenta", { totalMs: 4321 });
    const i = await issueOf("slow-page-download", crawl([p]), "en");
    expect(i?.description).toContain("4,321 ms");
  });
});

describe("dicas sem peso", () => {
  it("too-many-links é dica e não fala em limite do Google", async () => {
    const links = Array.from({ length: 260 }, (_, n) => `<a href="/p${n}">p${n}</a>`).join("");
    const i = await issueOf("too-many-links", crawl([page(links)]));
    expect(i?.advisory).toBe(true);
    expect(i?.description).toMatch(/não tem limite/);
  });

  it("robots-blocks-resources só com scripts async/defer vira dica (widget em segundo plano)", async () => {
    const robots = parseRobots(`${ORIGIN}/robots.txt`, 200, "User-agent: *\nDisallow: /assets/", "Googlebot");
    const asyncOnly = page(`<script src="/assets/app-widget.js" async></script><p>oi</p>`);
    const i = await issueOf("robots-blocks-resources", crawl([asyncOnly], { robots }));
    expect(i?.advisory).toBe(true);
    expect(i?.severity).toBe("notice");
    // CSS bloqueado continua pesando
    const css = page(`<link rel="stylesheet" href="/assets/a.css"><p>oi</p>`);
    const j = await issueOf("robots-blocks-resources", crawl([css], { robots }));
    expect(j?.advisory).toBeUndefined();
    expect(j?.severity).toBe("warning");
  });
});

describe("falsos positivos de imagem e sitemap", () => {
  it("img-missing-alt ignora imagens decorativas (aria-hidden, role=presentation)", async () => {
    const p = page(`<img src="/a.png" aria-hidden="true"><img src="/b.png" role="presentation"><p>oi</p>`);
    expect(await issueOf("img-missing-alt", crawl([p]))).toBeNull();
    const q = page(`<img src="/c.png"><p>oi</p>`);
    expect((await issueOf("img-missing-alt", crawl([q])))?.affectedUrls).toEqual([`${ORIGIN}/`]);
  });

  it("sitemap-missing-pages reconhece a home sem www e sem barra (Wix)", async () => {
    const home = page("<p>oi</p>");
    const sobre = page("<p>oi</p>", "/sobre", {}, 1);
    const c = crawl([home, sobre], { sitemap: { sources: [], urls: ["https://site.com", "https://site.com/outra"] } });
    expect((await issueOf("sitemap-missing-pages", c))?.affectedUrls).toEqual([`${ORIGIN}/sobre`]);
  });
});

describe("correções dos checks novos", () => {
  it("sitemap declarado quebrado sugere a linha Sitemap com o sitemap válido achado", async () => {
    const c = crawl([page("<p>oi</p>")], {
      sitemap: {
        urls: [],
        sources: [
          { url: "http://www.site.com/sitemap.xml", status: 404, urlCount: 0, origin: "robots" },
          { url: `${ORIGIN}/sitemap_index.xml`, status: 200, urlCount: 5, origin: "guess" },
        ],
      } as CrawlResult["sitemap"],
    });
    const issue = (await issueOf("sitemap-declared-broken", c))!;
    const fix = buildFix(issue, createFixContext(c));
    expect(fix?.items[0].code).toBe(`Sitemap: ${ORIGIN}/sitemap_index.xml`);
  });

  it("página de obrigado indexável recebe a tag noindex", async () => {
    const c = crawl([page("<p>oi</p>"), page("<p>obrigado</p>", "/obrigado/", {}, 1)]);
    const issue = (await issueOf("thank-you-indexable", c))!;
    const fix = buildFix(issue, createFixContext(c));
    expect(fix?.items[0].code).toBe('<meta name="robots" content="noindex">');
  });
});
