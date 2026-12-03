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

  it("slow-ttfb não acusa quando uma das medições foi rápida (vercel: 915 / 108 / 1.114 ms)", async () => {
    const p = page("<p>oi</p>", "/ship", { ttfbMs: 915, ttfbSamples: [915, 108, 1114] });
    expect(await issueOf("slow-ttfb", crawl([p]))).toBeNull();
  });

  it("slow-ttfb não acusa medição única que o crawler não conseguiu confirmar (cache frio)", async () => {
    const p = page("<p>oi</p>", "/fria", { ttfbMs: 883, ttfbSamples: [883] });
    expect(await issueOf("slow-ttfb", crawl([p]))).toBeNull();
  });

  it("Wix lento só para robôs vira observação com texto honesto", async () => {
    const p = page("<p>oi</p>", "/gift-card", { ttfbMs: 1300, ttfbSamples: [1300, 1200, 1400], headers: { "content-type": "text/html", "x-wix-request-id": "1" } });
    const i = await issueOf("slow-ttfb", crawl([p]));
    expect(i?.severity).toBe("notice");
    expect(i?.description).toMatch(/cache para quem visita/);
    const q = page("<p>oi</p>", "/collections/all", { ttfbMs: 950, ttfbSamples: [1109, 953, 804], headers: { "content-type": "text/html", "powered-by": "Shopify" } });
    expect((await issueOf("slow-ttfb", crawl([q]), "en"))?.description).toMatch(/The platform \(Shopify\)/);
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

describe("falsos positivos achados na validação (16 sites)", () => {
  it("schema-invalid-date ignora data vazia (backlinko, g1) e mostra a data errada (blogdafeira)", async () => {
    const ld = (o: object) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...o })}</script>`;
    const vazio = page(ld({ "@type": "Article", headline: "A", datePublished: "2017-02-28T10:53:28-05:00", dateModified: "" }));
    expect(await issueOf("schema-invalid-date", crawl([vazio]))).toBeNull();
    const errada = page(ld({ "@type": "Article", headline: "A", datePublished: "quarta-feira, 3 de abril de 2013" }));
    expect((await issueOf("schema-invalid-date", crawl([errada])))?.description).toContain('datePublished: "quarta-feira, 3 de abril de 2013"');
  });

  it("noindex em página de erro servida com 200 (MDN /en-US/404) é o certo", async () => {
    const p = page(`<!doctype html><html><head><title>Page not found | MDN</title><meta name="robots" content="noindex, nofollow"></head><body>x</body></html>`, "/en-US/404");
    expect(await issueOf("noindex", crawl([p]))).toBeNull();
    const q = page(`<!doctype html><html><head><title>Preços</title><meta name="robots" content="noindex"></head><body>x</body></html>`, "/precos");
    expect((await issueOf("noindex", crawl([q])))?.affectedUrls).toEqual([`${ORIGIN}/precos`]);
  });

  it("redirecionamento de teste A/B que volta ao próprio endereço não é cadeia (Hostinger)", async () => {
    const u = `${ORIGIN}/email`;
    const linkStatus = new Map([
      [u, { status: 200, finalUrl: u, redirectChain: [{ url: u, status: 302 }, { url: `${u}/2`, status: 302 }, { url: `${u}/1`, status: 302 }] }],
      [`${ORIGIN}/velha`, { status: 200, finalUrl: `${ORIGIN}/nova`, redirectChain: [{ url: `${ORIGIN}/velha`, status: 301 }, { url: `${ORIGIN}/meio`, status: 301 }] }],
    ]) as unknown as CrawlResult["linkStatus"];
    expect((await issueOf("redirect-chain", crawl([page("<p>oi</p>")], { linkStatus })))?.affectedUrls).toEqual([`${ORIGIN}/velha`]);
  });

  it("página montada só por JavaScript não sai como 'sem links internos' (rocketseat /faculdade/quiz)", async () => {
    const shell = page(`<!doctype html><html><head><title>Quiz</title><script src="/_next/a.js"></script></head><body><div id="__next"></div></body></html>`, "/quiz", {}, 1);
    expect(shell.jsShell).toBe(true);
    expect(await issueOf("no-internal-links", crawl([shell]))).toBeNull();
  });

  it("og:image:url vale como og:image (vercel /docs)", () => {
    const p = page(`<!doctype html><html><head><title>T</title><meta property="og:image:url" content="https://www.site.com/og.png"></head><body>x</body></html>`);
    expect(p.social?.["og:image"]).toBe("https://www.site.com/og.png");
  });

  it("imagem quebrada é aviso, como link quebrado; DOM grande é só observação (não é fator de ranqueamento)", () => {
    expect(check("img-broken").severity).toBe("warning");
    expect(check("large-dom").severity).toBe("notice");
  });
});

describe("correção de redirecionamento para URL que só foi conferida como link", () => {
  it("redirect-chain usa o destino final do linkStatus", async () => {
    const linkStatus = new Map([
      [`${ORIGIN}/velha`, { status: 200, finalUrl: `${ORIGIN}/nova`, redirectChain: [{ url: `${ORIGIN}/velha`, status: 301 }, { url: `${ORIGIN}/meio`, status: 301 }] }],
    ]) as unknown as CrawlResult["linkStatus"];
    const c = crawl([page("<p>oi</p>")], { linkStatus });
    const issue = (await issueOf("redirect-chain", c))!;
    const fix = buildFix(issue, createFixContext(c));
    expect(fix?.items.length).toBe(1);
    expect(fix?.items[0].code).toContain("/nova");
  });
});

describe("hreflang com exemplos no texto (web.dev)", () => {
  it("lista os códigos inválidos e o idioma repetido", async () => {
    const tags = [
      ["x-default", "https://www.site.com/html"],
      ["x-default", "https://site.cn/html"],
      ["pt-BR-cn", "https://site.cn/html?hl=pt-br"],
      ["pt-BR", "https://www.site.com/html?hl=pt-br"],
    ]
      .map(([l, h]) => `<link rel="alternate" hreflang="${l}" href="${h}">`)
      .join("");
    const p = page(`<!doctype html><html><head><title>T</title>${tags}</head><body>x</body></html>`, "/html");
    expect((await issueOf("hreflang-invalid-code", crawl([p])))?.description).toContain('"pt-BR-cn"');
    expect((await issueOf("hreflang-duplicate-lang", crawl([p])))?.description).toContain("x-default: https://www.site.com/html / https://site.cn/html");
  });
});

describe("teste A/B por redirecionamento sem cookie (Hostinger /ai-builder)", () => {
  const base = `${ORIGIN}/ai-builder`;
  const original = page("<p>oi</p>", "/ai-builder", {
    url: base,
    finalUrl: `${base}/1`,
    redirectChain: [
      { url: base, status: 302 },
      { url: `${base}/1`, status: 302 },
      { url: base, status: 302 },
    ],
  }, 1);
  const variante = page(`<!doctype html><html><head><title>V</title><link rel="canonical" href="${base}"></head><body>x</body></html>`, "/ai-builder/1", {}, 1);

  it("ida e volta que abre a página não é loop", async () => {
    expect(await issueOf("redirect-loop", crawl([page("<p>oi</p>"), original]))).toBeNull();
    const loop = page("<p>x</p>", "/a", { status: 0, error: "redirecionamentos demais (loop)", redirectChain: [{ url: `${ORIGIN}/a`, status: 301 }, { url: `${ORIGIN}/b`, status: 301 }] }, 1);
    expect((await issueOf("redirect-loop", crawl([page("<p>oi</p>"), loop])))?.affectedUrls).toEqual([`${ORIGIN}/a`]);
  });

  it("canonical da variante para a original sorteada não é canonical quebrada", async () => {
    expect(await issueOf("canonical-broken", crawl([variante, original]))).toBeNull();
  });
});

it("variante de teste A/B com noindex não sai como noindex (Hostinger /ai-builder/1)", async () => {
  const base = `${ORIGIN}/ai-builder`;
  const original = page(`<!doctype html><html><head><title>V</title><meta name="robots" content="noindex"></head><body>x</body></html>`, "/ai-builder/1", {
    url: base,
    redirectChain: [
      { url: base, status: 302 },
      { url: `${base}/1`, status: 302 },
      { url: base, status: 302 },
    ],
  }, 1);
  expect(await issueOf("noindex", crawl([page("<p>oi</p>"), original]))).toBeNull();
});

it("variante A/B cuja canonical redireciona para ela mesma não sai como canonical quebrada nem noindex", async () => {
  const base = `${ORIGIN}/ai-builder`;
  const original = page("<p>v</p>", "/ai-builder/1", { url: base, redirectChain: [{ url: base, status: 302 }] }, 1);
  const variante = page(`<!doctype html><html><head><title>V</title><link rel="canonical" href="${base}"><meta name="robots" content="noindex"></head><body>x</body></html>`, "/ai-builder/1", {}, 1);
  const c = crawl([page("<p>oi</p>"), original, variante]);
  for (const id of ["canonical-broken", "canonical-to-noindex", "canonical-chain", "noindex"]) expect(await issueOf(id, c)).toBeNull();
});

it("sorteio A/B entre variantes numeradas não é cadeia de redirecionamento", async () => {
  const u = `${ORIGIN}/email`;
  const linkStatus = new Map([
    [u, { status: 200, finalUrl: `${u}/1`, redirectChain: [{ url: u, status: 302 }, { url: `${u}/2`, status: 302 }] }],
  ]) as unknown as CrawlResult["linkStatus"];
  expect(await issueOf("redirect-chain", crawl([page("<p>oi</p>")], { linkStatus }))).toBeNull();
});
