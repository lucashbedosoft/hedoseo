/**
 * Etapa 1, frente imagens, performance, acessibilidade, segurança, redes sociais e celular.
 * Cada caso reproduz um falso positivo achado em site real (docs/pesquisa/2026-12-03-precisao.md)
 * e confere que o problema de verdade continua sendo apontado.
 */
import { describe, expect, it } from "vitest";
import { ALL_CHECKS } from "@/lib/checks";
import { zoomBlocked } from "@/lib/checks/mobile";
import { htmlWireBytes } from "@/lib/checks/performance";
import { sameUrlKey } from "@/lib/checks/social-a11y-security";
import { toIssue } from "@/lib/checks/types";
import { isAboutLink, isPrivacyLink, mediaMatches, parsePage, pickSrcsetCandidate, sizesSlotPx } from "@/lib/crawler/parse";
import type { CrawlResult, FetchResult, PageData, ResourceStatus } from "@/lib/crawler/types";

const ORIGIN = "https://site.com";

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

async function run(id: string, c: CrawlResult) {
  return check(id).run({ crawl: c, htmlPages: c.pages });
}

async function affected(id: string, pages: PageData[], extra: Partial<CrawlResult> = {}) {
  return (await run(id, crawl(pages, extra))).affectedUrls;
}

const res = (kind: ResourceStatus["kind"], usedBy: string, r: Partial<ResourceStatus>): ResourceStatus => ({
  kind,
  status: 200,
  bytes: null,
  contentType: null,
  cacheControl: "max-age=31536000",
  encoding: null,
  usedBy: [usedBy],
  ...r,
});

const NEXT_SET = (name: string) =>
  [640, 750, 828, 1080, 1200, 1920, 2048, 3840].map((w) => `/_next/image?url=%2F${name}&w=${w}&q=75 ${w}w`).join(", ");

describe("imagem que o navegador baixa (srcset, sizes e <picture>)", () => {
  it("sizes com media query: a Rocketseat baixa o 1080w, não o src de reserva w=3840", () => {
    const set = [640, 750, 828, 1080, 1200, 1920, 2048, 3840].map((w) => `https://cdn.sanity.io/x.png?w=${w} ${w}w`).join(", ");
    expect(pickSrcsetCandidate(set, "(min-width: 1024px) 860px, 100vw")).toBe("https://cdn.sanity.io/x.png?w=1080");
    expect(sizesSlotPx("(min-width: 1024px) 860px, 100vw")).toBe(860);
    expect(sizesSlotPx("(max-width: 600px) 100vw, 50vw")).toBe(683);
  });

  it("avatar do backlinko com sizes=150px: o next/image entrega o 640w", () => {
    const p = page(`<img alt="leigh" loading="lazy" width="4000" height="4000" sizes="(max-width: 150px) 100vw, 150px" srcset="${NEXT_SET("leigh.jpg")}" src="/_next/image?url=%2Fleigh.jpg&w=3840&q=75">`);
    expect(p.images[0].src).toContain("w=3840");
    expect(p.images[0].effectiveSrc).toBe(`${ORIGIN}/_next/image?url=%2Fleigh.jpg&w=640&q=75`);
  });

  it("srcset com densidade (1x, 2x) usa o 1x; vírgula dentro da URL (Cloudinary) não quebra a leitura", () => {
    expect(pickSrcsetCandidate("a.png 1x, b.png 2x")).toBe("a.png");
    expect(pickSrcsetCandidate("https://res.cloudinary.com/w_300,h_200/x.jpg 300w, https://res.cloudinary.com/w_1600,h_900/x.jpg 1600w")).toBe(
      "https://res.cloudinary.com/w_1600,h_900/x.jpg",
    );
  });

  it("<picture>: o navegador pega o primeiro <source> WebP/AVIF, não o PNG do <img>", () => {
    const p = page(
      `<picture><source type="image/avif" srcset="/a.avif"><source type="image/webp" srcset="/a-960.webp 960w, /a-1600.webp 1600w" sizes="960px"><img src="/a.png" alt="x"></picture>`,
    );
    expect(p.images[0].effectiveSrc).toBe(`${ORIGIN}/a.avif`);
    const q = page(`<picture><source type="image/jxl" srcset="/a.jxl"><source media="(max-width: 600px)" srcset="/m.webp"><source srcset="/d.webp"><img src="/a.png" alt="x"></picture>`);
    expect(q.images[0].effectiveSrc).toBe(`${ORIGIN}/d.webp`);
  });

  it("media queries simples na tela de 1366 px", () => {
    expect(mediaMatches("(min-width: 1024px)")).toBe(true);
    expect(mediaMatches("(max-width: 767px)")).toBe(false);
    expect(mediaMatches("(min-width: 40em) and (max-width: 90em)")).toBe(true);
    expect(mediaMatches("(prefers-color-scheme: dark)")).toBe(false);
  });

  it("img-too-heavy mede a versão baixada: some o 5.743 KB do fallback e fica o peso real", async () => {
    const set = [640, 1080, 3840].map((w) => `https://cdn.site.com/x.png?w=${w} ${w}w`).join(", ");
    const p = page(`<img alt="x" sizes="(min-width: 1024px) 860px, 100vw" srcset="${set}" src="https://cdn.site.com/x.png?w=3840">`);
    const resources = new Map([
      ["https://cdn.site.com/x.png?w=3840", res("image", p.url, { bytes: 5743 * 1024, contentType: "image/png" })],
      ["https://cdn.site.com/x.png?w=1080", res("image", p.url, { bytes: 334 * 1024, contentType: "image/png" })],
    ]);
    const f = await run("img-too-heavy", crawl([p], { resources }));
    expect(f.affectedUrls).toEqual([p.url]);
    const desc = f.description as { pt: string };
    expect(desc.pt).toContain("w=1080 (334 KB)");
    expect(desc.pt).not.toContain("5743");
  });

  it("img-too-heavy e img-broken ignoram o src de reserva que ninguém baixa (web.dev: fallback 404, srcset 200)", async () => {
    const p = page(`<img alt="x" srcset="/cover_480.png 480w, /cover_1600.png 1600w" src="/cover.png">`);
    const resources = new Map([[`${ORIGIN}/cover.png`, res("image", p.url, { status: 404 })]]);
    expect(await affected("img-broken", [p], { resources })).toEqual([]);
    // problema real continua: a imagem baixada está quebrada
    const q = page(`<img alt="x" src="/sumiu.png">`, "/b");
    const r2 = new Map([[`${ORIGIN}/sumiu.png`, res("image", q.url, { status: 404 })]]);
    expect(await affected("img-broken", [q], { resources: r2 })).toEqual([q.url]);
  });

  it("img-legacy-format: <picture> com WebP e next/image não contam; JPEG pesado de verdade conta", async () => {
    const p = page(
      `<picture><source type="image/webp" srcset="/geo-960.webp 960w"><img src="/geo.png" alt="g"></picture>` +
        `<img alt="l" srcset="${NEXT_SET("leigh.jpg")}" sizes="150px" src="/_next/image?url=%2Fleigh.jpg&w=3840&q=75">`,
    );
    const resources = new Map([
      [`${ORIGIN}/geo.png`, res("image", p.url, { bytes: 457 * 1024, contentType: "image/png" })],
      [`${ORIGIN}/_next/image?url=%2Fleigh.jpg&w=640&q=75`, res("image", p.url, { bytes: 60 * 1024, contentType: "image/jpeg" })],
    ]);
    expect(await affected("img-legacy-format", [p], { resources })).toEqual([]);
    const q = page(`<img alt="f" src="/foto.jpg">`, "/c");
    const r2 = new Map([[`${ORIGIN}/foto.jpg`, res("image", q.url, { bytes: 120 * 1024, contentType: "image/jpeg" })]]);
    expect(await affected("img-legacy-format", [q], { resources: r2 })).toEqual([q.url]);
  });
});

describe("img-no-dimensions", () => {
  it("não acusa next/image fill, aspect-ratio, altura no style nem <picture> com <source> dimensionado", async () => {
    const p = page(
      `<div style="position:relative"><img alt="" src="/a.jpg" style="position:absolute;height:100%;width:100%;left:0;top:0;color:transparent"></div>` +
        `<img alt="" src="/b.jpg" style="aspect-ratio: 16/9; width: 100%">` +
        `<img alt="" src="/c.jpg" style="width:300px;height:200px">` +
        `<picture><source srcset="/d.webp" width="800" height="600" type="image/webp"><img src="/d.jpg" alt=""></picture>`,
    );
    expect(p.images.every((i) => i.hasDimensions)).toBe(true);
    expect(await affected("img-no-dimensions", [p])).toEqual([]);
  });

  it("acusa imagens sem tamanho nenhum (largura só no style não reserva a altura)", async () => {
    const p = page(`<img alt="" src="/a.jpg"><img alt="" src="/b.jpg" style="max-width:100%;height:auto">`);
    expect(await affected("img-no-dimensions", [p])).toEqual([p.url]);
    expect(check("img-no-dimensions").severity).toBe("notice");
  });
});

describe("img-first-lazy acha o banner de verdade", () => {
  it("Hostinger: hero em preload com fetchpriority=high; o selo Visa lazy da tabela de preços não conta", async () => {
    const p = page(
      `<!doctype html><html><head><link rel="preload" as="image" href="https://cdn.site.com/hero.webp" fetchpriority="high"></head><body>` +
        `<h1>Planos</h1><div class="h-pricing-table__footer-container"><table><tr><td><img src="https://cdn.site.com/visa.png" loading="lazy" alt="Visa"></td></tr></table></div>` +
        `<img src="https://cdn.site.com/card.png" loading="lazy" alt="Card" fetchpriority="low"><h2>Compare</h2></body></html>`,
    );
    expect(p.preloadImages).toEqual(["https://cdn.site.com/hero.webp"]);
    expect(await affected("img-first-lazy", [p])).toEqual([]);
  });

  it("Analog: avatar de 96 px do autor (cropped-photo-96x96.png) não é banner", async () => {
    const p = page(`<h1>Notas de campo</h1><img src="/wp-content/uploads/cropped-photo-96x96.png" class="last-posts__author-img" loading="lazy" alt="">`);
    expect(await affected("img-first-lazy", [p])).toEqual([]);
    const q = page(`<h1>Post</h1><img src="https://secure.gravatar.com/avatar/abc?s=96" loading="lazy" alt="">`, "/q");
    expect(await affected("img-first-lazy", [q])).toEqual([]);
  });

  it("MDN: imagem lazy depois de várias seções (H2) fica longe da primeira tela", async () => {
    const p = page(`<h1>Resources for Developers</h1><h2>Featured</h2><p>texto</p><h2>Latest news</h2><img src="/mdn_contributor.png" width="512" height="323" loading="lazy" alt="">`);
    expect(await affected("img-first-lazy", [p])).toEqual([]);
  });

  it("imagem lazy depois de um parágrafo de abertura (Rocketseat) não é tratada como banner", async () => {
    const words = Array.from({ length: 60 }, (_, i) => `palavra${i}`).join(" ");
    const p = page(`<h1>O menor preço do ano</h1><p>${words}</p><img src="/banner-1720x256.png" loading="lazy" alt=""><h2>Mais</h2>`);
    expect(await affected("img-first-lazy", [p])).toEqual([]);
  });

  it("backlinko.com/blog: a imagem logo abaixo do H1 é o LCP e está lazy (caso real continua)", async () => {
    const p = page(
      `<h1>Backlinko Blog</h1><p>Latest research, trends, and best practices across digital marketing.</p>` +
        `<picture><source type="image/webp" srcset="/scale-content-960x502.webp 960w"><img src="/scale-content.png" loading="lazy" alt="Scale content"></picture>` +
        `<h2>How to Scale Content Creation</h2><img src="/x.png" loading="lazy" alt="">`,
      "/blog",
    );
    const f = await run("img-first-lazy", crawl([p]));
    expect(f.affectedUrls).toEqual([p.url]);
    expect((f.description as { pt: string }).pt).toContain("/scale-content-960x502.webp");
    expect(check("img-first-lazy").severity).toBe("notice");
  });

  it("imagem com fetchpriority=high é o banner: só acusa se ela mesma estiver lazy", async () => {
    const ok = page(`<img src="/logo.png" width="40" height="40" alt=""><img src="/hero.jpg" fetchpriority="high" alt="">`);
    const bad = page(`<h1>x</h1><img src="/hero.jpg" fetchpriority="high" loading="lazy" alt="">`, "/b");
    expect(await affected("img-first-lazy", [ok, bad])).toEqual([bad.url]);
  });

  it("na página medida pelo PageSpeed, quem fala é o lh-lcp-image (sem palpite repetido)", async () => {
    const p = page(`<h1>x</h1><img src="/hero.jpg" loading="lazy" alt="">`);
    const pageSpeed = { url: p.url, strategy: "mobile" as const, field: null, scores: {}, audits: {} };
    expect(await affected("img-first-lazy", [p], { pageSpeed })).toEqual([]);
  });
});

describe("img-empty-src", () => {
  it("<img> sem src com data-src é placeholder de lazy-load (Zerezes, Vercel): não acusa", async () => {
    const p = page(
      `<img alt="" width="800" height="600" loading="lazy" data-src="/real.jpg">` +
        `<img aria-hidden="true" alt="" data-user-display-cache-avatar width="32" height="32">` +
        `<img src="" data-src="/next-article.jpg" alt="">`,
    );
    expect(await affected("img-empty-src", [p])).toEqual([]);
  });

  it('src="" escrito no HTML continua sendo apontado, como aviso leve', async () => {
    const p = page(`<img src="" alt="foto">`);
    expect(p.images[0].emptySrc).toBe(true);
    expect(await affected("img-empty-src", [p])).toEqual([p.url]);
    expect(check("img-empty-src").severity).toBe("notice");
    expect(check("img-empty-src").description).not.toMatch(/pedir a própria página/);
  });
});

describe("imagens decorativas (para o img-missing-alt)", () => {
  it("aria-hidden, role=presentation/none e pixel 1x1 são decorativas; foto normal não", () => {
    const p = page(
      `<img src="/a.png" aria-hidden="true"><div aria-hidden="true"><img src="/b.png"></div><img src="/c.png" role="presentation">` +
        `<img src="/d.png" role="none"><img src="https://px.ads.com/t.gif" width="1" height="1"><img src="/foto.jpg">`,
    );
    expect(p.images.map((i) => i.decorative)).toEqual([true, true, true, true, true, false]);
  });
});

describe("large-html usa o tamanho comprimido", () => {
  const big = (kb: number) => `<!doctype html><html><body>${"<div class=\"card\">texto repetido</div>".repeat(Math.ceil((kb * 1024) / 38))}</body></html>`;
  /** Página com o HTML grande só no fetch (o parse do conteúdo não importa aqui e seria lento). */
  const heavy = (path: string, kb: number, fetch: Partial<FetchResult>): PageData => {
    const p = page("<p>x</p>", path);
    const body = big(kb);
    return { ...p, fetch: { ...p.fetch, body, bytes: Buffer.byteLength(body), ...fetch } };
  };

  it("Ahrefs: 813 KB aberto e 52 KB pela rede não é HTML pesado", async () => {
    const p = heavy("/", 813, { headers: { "content-type": "text/html", "content-encoding": "br" }, transferBytes: 52 * 1024 });
    expect(await affected("large-html", [p])).toEqual([]);
  });

  it("sem o tamanho medido, comprime o HTML aqui (Wix 1,43 MB aberto não passa do limite)", async () => {
    const p = heavy("/", 1430, { headers: { "content-type": "text/html", "content-encoding": "gzip" } });
    expect(htmlWireBytes(p)).toBeLessThan(100 * 1024);
    expect(await affected("large-html", [p])).toEqual([]);
  });

  it("acusa HTML grande de verdade: 400 KB comprimidos, ou 400 KB sem compressão", async () => {
    const a = heavy("/a", 2000, { headers: { "content-type": "text/html", "content-encoding": "br" }, transferBytes: 400 * 1024 });
    const b = heavy("/b", 400, { headers: { "content-type": "text/html" } });
    const f = await run("large-html", crawl([a, b]));
    expect(f.affectedUrls).toEqual([a.url, b.url]);
    expect((f.description as { pt: string }).pt).toContain("400 KB comprimido");
    expect(check("large-html").description).not.toMatch(/demora(m)? para baixar/);
  });
});

describe("uncompressed-assets só olha arquivos do próprio site", () => {
  it("adsbygoogle.js (AdSense) sem compressão não é problema do dono; JS do site e do subdomínio é", async () => {
    const p = page(`<p>x</p>`);
    const big = { bytes: 80 * 1024, contentType: "application/javascript" };
    const resources = new Map([
      ["https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js", res("script", p.url, big)],
      [`${ORIGIN}/app.js`, res("script", p.url, big)],
      ["https://static.site.com/style.css", res("style", p.url, { ...big, contentType: "text/css" })],
    ]);
    const f = await run("uncompressed-assets", crawl([p], { resources }));
    const desc = (f.description as { pt: string }).pt;
    expect(desc).toContain("/app.js");
    expect(desc).toContain("static.site.com/style.css");
    expect(desc).not.toContain("adsbygoogle");
  });
});

describe("viewport: responsivo e zoom são coisas diferentes", () => {
  it("width=device-width com maximum-scale=1 (Vercel, blogdafeira) é responsivo, mas bloqueia o zoom", async () => {
    const p = page(`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"></head><body>x</body></html>`);
    expect(await affected("viewport-not-responsive", [p])).toEqual([]);
    expect(await affected("viewport-zoom-blocked", [p])).toEqual([p.url]);
    expect(check("viewport-zoom-blocked").category).toBe("accessibility");
    expect(check("viewport-zoom-blocked").severity).toBe("notice");
  });

  it("largura fixa é não responsivo; zoom liberado (maximum-scale=5) não é bloqueio", async () => {
    const fixed = page(`<!doctype html><html><head><meta name="viewport" content="width=1024"></head><body>x</body></html>`);
    expect(await affected("viewport-not-responsive", [fixed])).toEqual([fixed.url]);
    expect(zoomBlocked("width=device-width, initial-scale=1, maximum-scale=5")).toBe(false);
    expect(zoomBlocked("width=device-width, user-scalable=no")).toBe(true);
    expect(zoomBlocked("width=device-width, user-scalable=0")).toBe(true);
    expect(zoomBlocked("width=device-width, maximum-scale=1.0")).toBe(true);
  });
});

describe("links e botões sem nome", () => {
  it("Nubank e feitodeno: botões e links aria-hidden (setas e clones de carrossel) não contam", () => {
    const p = page(
      `<button aria-hidden="true" aria-label="" tabindex="-1"><svg></svg></button>` +
        `<div class="swiper-slide" aria-hidden="true"><a href="/produto" tabindex="-1"><img src="/p.jpg" alt=""></a></div>` +
        `<nav inert><a href="/menu"><svg></svg></a></nav><div hidden><button></button></div><div style="display:none"><a href="/x"></a></div>` +
        `<template><a href="/t"></a><button></button></template>`,
    );
    expect(p.emptyLinks).toEqual([]);
    expect(p.buttonsWithoutText).toBe(0);
  });

  it("aceita aria-label, aria-labelledby, title, alt, <title> de SVG e texto só para leitor de tela", () => {
    const p = page(
      `<a href="/a" aria-label="Instagram"><svg></svg></a><a href="/b" aria-labelledby="lb"><svg></svg></a><span id="lb">X</span>` +
        `<a href="/c" title="Busca"><i class="icon"></i></a><a href="/d"><img src="/i.png" alt="Facebook"></a>` +
        `<a href="/e"><svg><title>LinkedIn</title></svg></a><a href="/f"><span class="sr-only">Abrir menu</span><svg></svg></a>` +
        `<button><svg aria-label="Fechar"></svg></button>`,
    );
    expect(p.emptyLinks).toEqual([]);
    expect(p.buttonsWithoutText).toBe(0);
  });

  it("Ahrefs: <a><button><svg> de rede social sem nome conta uma vez só, como link", () => {
    const p = page(`<a href="https://twitter.com/ahrefs"><button><svg></svg></button></a><a href="https://facebook.com/ahrefs"><button><svg></svg></button></a>`);
    expect(p.emptyLinks).toEqual(["https://twitter.com/ahrefs", "https://facebook.com/ahrefs"]);
    expect(p.buttonsWithoutText).toBe(0);
  });

  it("texto que está aria-hidden não dá nome ao link; botão só com ícone continua sendo apontado", () => {
    const p = page(`<a href="/contatos"><h5 aria-hidden="true">Canais</h5></a><button class="close"><svg></svg></button>`);
    expect(p.emptyLinks).toEqual([`${ORIGIN}/contatos`]);
    expect(p.buttonsWithoutText).toBe(1);
  });

  it("campo escondido (display:none, como no KaBuM) não precisa de rótulo", () => {
    const p = page(`<input type="text" style="display:none"><div hidden><input type="text"></div><input type="email" placeholder="E-mail">`);
    expect(p.inputsWithoutLabel).toBe(1);
  });
});

describe("a11y-duplicate-ids", () => {
  it("MDN: ids repetidos dentro de <template shadowrootmode> ficam em escopos separados", async () => {
    const p = page(
      `<mdn-a><template shadowrootmode="open"><span id="label">a</span></template></mdn-a>` +
        `<mdn-b><template shadowrootmode="open"><span id="label">b</span></template></mdn-b><i id=""></i><b id=""></b>`,
    );
    expect(p.duplicateIds).toEqual([]);
    expect(await affected("a11y-duplicate-ids", [p])).toEqual([]);
  });

  it("id repetido de verdade continua sendo apontado", async () => {
    const p = page(`<div id="pricing"></div><section id="pricing"></section>`);
    expect(await affected("a11y-duplicate-ids", [p])).toEqual([p.url]);
  });
});

describe("Referrer-Policy e target=_blank viram dica", () => {
  it("aparecem como dica (sem peso na nota) e com o texto atualizado", async () => {
    const p = page(`<a href="https://outro.com" target="_blank">Outro</a>`);
    for (const id of ["no-referrer-policy", "unsafe-target-blank"]) {
      const c = check(id);
      expect(c.advisory).toBe(true);
      const issue = toIssue(c, await run(id, crawl([p])));
      expect(issue?.advisory).toBe(true);
      expect(issue?.description).not.toMatch(/pode ser enviado a outros sites/);
    }
  });
});

describe("links de privacidade e de 'sobre' (para no-privacy-policy e no-about-page)", () => {
  it("aceita política em outro domínio (g1, backlinko) e páginas com outros nomes (A Marca, /sobre)", () => {
    expect(isPrivacyLink({ url: "https://privacidade.globo.com/privacy-policy/", text: "política de privacidade" })).toBe(true);
    expect(isPrivacyLink({ url: "https://www.semrush.com/company/legal/privacy-policy/", text: "Privacy Notice" })).toBe(true);
    expect(isPrivacyLink({ url: "https://www.kabum.com.br/privacidade", text: "Políticas de Privacidade" })).toBe(true);
    expect(isAboutLink({ url: "https://www.feitodeno.com.br/a-marca", text: "A Marca" })).toBe(true);
    expect(isAboutLink({ url: "https://www.kabum.com.br/sobre", text: "Sobre o KaBuM!" })).toBe(true);
    expect(isAboutLink({ url: "https://loja.com/pagina", text: "Nossa História" })).toBe(true);
    expect(isAboutLink({ url: "https://loja.com/our-story", text: "Story" })).toBe(true);
  });

  it("a seção de notícias /politica/ não é política de privacidade", () => {
    expect(isPrivacyLink({ url: "https://g1.globo.com/politica/", text: "Política" })).toBe(false);
    expect(isAboutLink({ url: "https://g1.globo.com/politica/", text: "Política" })).toBe(false);
  });
});

describe("og-url-mismatch compara URLs normalizadas", () => {
  it("acento x %C3%A9, barra final e host em maiúsculas são o mesmo endereço (feitodeno)", async () => {
    const p = page(
      `<!doctype html><html><head><link rel="canonical" href="https://site.com/categoria/coleção"><meta property="og:url" content="https://SITE.com/categoria/cole%C3%A7%C3%A3o/"></head><body>x</body></html>`,
      "/categoria/cole%C3%A7%C3%A3o",
    );
    expect(sameUrlKey("https://SITE.com/a%C3%A7/", ORIGIN)).toBe(sameUrlKey("https://site.com/aç", ORIGIN));
    expect(await affected("og-url-mismatch", [p])).toEqual([]);
  });

  it("og:url de outra página (a home em todas) continua sendo apontado", async () => {
    const p = page(`<!doctype html><html><head><meta property="og:url" content="https://site.com/"></head><body>x</body></html>`, "/produto");
    expect(await affected("og-url-mismatch", [p])).toEqual([p.url]);
  });
});
