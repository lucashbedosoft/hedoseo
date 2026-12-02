import http from "node:http";
import type { AddressInfo } from "node:net";

/** Mini site com problemas conhecidos, para testar crawler + checks de ponta a ponta. */
const page = (o: { title?: string; desc?: string; body: string; head?: string }) => `<!doctype html>
<html lang="pt-BR"><head>
${o.title !== undefined ? `<title>${o.title}</title>` : ""}
${o.desc ? `<meta name="description" content="${o.desc}">` : ""}
<meta name="viewport" content="width=device-width, initial-scale=1">
${o.head ?? ""}
</head><body>${o.body}</body></html>`;

export async function startFixtureServer() {
  let base = "";
  const routes: Record<string, () => { status: number; body?: string; headers?: Record<string, string> }> = {
    "/": () => ({
      status: 200,
      body: page({
        title: "Loja Exemplo — Tênis e roupas esportivas",
        desc: "A melhor loja de artigos esportivos com entrega rápida para todo o Brasil. Confira as ofertas da semana.",
        head: `<link rel="canonical" href="${base}/"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Loja"}</script>`,
        body: `<h1>Loja</h1><a href="/sobre">Sobre</a><a href="/produtos">Produtos</a><a href="/ofertas">Ofertas</a><a href="/antigo">Antigo</a><a href="/nao-existe">Quebrado</a><a href="/privado/x">Privado</a><img src="/a.png">`,
      }),
    }),
    "/sobre": () => ({
      status: 200,
      body: page({ title: "Sobre", body: `<h1>Sobre</h1><h3>Pulou</h3><a href="/">Home</a>`, head: `<script type="application/ld+json">{invalido</script>` }),
    }),
    "/produtos": () => ({
      status: 200,
      body: page({ title: "Loja Exemplo — Tênis e roupas esportivas", body: `<h1>A</h1><h1>B</h1><a href="/">Home</a>`, head: `<meta name="robots" content="noindex">` }),
    }),
    "/ofertas": () => ({
      status: 200,
      body: page({ title: "Loja Exemplo — Tênis e roupas esportivas", body: `<h1>Ofertas</h1><a href="/">Home</a>` }),
    }),
    "/antigo": () => ({ status: 302, headers: { location: "/antigo2" } }),
    "/antigo2": () => ({ status: 301, headers: { location: "/sobre" } }),
    "/robots.txt": () => ({ status: 200, body: `User-agent: *\nDisallow: /privado/\n`, headers: { "content-type": "text/plain" } }),
  };

  const server = http.createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0];
    const r = routes[path]?.() ?? { status: 404, body: "not found" };
    res.writeHead(r.status, { "content-type": "text/html; charset=utf-8", ...r.headers });
    res.end(r.body ?? "");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise<void>((r) => server.close(() => r())) };
}
