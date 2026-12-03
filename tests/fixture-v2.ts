import http from "node:http";
import type { AddressInfo } from "node:net";

/** Site de exemplo com os problemas que os checks da ampliação v2 devem achar. */
const LOREM = "Lorem ipsum dolor sit amet, consectetur adipiscing elit.";
const words = (n: number, seed = "texto") => Array.from({ length: n }, (_, i) => `${seed}${i % 37}`).join(" ");

const doc = (o: { title: string; head?: string; body: string; lang?: string }) => `<!doctype html>
<html lang="${o.lang ?? "pt-BR"}"><head><meta charset="utf-8">
<title>${o.title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="Descrição de exemplo com tamanho suficiente para não acusar problema de meta description curta demais.">
${o.head ?? ""}
</head><body>${o.body}</body></html>`;

export async function startFixtureV2() {
  let base = "";
  const routes: Record<string, () => { status: number; body?: string; headers?: Record<string, string> }> = {
    "/": () => ({
      status: 200,
      body: doc({
        title: "Loja Dois | Calçados",
        head: `<script src="/static/a.js"></script><script src="/static/b.js"></script><script src="/static/c.js"></script>
<link rel="canonical" href="/">
<link rel="alternate" hreflang="br" href="${base}/">
<script type="application/ld+json">{"@type":"Product","name":"Tênis","aggregateRating":{"@type":"AggregateRating","ratingValue":"7","ratingCount":"3"}}</script>`,
        body: `<main><h1>Loja Dois</h1>
<img src="/img/banner.jpg" loading="lazy" alt="Banner">
<img src="/img/missing.png" alt="IMG_1234.jpg">
<a href="/blog/post-velho">clique aqui</a>
<a href="/contato"><svg></svg></a>
<button><svg></svg></button>
<input type="text" placeholder="Seu e-mail">
<iframe src="https://www.youtube.com/embed/x"></iframe>
<span tabindex="3" id="dup">a</span><span id="dup">b</span>
<font color="red">promo</font>
<a href="http://localhost:3000/teste">teste</a>
<a href="https://exemplo-externo.com.br/" target="_blank">parceiro</a>
<a href="/copia-1">Cópia 1</a><a href="/copia-2">Cópia 2</a><a href="/app">App</a><a href="/refresh">Refresh</a>
<a href="/Pagina_Com_Maiuscula">Maiúscula</a><a href="/loop1">Loop</a>
<p>${LOREM}</p></main>`,
      }),
    }),
    "/blog/post-velho": () => ({
      status: 200,
      body: doc({
        title: "Post velho | Loja Dois",
        head: `<meta property="article:published_time" content="2019-03-01">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"BlogPosting","headline":"Post","datePublished":"01/03/2019"}</script>`,
        body: `<h1>Post velho</h1><p>${words(520, "palavra")}</p><a href="/">Início</a>`,
      }),
    }),
    "/copia-1": () => ({ status: 200, body: doc({ title: "Cópia um | Loja Dois", body: `<h1>Cópia um</h1><p>${words(160, "igual")}</p><a href="/">Início</a>` }) }),
    "/copia-2": () => ({ status: 200, body: doc({ title: "Cópia dois | Loja Dois", body: `<h1>Cópia dois</h1><p>${words(160, "igual")}</p><a href="/">Início</a>` }) }),
    "/app": () => ({
      status: 200,
      body: doc({ title: "App | Loja Dois", body: `<div id="root"></div><script src="/static/a.js"></script><script src="/static/b.js"></script><script src="/static/c.js"></script>` }),
    }),
    "/refresh": () => ({ status: 200, body: doc({ title: "Refresh | Loja Dois", head: `<meta http-equiv="refresh" content="0; url=/">`, body: `<h1>Indo</h1><a href="/">Início</a>` }) }),
    "/Pagina_Com_Maiuscula": () => ({ status: 200, body: doc({ title: "Maiúscula | Loja Dois", body: `<h1>Maiúscula</h1><a href="/">Início</a>` }) }),
    "/orfa": () => ({ status: 200, body: doc({ title: "Órfã | Loja Dois", body: `<h1>Órfã</h1><a href="/">Início</a>` }) }),
    "/loop1": () => ({ status: 301, headers: { location: "/loop2" } }),
    "/loop2": () => ({ status: 301, headers: { location: "/loop1" } }),
    "/static/a.js": () => ({ status: 200, body: "x".repeat(300 * 1024), headers: { "content-type": "application/javascript" } }),
    "/static/b.js": () => ({ status: 200, body: "var b=1;", headers: { "content-type": "application/javascript" } }),
    "/static/c.js": () => ({ status: 200, body: "var c=1;", headers: { "content-type": "application/javascript" } }),
    "/img/banner.jpg": () => ({ status: 200, body: "j".repeat(250 * 1024), headers: { "content-type": "image/jpeg" } }),
    "/robots.txt": () => ({
      status: 200,
      headers: { "content-type": "text/plain" },
      body: `User-agent: GPTBot\nDisallow: /\n\nUser-agent: PerplexityBot\nDisallow: /\n\nUser-agent: *\nDisallow: /static/\nFoo bar\n\nSitemap: ${base}/sitemap.xml\n`,
    }),
    "/sitemap.xml": () => ({
      status: 200,
      headers: { "content-type": "application/xml" },
      body: `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${base}/</loc><lastmod>2099-01-01</lastmod></url>
<url><loc>${base}/orfa</loc></url>
<url><loc>https://outro-dominio.com.br/x</loc></url>
</urlset>`,
    }),
  };

  const server = http.createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0];
    // 404 falso: qualquer endereço inventado responde 200
    const r = routes[path]?.() ?? (path.startsWith("/hedoseo-pagina-inexistente") ? { status: 200, body: doc({ title: "Ops", body: "<h1>Ops</h1>" }) } : { status: 404, body: "not found" });
    res.writeHead(r.status, { "content-type": "text/html; charset=utf-8", "content-length": Buffer.byteLength(r.body ?? ""), ...r.headers });
    res.end(req.method === "HEAD" ? undefined : (r.body ?? ""));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise<void>((r) => server.close(() => r())) };
}
