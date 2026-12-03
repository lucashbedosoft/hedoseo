/**
 * Motor v3, frente "crawler e estrutura do site": cada teste reproduz um falso positivo achado em
 * site real (docs/pesquisa/2026-12-03-precisao.md) num site local, e confere que o problema real
 * continua sendo achado.
 */
import http from "node:http";
import zlib from "node:zlib";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { buildReport, runChecks } from "@/lib/audit";
import { crawlSite } from "@/lib/crawler/crawler";
import { fetchUrl } from "@/lib/crawler/fetch";
import { decidingRule, parseRobots } from "@/lib/crawler/robots";
import { sitemapCandidates } from "@/lib/crawler/sitemap";
import type { CrawlOptions, CrawlResult } from "@/lib/crawler/types";
import { isLocaleHop, isPrivatePath, isSameSite, normalizeUrl, PRIVATE_PATH } from "@/lib/crawler/url";
import type { Issue } from "@/lib/report-types";

type Reply = { status: number; body?: string; headers?: Record<string, string>; delayMs?: number; gzip?: boolean };
type Route = (req: { method: string; path: string; search: string; hits: number; base: string; ua: string }) => Reply;

interface Site {
  base: string;
  /** o mesmo servidor com outro nome de host: para o crawler é outro site */
  other: string;
  log: { method: string; path: string; headers: http.IncomingHttpHeaders }[];
  close(): Promise<void>;
}

const servers: Site[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => s.close()));
});

const html = (body: string, head = "") =>
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Página de teste</title>${head}</head><body>${body}</body></html>`;

/** Site local: rotas por caminho (sem a query); o resto responde 404. */
async function startSite(routes: Record<string, Route>): Promise<Site> {
  const log: Site["log"] = [];
  const hits = new Map<string, number>();
  let base = "";
  const server = http.createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://x");
    log.push({ method: req.method ?? "GET", path: u.pathname + u.search, headers: req.headers });
    const key = `${req.method} ${u.pathname}`;
    hits.set(key, (hits.get(key) ?? 0) + 1);
    const route = routes[u.pathname] ?? routes[decodeURIComponent(u.pathname)];
    const r: Reply = route
      ? route({ method: req.method ?? "GET", path: u.pathname, search: u.search, hits: hits.get(key)!, base, ua: String(req.headers["user-agent"] ?? "") })
      : { status: 404, body: html("<h1>Não existe</h1>") };
    const send = () => {
      let body: Buffer = Buffer.from(r.body ?? "");
      const headers: Record<string, string> = { "content-type": "text/html; charset=utf-8", ...r.headers };
      if (r.gzip) {
        body = zlib.gzipSync(body);
        headers["content-encoding"] = "gzip";
      }
      headers["content-length"] = String(body.length);
      res.writeHead(r.status, headers);
      res.end(req.method === "HEAD" ? undefined : body);
    };
    if (r.delayMs) setTimeout(send, r.delayMs);
    else send();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  base = `http://127.0.0.1:${port}`;
  const site: Site = {
    base,
    other: `http://localhost:${port}`,
    log,
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
  servers.push(site);
  return site;
}

const OPTS: Partial<CrawlOptions> = { allowPrivateHosts: true, timeoutMs: 3000, pageSpeed: false };

async function audit(site: Site, opts: Partial<CrawlOptions> = {}, start = "/") {
  const crawl = await crawlSite(`${site.base}${start}`, { ...OPTS, ...opts });
  const issues = await runChecks(crawl);
  return { crawl, issues, issue: (id: string): Issue | undefined => issues.find((i) => i.id === id) };
}

const page = (body: string, head = ""): Route => () => ({ status: 200, body: html(body, head) });
const redirect = (status: number, to: (base: string) => string): Route => ({ base }) => ({ status, headers: { location: to(base) } });
const text = (body: string, type = "text/plain"): Route => () => ({ status: 200, body, headers: { "content-type": type } });
const sitemapXml = (urls: string[], lastmod?: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
    .map((u) => `<url><loc>${u}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`)
    .join("")}</urlset>`;

describe("HEAD com erro é confirmado com GET (ahrefs, vercel, rossiodontologia)", () => {
  it("404 no HEAD e 200 no GET não vira link, script ou imagem quebrada; 404 de verdade continua", async () => {
    const headLies: Route = ({ method }) => (method === "HEAD" ? { status: 404 } : { status: 200, body: "ok", headers: { "content-type": "application/javascript" } });
    const site = await startSite({
      "/": page(
        `<a href="/agendamento">Agendar</a><a href="/sumiu">Sumiu</a><img src="/api/avatar?s=40" alt="a">`,
        `<script src="/cdn-cgi/scripts/email-decode.min.js"></script>`,
      ),
      // HEAD 404, GET 301 para a home (rossiodontologia /novo/agendamento-online/)
      "/agendamento": ({ method, base }) => (method === "HEAD" ? { status: 404 } : { status: 301, headers: { location: `${base}/` } }),
      "/cdn-cgi/scripts/email-decode.min.js": headLies,
      "/api/avatar": ({ method }) => (method === "HEAD" ? { status: 404 } : { status: 200, body: "png", headers: { "content-type": "image/png" } }),
    });
    const { crawl, issue } = await audit(site, { maxPages: 1 });
    expect(issue("broken-js-css")).toBeUndefined();
    expect(issue("img-broken")).toBeUndefined();
    expect(crawl.linkStatus.get(`${site.base}/agendamento`)).toMatchObject({ status: 200, redirects: 1, finalUrl: `${site.base}/` });
    // o 404 de verdade continua sendo achado, com a página de origem e como aviso (não crítico)
    const broken = issue("broken-internal-links")!;
    expect(broken.affectedUrls).toEqual([`${site.base}/sumiu`]);
    expect(broken.severity).toBe("warning");
    expect(broken.description).toContain(`${site.base}/sumiu (404) ← ${site.base}/`);
  });
});

describe("links externos (o mesmo servidor com outro nome de host = outro site)", () => {
  it("999 (LinkedIn), 403 e 429 não são quebrados; 404 é", async () => {
    let other = "";
    const site = await startSite({
      "/": () => ({
        status: 200,
        body: html(`<a href="${other}/linkedin">in</a><a href="${other}/waf">waf</a><a href="${other}/limite">lim</a><a href="${other}/fim">fim</a>`),
      }),
      "/linkedin": () => ({ status: 999 }),
      "/waf": () => ({ status: 403 }),
      "/limite": () => ({ status: 429 }),
      "/fim": () => ({ status: 404 }),
    });
    other = site.other;
    const { issue } = await audit(site, { maxPages: 1 });
    expect(issue("broken-external-links")?.affectedUrls).toEqual([`${other}/fim`]);
  });
});

describe("cabeçalhos de navegador (web.dev com Accept-Language: *)", () => {
  it("páginas pedem HTML sem preferência de idioma, como o Googlebot; nunca '*'", async () => {
    const site = await startSite({ "/": page(`<a href="/sobre">Sobre</a>`), "/sobre": page("<h1>Sobre</h1>") });
    await audit(site, { maxPages: 2 });
    const pages = site.log.filter((l) => l.method === "GET" && (l.path === "/" || l.path === "/sobre"));
    expect(pages.length).toBeGreaterThan(0);
    for (const l of pages) {
      expect(l.headers["accept-language"]).toBe("");
      expect(l.headers.accept).toMatch(/^text\/html,application\/xhtml\+xml/);
    }
    site.log.length = 0;
    await audit(site, { maxPages: 2, pageSpeedLocale: "en" });
    expect(site.log.find((l) => l.path === "/")?.headers["accept-language"]).toBe("");
    expect(site.log.every((l) => l.headers["accept-language"] !== "*")).toBe(true);
  });

  it("guarda os bytes transferidos quando o servidor comprime", async () => {
    const big = "<p>texto repetido</p>".repeat(2000);
    const site = await startSite({ "/": () => ({ status: 200, body: html(big), gzip: true }) });
    const r = await fetchUrl(`${site.base}/`, { timeoutMs: 3000, userAgent: "t", allowPrivateHosts: true });
    expect(r.bytes).toBeGreaterThan(40_000);
    expect(r.transferBytes).toBeGreaterThan(0);
    expect(r.transferBytes!).toBeLessThan(r.bytes / 5);
  });
});

describe("escopo do site (rocketseat helpdesk, loja Shopify)", () => {
  it("página que redireciona para outro host não vira página rastreada nem link quebrado", async () => {
    let other = "";
    const site = await startSite({
      "/": page(`<a href="/help">Ajuda</a><a href="/sobre">Sobre</a>`),
      "/help": ({}) => ({ status: 307, headers: { location: `${other}/central` } }),
      "/central": page("<h1>Central de ajuda</h1>"),
      "/sobre": page("<h1>Sobre</h1>"),
    });
    other = site.other;
    const { crawl, issue } = await audit(site, { maxPages: 10 });
    expect(crawl.pages.map((p) => p.url)).not.toContain(`${other}/central`);
    expect(crawl.linkStatus.get(`${site.base}/help`)).toMatchObject({ offsite: true, status: 200 });
    expect(issue("broken-internal-links")).toBeUndefined();
    expect(issue("temporary-redirect")).toBeUndefined();
  });

  it("www e sem www são o mesmo site; outro subdomínio não é", () => {
    expect(isSameSite("https://www.loja.com.br/a", "https://loja.com.br")).toBe(true);
    expect(isSameSite("https://helpdesk.rocketseat.com.br/", "https://www.rocketseat.com.br")).toBe(false);
  });
});

describe("login, conta e carrinho ficam fora (noindex-linked-internally no /entrar)", () => {
  it("não rastreia nem testa links para áreas privadas", async () => {
    const site = await startSite({
      "/": page(`<a href="/entrar">Entrar</a><a href="/minha-conta/pedidos">Pedidos</a><a href="/cart">Carrinho</a><a href="/wp-login.php">Admin</a><a href="/conta-digital">Conta digital</a>`),
      "/entrar": page("<h1>Login</h1>", `<meta name="robots" content="noindex">`),
      "/conta-digital": page("<h1>Conta digital</h1>"),
    });
    const { crawl, issue } = await audit(site);
    const asked = site.log.map((l) => l.path);
    for (const p of ["/entrar", "/minha-conta/pedidos", "/cart", "/wp-login.php"]) expect(asked).not.toContain(p);
    // página pública com nome parecido continua sendo rastreada
    expect(crawl.pages.map((p) => p.url)).toContain(`${site.base}/conta-digital`);
    expect(issue("noindex-linked-internally")).toBeUndefined();
  });

  it("isPrivatePath só pega o segmento exato; PRIVATE_PATH é a lista ampla", () => {
    expect(isPrivatePath("https://x.com/customer/account/login/")).toBe(true);
    expect(isPrivatePath("https://x.com/checkouts/c/abc")).toBe(true);
    expect(isPrivatePath("https://x.com/painel-solar")).toBe(false);
    expect(isPrivatePath("https://x.com/account-based-marketing")).toBe(false);
    // proteção de e-mail da Cloudflare (ahrefs): não é página nem "link bloqueado pelo robots"
    expect(isPrivatePath("https://ahrefs.com/cdn-cgi/l/email-protection")).toBe(true);
    expect(PRIVATE_PATH.test("/obrigado/")).toBe(true);
  });
});

describe("ordem da fila (zerezes: 30 páginas e 0 produtos)", () => {
  it("intercala URLs do sitemap com links e cobre modelos diferentes", async () => {
    const colecoes = Array.from({ length: 12 }, (_, i) => `/colecoes/c${i}`);
    const produtos = Array.from({ length: 12 }, (_, i) => `/produtos/p${i}`);
    const routes: Record<string, Route> = {
      "/": page(colecoes.map((c) => `<a href="${c}">${c}</a>`).join("")),
      "/robots.txt": ({ base }) => ({ status: 200, body: `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`, headers: { "content-type": "text/plain" } }),
      "/sitemap.xml": ({ base }) => ({ status: 200, body: sitemapXml(produtos.map((p) => `${base}${p}`)), headers: { "content-type": "application/xml" } }),
    };
    for (const c of colecoes) routes[c] = page(`<h1>${c}</h1><a href="/">Início</a>`);
    for (const p of produtos) routes[p] = page(`<h1>${p}</h1><a href="/">Início</a>`);
    const site = await startSite(routes);
    const { crawl } = await audit(site, { maxPages: 9 });
    const urls = crawl.pages.map((p) => new URL(p.url).pathname);
    expect(urls.filter((u) => u.startsWith("/produtos/")).length).toBeGreaterThanOrEqual(2);
    expect(urls.filter((u) => u.startsWith("/colecoes/")).length).toBeGreaterThanOrEqual(4);
    // cobertura no relatório
    const report = buildReport(crawl, await runChecks(crawl));
    expect(report.coverage).toEqual({ crawled: 9, sitemapUrls: 12, limit: 9 });
  });

  it("a mesma URL rodada duas vezes rastreia as mesmas páginas na mesma ordem", async () => {
    const routes: Record<string, Route> = {
      "/": page(Array.from({ length: 15 }, (_, i) => `<a href="/s${i % 3}/p${i}">p${i}</a>`).join("")),
    };
    for (let i = 0; i < 15; i++) routes[`/s${i % 3}/p${i}`] = ({ hits }) => ({ status: 200, body: html(`<a href="/x${i}">x</a>`), delayMs: (i * 37 + hits * 11) % 60 });
    const site = await startSite(routes);
    const a = await crawlSite(site.base, { ...OPTS, maxPages: 8 });
    const b = await crawlSite(site.base, { ...OPTS, maxPages: 8 });
    expect(b.pages.map((p) => p.url)).toEqual(a.pages.map((p) => p.url));
    expect([...b.linkStatus.keys()].sort()).toEqual([...a.linkStatus.keys()].sort());
  });
});

describe("sitemaps (blogdafeira, web.dev, analoghq)", () => {
  it("sitemap declarado quebrado (http) aponta o válido achado no endereço padrão", async () => {
    const site = await startSite({
      "/": redirect(301, (b) => `${b}/home/`),
      "/home/": page(`<a href="/home/post">Post</a>`),
      "/home/post": page("<h1>Post</h1>"),
      "/robots.txt": ({ base }) => ({ status: 200, body: `User-agent: *\nDisallow:\nSitemap: ${base}/home/sitemap.xml\n`, headers: { "content-type": "text/plain" } }),
      "/home/wp-sitemap.xml": ({ base }) => ({ status: 200, body: sitemapXml([`${base}/home/`, `${base}/home/post`]), headers: { "content-type": "application/xml" } }),
    });
    const { crawl, issue } = await audit(site);
    expect(issue("sitemap-declared-broken")?.affectedUrls).toEqual([`${site.base}/home/sitemap.xml`]);
    expect(issue("sitemap-declared-broken")?.description).toContain(`${site.base}/home/wp-sitemap.xml`);
    expect(issue("sitemap-missing")).toBeUndefined();
    expect(crawl.sitemap.urls).toContain(`${site.base}/home/post`);
  });

  it("filho de sitemap index com 500 é apontado; o índice não some como 'sitemap não encontrado'", async () => {
    const site = await startSite({
      "/": page("<h1>Início</h1>"),
      "/sitemap.xml": ({ base }) => ({
        status: 200,
        headers: { "content-type": "application/xml" },
        body: `<?xml version="1.0"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${base}/sitemap_0.xml</loc></sitemap><sitemap><loc>${base}/sitemap_1.xml</loc></sitemap></sitemapindex>`,
      }),
      "/sitemap_0.xml": () => ({ status: 500 }),
      "/sitemap_1.xml": ({ base }) => ({ status: 200, body: sitemapXml([`${base}/`]), headers: { "content-type": "application/xml" } }),
    });
    const { issue } = await audit(site);
    expect(issue("sitemap-child-error")?.affectedUrls).toEqual([`${site.base}/sitemap_0.xml`]);
    expect(issue("sitemap-child-error")?.description).toContain("(500)");
    expect(issue("sitemap-missing")).toBeUndefined();
  });

  it("acha o sitemap dentro do caminho inicial (/blog/sitemap_index.xml) e diz o que tentou quando não acha", async () => {
    const site = await startSite({
      "/blog/": page("<h1>Blog</h1>"),
      "/blog/sitemap_index.xml": ({ base }) => ({ status: 200, body: sitemapXml([`${base}/blog/`]), headers: { "content-type": "application/xml" } }),
    });
    const found = await audit(site, {}, "/blog/");
    expect(found.crawl.sitemap.urls).toEqual([`${site.base}/blog/`]);
    expect(found.issue("sitemap-missing")).toBeUndefined();

    const none = await startSite({ "/": page("<h1>Início</h1>"), "/sitemap.xml": page("<h1>Página bonita de 404 com status 200</h1>") });
    const r = await audit(none);
    const missing = r.issue("sitemap-missing")!;
    expect(missing.description).toContain("/sitemap_index.xml (404)");
    expect(missing.description).toContain("/sitemap.xml (HTML)");
    // a página HTML no lugar do sitemap padrão não é "sitemap com formato inválido"
    expect(r.issue("sitemap-invalid")).toBeUndefined();
  });

  it("compara URLs do sitemap normalizadas (feitodeno: acento cru e home sem barra)", async () => {
    const site = await startSite({
      "/": page(`<a href="/produto/colar-berbigão">Colar</a>`),
      "/produto/colar-berbigão": page("<h1>Colar</h1>"),
      "/sitemap.xml": ({ base }) => ({ status: 200, body: sitemapXml([base, `${base}/produto/colar-berbigão`]), headers: { "content-type": "application/xml" } }),
    });
    const { crawl, issue } = await audit(site);
    expect(crawl.sitemap.urls).toContain(`${site.base}/produto/colar-berbig%C3%A3o`);
    expect(issue("sitemap-missing-pages")).toBeUndefined();
    // "%C3%A3" (o "ã" codificado) não é letra maiúscula
    expect(issue("url-uppercase")).toBeUndefined();
  });

  it("lastmod igual e de agora em todas as URLs (nubank) vira aviso", async () => {
    const now = new Date().toISOString();
    const site = await startSite({
      "/": page("<h1>Início</h1>"),
      "/sitemap.xml": ({ base }) => ({
        status: 200,
        body: sitemapXml(Array.from({ length: 12 }, (_, i) => `${base}/p${i}`), now),
        headers: { "content-type": "application/xml" },
      }),
    });
    const { issue } = await audit(site, { maxPages: 1 });
    expect(issue("sitemap-lastmod-generated")?.severity).toBe("notice");
    expect(issue("sitemap-lastmod-generated")?.description).toContain(now);
  });

  it("sitemapCandidates aceita http e caminhos fora da raiz, e tenta o caminho inicial", () => {
    const c = sitemapCandidates("https://a.com", "https://a.com/blog/br/", ["http://a.com/home/sitemap.xml"]);
    expect(c.declared).toEqual(["http://a.com/home/sitemap.xml"]);
    expect(c.guesses.slice(0, 4)).toEqual([
      "https://a.com/sitemap.xml",
      "https://a.com/sitemap_index.xml",
      "https://a.com/wp-sitemap.xml",
      "https://a.com/sitemap-index.xml",
    ]);
    expect(c.guesses).toContain("https://a.com/blog/sitemap_index.xml");
    expect(c.guesses).toContain("https://a.com/blog/br/sitemap.xml");
  });
});

describe("robots.txt", () => {
  it("402 é aviso específico (o Google ignora o arquivo), 503 é crítico", async () => {
    const a = await startSite({ "/": page("<h1>Início</h1>"), "/robots.txt": () => ({ status: 402, body: "Payment required" }) });
    const ra = await audit(a, { maxPages: 1 });
    expect(ra.issue("robots-4xx")?.description).toContain("402");
    expect(ra.issue("robots-missing")).toBeUndefined();
    expect(ra.issue("robots-error")).toBeUndefined();

    const b = await startSite({ "/": page("<h1>Início</h1>"), "/robots.txt": () => ({ status: 503 }) });
    const rb = await audit(b, { maxPages: 1 });
    expect(rb.issue("robots-error")?.severity).toBe("critical");
    // erro de servidor é conferido com uma segunda tentativa
    expect(b.log.filter((l) => l.path === "/robots.txt").length).toBe(2);
  });

  it("Content-Signal, Clean-param e campos novos bem escritos não são erro; erro de digitação é", async () => {
    const robots = [
      "﻿User-agent: *",
      "Content-Signal: search=yes,ai-train=no",
      "Clean-param: utm_source /",
      "Crawl-delay: 2",
      "Host: exemplo.com",
      "Agentmap: https://exemplo.com/.well-known/ai-catalog.json",
      "Dissalow: /tmp/",
      "isto não é uma regra",
    ].join("\n");
    const site = await startSite({ "/": page("<h1>Início</h1>"), "/robots.txt": text(robots) });
    const { issue } = await audit(site, { maxPages: 1 });
    const d = issue("robots-invalid-lines")!.description;
    expect(d).toContain('"Dissalow: /tmp/"');
    expect(d).toContain('"isto não é uma regra"');
    expect(d).not.toMatch(/Content-Signal|Clean-param|Crawl-delay|Host|Agentmap|User-agent/);
  });

  it("bloqueio de CSS/JS: ignora /cdn-cgi/, pixels e checkout; acusa o _nuxt com a regra exata", async () => {
    const head = `<script src="/cdn-cgi/scripts/email-decode.min.js"></script><script async src="/checkouts/internal/preloads.js"></script><script src="/cdn/wpm/b123.js"></script>`;
    const shop = await startSite({
      "/": page("<h1>Loja</h1>", head),
      "/robots.txt": text("User-agent: *\nDisallow: /cdn-cgi/\nDisallow: /checkouts/\nDisallow: /cdn/wpm/\nDisallow: /cart\n"),
    });
    expect((await audit(shop, { maxPages: 1 })).issue("robots-blocks-resources")).toBeUndefined();

    const nuxt = await startSite({
      "/": page("<h1>Hospedagem</h1>", `<link rel="stylesheet" href="/br/_nuxt/entry.css"><script type="module" src="/br/_nuxt/app.js"></script>`),
      "/robots.txt": text("User-agent: *\nDisallow: */_nuxt/*\nDisallow: /cart-hosting\n"),
    });
    const d = (await audit(nuxt, { maxPages: 1 })).issue("robots-blocks-resources")!.description;
    expect(d).toContain('"Disallow: */_nuxt/*"');
    expect(d).toContain(`${nuxt.base}/br/_nuxt/entry.css`);
    expect(d).not.toContain("cart-hosting");
  });

  it("decidingRule devolve a linha que decide (maior prefixo; Allow vence no empate)", () => {
    const r = parseRobots("x", 200, "User-agent: *\nDisallow: /api/\nAllow: /api/www/avatar/*\n", "Hedoseo-Bot/0.1");
    expect(decidingRule(r, "https://v.com/api/www/avatar?s=40")).toEqual({ allow: false, path: "/api/" });
    expect(decidingRule(r, "https://v.com/api/www/avatar/x.png")).toEqual({ allow: true, path: "/api/www/avatar/*" });
    expect(decidingRule(r, "https://v.com/blog")).toBeNull();
  });
});

describe("TTFB medido de novo e só do último salto (MDN, vercel, web.dev)", () => {
  it("página lenta na primeira medição fica com a mediana das três", async () => {
    const site = await startSite({
      "/": page(`<a href="/lenta">Lenta</a>`),
      // só a primeira resposta demora (como um pico de carga momentâneo)
      "/lenta": ({ hits }) => ({ status: 200, body: html("<h1>Lenta</h1>"), delayMs: hits === 1 ? 1200 : 5 }),
    });
    const { crawl, issue } = await audit(site, { maxPages: 2 });
    const p = crawl.pages.find((x) => x.url === `${site.base}/lenta`)!;
    expect(p.fetch.ttfbSamples).toHaveLength(3);
    expect(p.fetch.ttfbMs).toBeLessThan(300);
    expect(issue("slow-ttfb")?.affectedUrls ?? []).not.toContain(`${site.base}/lenta`);
  });

  it("página lenta só para robôs (Wix monta de novo para bots, cache para visitantes) não sai como servidor lento", async () => {
    const site = await startSite({
      "/": page(`<a href="/wix">Wix</a>`),
      "/wix": ({ ua }) => ({ status: 200, body: html("<h1>Wix</h1>"), delayMs: /Chrome/.test(ua) ? 5 : 1100 }),
    });
    const { crawl, issue } = await audit(site, { maxPages: 2 });
    const p = crawl.pages.find((x) => x.url === `${site.base}/wix`)!;
    expect(p.fetch.ttfbSamples).toHaveLength(4);
    expect(issue("slow-ttfb")?.affectedUrls ?? []).not.toContain(`${site.base}/wix`);
  });

  it("o tempo do redirecionamento não entra no TTFB da página final", async () => {
    const site = await startSite({
      "/velho": ({ base }) => ({ status: 301, headers: { location: `${base}/novo` }, delayMs: 700 }),
      "/novo": page("<h1>Novo</h1>"),
    });
    const r = await fetchUrl(`${site.base}/velho`, { timeoutMs: 3000, userAgent: "t", allowPrivateHosts: true });
    expect(r.redirectChain).toHaveLength(1);
    expect(r.ttfbMs).toBeLessThan(400);
  });
});

describe("status das páginas e textos (rocketseat, rossiodontologia, vercel, MDN)", () => {
  it("404 só do sitemap fica só no sitemap; 403 é bloqueio do robô, não página quebrada", async () => {
    const site = await startSite({
      "/": page(`<a href="/linkada-404">x</a><a href="/protegida">y</a>`),
      "/protegida": () => ({ status: 403, body: "Forbidden" }),
      "/sitemap.xml": ({ base }) => ({ status: 200, body: sitemapXml([`${base}/`, `${base}/nlw`]), headers: { "content-type": "application/xml" } }),
    });
    const { issue } = await audit(site);
    expect(issue("page-4xx")?.affectedUrls).toEqual([`${site.base}/linkada-404`]);
    expect(issue("page-4xx")?.severity).toBe("warning");
    expect(issue("page-4xx")?.description).toContain(`← ${site.base}/`);
    expect(issue("broken-internal-links")).toBeUndefined();
    expect(issue("sitemap-bad-urls")?.affectedUrls).toEqual([`${site.base}/nlw`]);
    const blocked = issue("page-blocked-bot")!;
    expect(blocked.affectedUrls).toEqual([`${site.base}/protegida`]);
    expect(blocked.advisory).toBe(true);
    expect(blocked.description).toContain("(403)");
  });

  it("404 falso por redirecionamento para a home diz isso (não 'respondeu 200')", async () => {
    const site = await startSite({ "/": page("<h1>Início</h1>") });
    const crawl = await crawlSite(site.base, { ...OPTS, maxPages: 1 });
    // a sonda abriu um endereço inventado e ele foi parar na home (como na rossiodontologia)
    crawl.probes = {
      notFound: { url: `${site.base}/inventado`, status: 200, finalUrl: `${site.base}/`, redirects: 1, redirectChain: [{ url: `${site.base}/inventado`, status: 301 }] },
    };
    const issues = await runChecks(crawl);
    expect(issues.find((i) => i.id === "soft-404")).toBeUndefined();
    const r = issues.find((i) => i.id === "soft-404-redirect")!;
    expect(r.severity).toBe("notice");
    expect(r.description).toContain("redirecionou para a página inicial");
  });

  it("a sonda de 404 guarda a cadeia de redirecionamento", async () => {
    const site = await startSite({
      "/": page("<h1>Início</h1>"),
    });
    const crawl = await crawlSite(site.base, { ...OPTS, maxPages: 1, probes: true });
    expect(crawl.probes?.notFound?.status).toBe(404);
    expect(crawl.probes?.notFound?.redirectChain).toEqual([]);
  });

  it("negociação de idioma (/ -> /pt-br/ com 302) não é redirecionamento temporário", async () => {
    const site = await startSite({
      "/": redirect(302, (b) => `${b}/pt-br/`),
      "/pt-br/": page(`<a href="/pt-br/docs">Docs</a><a href="/antigo">Antigo</a>`),
      "/pt-br/docs": page("<h1>Docs</h1>"),
      "/antigo": redirect(302, (b) => `${b}/pt-br/docs`),
    });
    const { issue } = await audit(site);
    expect(issue("temporary-redirect")?.affectedUrls).toEqual([`${site.base}/antigo`]);
  });

  it("links internos para endereços que redirecionam, mesmo sem rastrear o destino (rossiodontologia)", async () => {
    const site = await startSite({
      "/": page(`<a href="/novo/lentes/">Lentes</a><a href="/a">a</a>`),
      "/novo/lentes/": redirect(301, (b) => `${b}/lentes/`),
      "/lentes/": page("<h1>Lentes</h1>"),
      "/a": page("<h1>A</h1>"),
    });
    // limite de 1 página: o link é conferido por HEAD/GET, não rastreado
    const { issue } = await audit(site, { maxPages: 1 });
    const r = issue("internal-links-to-redirects")!;
    expect(r.affectedUrls).toEqual([`${site.base}/`]);
    expect(r.description).toContain(`${site.base}/novo/lentes/ → ${site.base}/lentes/`);
  });

  it("raiz do domínio fora do ar é destacada quando a auditoria começa num caminho (analoghq.ai)", async () => {
    const site = await startSite({
      "/": () => ({ status: 402, body: "DEPLOYMENT_DISABLED" }),
      "/blog/": page(`<a href="/">Marca</a><h1>Blog</h1>`),
    });
    const { issue } = await audit(site, { maxPages: 3 }, "/blog/");
    expect(issue("site-root-down")?.description).toContain("402");
    expect(issue("site-root-down")?.severity).toBe("critical");
    // a mesma raiz não sai de novo como "página com erro"
    expect(issue("page-4xx")).toBeUndefined();
  });

  it("maiúsculas: não acusa quando a versão em minúsculas redireciona para a página (MDN)", async () => {
    const site = await startSite({
      "/": page(`<a href="/Docs/Web/HTML">HTML</a>`),
      "/Docs/Web/HTML": page("<h1>HTML</h1>"),
      "/docs/web/html": redirect(301, (b) => `${b}/Docs/Web/HTML`),
    });
    expect((await audit(site)).issue("url-uppercase")).toBeUndefined();

    const strict = await startSite({ "/": page(`<a href="/Pagina">P</a>`), "/Pagina": page("<h1>P</h1>") });
    const u = (await audit(strict)).issue("url-uppercase")!;
    expect(u.advisory).toBe(true);
    expect(u.description).toContain("responde 404");
  });

  it("páginas órfãs só com a maior parte do site analisada, e o texto diz 'páginas analisadas'", async () => {
    const urls = Array.from({ length: 20 }, (_, i) => `/p${i}`);
    const routes: Record<string, Route> = {
      "/": page(`<a href="/p0">p0</a>`),
      "/sitemap.xml": ({ base }) => ({ status: 200, body: sitemapXml([`${base}/`, ...urls.map((u) => `${base}${u}`)]), headers: { "content-type": "application/xml" } }),
    };
    for (const u of urls) routes[u] = page(`<h1>${u}</h1><a href="/">Início</a>`);
    const site = await startSite(routes);
    // 5 de 21 URLs: amostra pequena, não afirma nada
    expect((await audit(site, { maxPages: 5 })).issue("orphan-pages")).toBeUndefined();
    // site inteiro: afirma, com o tamanho da amostra
    const full = (await audit(site, { maxPages: 30 })).issue("orphan-pages")!;
    expect(full.affectedUrls).toContain(`${site.base}/p5`);
    expect(full.description).toContain("21 páginas que analisamos");
  });
});

describe("URLs: normalização e idioma", () => {
  it("normalizeUrl põe acento em %XX e a barra da home", () => {
    expect(normalizeUrl("https://www.feitodeno.com.br")).toBe("https://www.feitodeno.com.br/");
    expect(normalizeUrl("https://x.com/colar-berbigão#topo")).toBe("https://x.com/colar-berbig%C3%A3o");
    expect(normalizeUrl("mailto:a@b.c")).toBeNull();
  });

  it("isLocaleHop reconhece a escolha de idioma e só ela", () => {
    expect(isLocaleHop("https://web.dev/css", "https://web.dev/css?hl=pt-br")).toBe(true);
    expect(isLocaleHop("https://web.dev/learn/html?hl=pt-br", "https://web.dev/learn/html")).toBe(true);
    expect(isLocaleHop("https://developer.mozilla.org/", "https://developer.mozilla.org/en-US/")).toBe(true);
    expect(isLocaleHop("https://x.com/docs", "https://x.com/pt-BR/docs")).toBe(true);
    expect(isLocaleHop("https://x.com/pricing", "https://x.com/new/pricing")).toBe(false);
    expect(isLocaleHop("https://x.com/a", "https://x.com/b")).toBe(false);
    expect(isLocaleHop("https://x.com/a", "https://x.com/a?page=2")).toBe(false);
  });
});

/** Tipagem: CrawlResult continua aceitando o formato antigo de linkStatus. */
export type _Compat = CrawlResult["linkStatus"] extends Map<string, { status: number }> ? true : never;
