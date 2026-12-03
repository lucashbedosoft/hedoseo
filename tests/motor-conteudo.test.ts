/**
 * Etapa 1 (motor confiável), frente de conteúdo, on-page, schema, indexação e IA.
 * Cada caso reproduz um falso positivo (ou falso negativo) achado em site real
 * (docs/pesquisa/2026-12-03-precisao.md) com HTML mínimo, e confere que o problema de
 * verdade continua sendo apontado.
 */
import { describe, expect, it } from "vitest";
import { runChecks } from "@/lib/audit";
import { ALL_CHECKS } from "@/lib/checks";
import { isArticle } from "@/lib/checks/article";
import { CHECK_EN } from "@/lib/checks/en";
import { validHtmlLang } from "@/lib/checks/indexing-extra";
import { parsePage } from "@/lib/crawler/parse";
import { parseRobots } from "@/lib/crawler/robots";
import type { CrawlResult, PageData, RedirectHop } from "@/lib/crawler/types";
import { buildGeo } from "@/lib/geo";
import type { Issue } from "@/lib/report-types";

const ORIGIN = "https://site.com.br";
const words = (n: number, seed = "texto") => Array.from({ length: n }, (_, i) => `${seed}${i % 97}`).join(" ");

type PageOpts = { depth?: number; status?: number; requested?: string; redirectChain?: RedirectHop[]; headers?: Record<string, string> };

function page(path: string, html: string, o: PageOpts = {}): PageData {
  const url = `${ORIGIN}${path}`;
  return parsePage(
    {
      url: o.requested ?? url,
      finalUrl: url,
      status: o.status ?? 200,
      redirectChain: o.redirectChain ?? [],
      headers: { "content-type": "text/html; charset=utf-8", ...o.headers },
      body: html,
      bytes: Buffer.byteLength(html),
      ttfbMs: 50,
      totalMs: 100,
    },
    ORIGIN,
    o.depth ?? 1,
  );
}

const doc = (o: { head?: string; body: string; bodyAttrs?: string; lang?: string; title?: string }) =>
  `<!doctype html><html lang="${o.lang ?? "pt-BR"}"><head><meta charset="utf-8"><title>${o.title ?? "Página de exemplo do site"}</title>${o.head ?? ""}</head><body ${o.bodyAttrs ?? ""}>${o.body}</body></html>`;

function crawlOf(pages: PageData[], extra: Partial<CrawlResult> = {}): CrawlResult {
  return {
    startUrl: `${ORIGIN}/`,
    origin: ORIGIN,
    pages,
    robots: parseRobots(`${ORIGIN}/robots.txt`, 404, "", "Hedoseo-Bot"),
    sitemap: { sources: [], urls: [] },
    linkStatus: new Map(),
    inlinks: new Map(),
    blockedByRobots: [],
    durationMs: 0,
    ...extra,
  };
}

async function run(crawl: CrawlResult, ids: string[], lang: "pt" | "en" = "pt"): Promise<Record<string, Issue | undefined>> {
  const checks = ALL_CHECKS.filter((c) => ids.includes(c.id));
  expect(checks.map((c) => c.id).sort()).toEqual([...ids].sort());
  const issues = await runChecks(crawl, checks, lang);
  return Object.fromEntries(ids.map((id) => [id, issues.find((i) => i.id === id)]));
}

const urlsOf = (i: Issue | undefined) => i?.affectedUrls ?? [];

const home = (body = `<h1>Início</h1><p>${words(300)}</p>`, head = "") => page("/", doc({ body, head }), { depth: 0 });

describe("checks que o Google desmentiu", () => {
  it("razão texto/HTML e título igual ao H1 saíram do motor", () => {
    const ids = ALL_CHECKS.map((c) => c.id);
    expect(ids).not.toContain("low-text-ratio");
    expect(ids).not.toContain("title-same-as-h1");
  });

  it("heurísticas de opinião viram dica (sem peso na nota)", () => {
    const advisory = [
      "h1-multiple",
      "h1-too-long",
      "h2-missing",
      "heading-level-skip",
      "thin-content",
      "llms-txt-missing",
      "llms-txt-invalid",
      "schema-deprecated",
      "schema-org-no-sameas",
      "schema-breadcrumbs-missing",
      "ai-long-blocks",
      "ai-outdated-content",
      "ai-thin-indexable",
      "ai-training-bots-blocked",
      "ai-no-entity-schema",
      "no-about-page",
      "no-contact-page",
      "noindex-linked-internally",
    ];
    for (const id of advisory) expect(ALL_CHECKS.find((c) => c.id === id)?.advisory, id).toBe(true);
  });

  it("título longo e tamanho da meta description viram notice com texto preciso", () => {
    const t = ALL_CHECKS.find((c) => c.id === "title-too-long")!;
    const d = ALL_CHECKS.find((c) => c.id === "meta-description-length")!;
    expect(t.severity).toBe("notice");
    expect(d.severity).toBe("notice");
    expect(t.description).toMatch(/pixels/);
    expect(t.description).toMatch(/reescreve/);
    expect(CHECK_EN["title-too-long"].description).toMatch(/rewrites/);
    expect(d.description).toMatch(/escreve o próprio/);
  });

  it("H1 feito de logo vale pelo alt; H1 só com ícone sem texto sai como 'H1 sem texto'", async () => {
    const logo = page("/a", doc({ body: `<h1><img src="/logo.png" alt="Loja Tal"></h1><p>${words(50)}</p>` }));
    const icone = page("/b", doc({ body: `<h1 class="logo"><svg viewBox="0 0 10 10"><path d="M0 0"/></svg></h1><p>${words(50)}</p>` }));
    expect(logo.headings[0].text).toBe("Loja Tal");
    const r = await run(crawlOf([home(), logo, icone]), ["h1-missing"]);
    expect(urlsOf(r["h1-missing"])).toEqual([icone.url]);
    expect(r["h1-missing"]!.description).toMatch(/existe, mas não tem texto/);
  });

  it("vários H1 saem como dica, com o que o Google disse", async () => {
    const p = page("/a", doc({ body: `<h1>Um</h1><h1>Dois</h1><p>${words(50)}</p>` }));
    const r = await run(crawlOf([home(), p]), ["h1-multiple"]);
    expect(r["h1-multiple"]).toMatchObject({ advisory: true, affectedUrls: [p.url] });
    expect(r["h1-multiple"]!.description).toMatch(/não é problema/);
  });
});

describe("artigos: só páginas que são artigo", () => {
  // g1: NewsArticle em microdata, autor em itemprop=author com <meta itemprop=name>
  const g1 = page(
    "/sp/sao-paulo/noticia/2026/12/03/materia.ghtml",
    doc({
      head: `<meta property="og:type" content="article">`,
      body: `<main><div itemscope itemtype="http://schema.org/NewsArticle">
<h1 itemprop="headline">Facções estão em mais da metade das cidades</h1>
<meta itemprop="datePublished" content="2026-12-03T08:00:05-03:00">
<span itemprop="author" itemscope itemtype="https://schema.org/Person"><meta itemprop="name" content="Paula Paiva Paulo"><meta itemprop="url" content="https://site.com.br/autores/paula/"></span>
<div itemprop="image" itemscope itemtype="https://schema.org/ImageObject"><meta itemprop="url" content="https://site.com.br/a.jpg"></div>
<p>${words(400)}</p></div></main>`,
    }),
  );

  it("g1: NewsArticle em microdata vira nó de schema, com autor e data", async () => {
    const news = g1.schema?.find((s) => s.type === "NewsArticle");
    expect(news).toMatchObject({ source: "microdata" });
    expect(news?.props.headline).toMatch(/Facções/);
    expect(g1.schema?.find((s) => s.type === "Person")).toMatchObject({ parentKey: "author" });
    const r = await run(crawlOf([home(), g1]), ["article-no-author", "article-no-date", "schema-article-missing", "schema-article-incomplete"]);
    expect(r["article-no-author"]).toBeUndefined();
    expect(r["article-no-date"]).toBeUndefined();
    expect(r["schema-article-missing"]).toBeUndefined();
    expect(r["schema-article-incomplete"]).toBeUndefined();
  });

  it("post de verdade sem autor continua apontado", async () => {
    const coluna = page(
      "/blog/coluna/post/2026/12/03/opiniao.ghtml",
      doc({
        head: `<meta property="og:type" content="article">`,
        body: `<div itemscope itemtype="http://schema.org/BlogPosting"><h1 itemprop="headline">Opinião da semana</h1><time itemprop="datePublished" datetime="2026-12-03">3 dez</time><p>${words(400)}</p></div>`,
      }),
    );
    const r = await run(crawlOf([home(), coluna]), ["article-no-author", "article-no-date"]);
    expect(urlsOf(r["article-no-author"])).toEqual([coluna.url]);
    expect(r["article-no-date"]).toBeUndefined();
  });

  it("Analog (rockcontent): listagens CollectionPage, categoria e post-type não são artigo", async () => {
    const listing = (path: string) =>
      page(
        path,
        doc({
          head: `<meta property="og:type" content="website"><meta property="article:published_time" content="2023-01-01">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"CollectionPage","name":"Blog"},{"@type":"BreadcrumbList","itemListElement":[]}]}</script>`,
          body: `<h1>Blog</h1>${Array.from({ length: 5 }, (_, i) => `<article><h2>Post ${i}</h2><p>${words(30)}</p></article>`).join("")}`,
        }),
      );
    const pages = [listing("/blog/br/"), listing("/blog/br/category/ia/"), listing("/blog/br/post-type/noticias-pt/")];
    for (const p of pages) expect(isArticle(p), p.url).toBe(false);
    const r = await run(crawlOf([home(), ...pages]), ["article-no-author", "article-no-date", "schema-article-missing", "ai-outdated-content"]);
    expect(Object.values(r).filter(Boolean)).toEqual([]);
  });

  it("blogdafeira: /contato/ e /distritos/ (páginas do WordPress com og:type=article) não são artigo", async () => {
    const wpPage = (path: string) =>
      page(
        path,
        doc({
          head: `<meta property="og:type" content="article"><meta property="article:published_time" content="2013-04-02T18:44:54+00:00"><meta property="article:modified_time" content="2019-03-27T04:11:09+00:00">`,
          bodyAttrs: `class="wp-singular page-template-default page page-id-18 wp-theme-kallyas" itemscope itemtype="https://schema.org/WebPage"`,
          body: `<h1 itemprop="headline">Contato</h1><p>${words(80)}</p>`,
        }),
      );
    const contato = wpPage("/home/contato/");
    const distritos = wpPage("/home/distritos/");
    expect(contato.wpTemplate).toBe("page");
    const r = await run(crawlOf([home(), contato, distritos]), ["article-no-author", "article-no-date", "schema-article-missing", "ai-outdated-content"]);
    expect(Object.values(r).filter(Boolean)).toEqual([]);

    // o post do mesmo site continua sendo artigo
    const post = page(
      "/home/2026/12/03/bahia-volta/",
      doc({
        head: `<meta property="og:type" content="article"><meta property="article:published_time" content="2019-12-03T13:19:41+00:00">`,
        bodyAttrs: `class="wp-singular post-template-default single single-post postid-74826 wp-theme-kallyas"`,
        body: `<h1>Bahia volta ao 5º lugar</h1><p>${words(300)}</p>`,
      }),
    );
    expect(post.wpTemplate).toBe("post");
    const r2 = await run(crawlOf([home(), post]), ["article-no-author", "schema-article-missing", "ai-outdated-content"]);
    expect(urlsOf(r2["article-no-author"])).toEqual([post.url]);
    expect(urlsOf(r2["schema-article-missing"])).toEqual([post.url]);
    expect(r2["ai-outdated-content"]).toMatchObject({ advisory: true, affectedUrls: [post.url] });
  });

  it("autor por rel=author, link /autores/, bloco de assinatura ou \"Por Fulano\"; data em <time> ou no texto", async () => {
    const art = (path: string, extra: string) =>
      page(path, doc({ head: `<meta property="og:type" content="article">`, body: `<article><h1>Matéria</h1>${extra}<p>${words(300)}</p></article>` }));
    const pages = [
      art("/n/1", `<a rel="author" href="/equipe/ana">Ana</a> <time datetime="2026-01-02">2 jan</time>`),
      art("/n/2", `<a href="/autores/paula-paiva/">Paula Paiva</a> <p>Publicado em 03/12/2026</p>`),
      art("/n/3", `<div class="wd-author">Jeremy Wagner</div> <p>Last updated 2023-07-27 UTC.</p>`),
      art("/n/4", `<p>Por Raoni Alves, g1 Rio</p> <p>Atualizado em 3 de dezembro de 2026</p>`),
    ];
    const r = await run(crawlOf([home(), ...pages]), ["article-no-author", "article-no-date"]);
    expect(r["article-no-author"]).toBeUndefined();
    expect(r["article-no-date"]).toBeUndefined();
  });
});

describe("schema Article", () => {
  it("web.dev: Article com headline vazio na home e em página de seção é tipo errado, não 'campos faltando'", async () => {
    const emptyArticle = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":""}</script>`;
    const h = page("/", doc({ head: emptyArticle, body: `<h1>web.dev</h1><p>${words(300)}</p>` }), { depth: 0 });
    const learn = page("/learn", doc({ head: emptyArticle, body: `<h1>Learn</h1><p>${words(300)}</p>` }));
    const post = page(
      "/articles/typography",
      doc({
        head: `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","dateModified":"2023-07-27","headline":"Adapting typography"}</script>`,
        body: `<h1>Adapting typography</h1><div class="wd-author">Jeremy</div><p>${words(300)}</p>`,
      }),
    );
    // página de seção com Article só com título ({"headline": "JavaScript"}): não é artigo, nada é cobrado
    const hub = page(
      "/javascript",
      doc({ head: `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"JavaScript"}</script>`, body: `<h1>JavaScript</h1><p>${words(300)}</p>` }),
    );
    expect(isArticle(hub)).toBe(false);
    const r = await run(crawlOf([h, learn, post, hub]), ["schema-article-wrong-type", "schema-article-incomplete", "article-no-author", "article-no-date"]);
    expect(urlsOf(r["schema-article-wrong-type"]).sort()).toEqual([h.url, learn.url].sort());
    // o post de verdade, sem image/author/datePublished: notice com "recomendados"
    expect(r["schema-article-incomplete"]).toMatchObject({ severity: "notice", affectedUrls: [post.url] });
    expect(r["schema-article-incomplete"]!.description).toMatch(/recomendados/);
    expect(r["schema-article-incomplete"]!.description).toMatch(/não exige nenhum campo/);
    expect(r["schema-article-incomplete"]!.title).toMatch(/recomendados/);
    expect(r["article-no-author"]).toBeUndefined();
    expect(r["article-no-date"]).toBeUndefined();
    const en = await run(crawlOf([h, learn, post]), ["schema-article-incomplete"], "en");
    expect(en["schema-article-incomplete"]!.description).toMatch(/^Recommended fields missing/);
  });
});

describe("schema Product e Organization", () => {
  it("Hostinger: Product como itemOffered de uma oferta não é cobrado; Product principal sem preço é", async () => {
    const catalog = page(
      "/br/precos",
      doc({
        head: `<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"OfferCatalog","itemListElement":[{"@type":"Offer","price":"9.99","priceCurrency":"BRL","itemOffered":{"@type":"Product","name":"Premium"}}]}]}</script>`,
        body: `<h1>Preços</h1><p>${words(300)}</p>`,
      }),
    );
    const byId = page(
      "/br/vps",
      doc({
        head: `<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","@id":"#vps","name":"VPS"},{"@type":"AggregateOffer","lowPrice":"20","priceCurrency":"BRL","itemOffered":{"@id":"#vps"}}]}</script>`,
        body: `<h1>VPS</h1><p>${words(300)}</p>`,
      }),
    );
    const bare = page(
      "/br/produto",
      doc({ head: `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Sem preço"}</script>`, body: `<h1>Produto</h1><p>${words(300)}</p>` }),
    );
    expect(catalog.schema?.find((s) => s.type === "Product")?.parentKey).toBe("itemOffered");
    const r = await run(crawlOf([home(), catalog, byId, bare]), ["schema-product-incomplete"]);
    expect(urlsOf(r["schema-product-incomplete"])).toEqual([bare.url]);
  });

  it("sameAs: basta uma empresa com sameAs (subtipo, @graph); Organization citada como provider não conta", async () => {
    const graph = home(
      `<h1>Hostinger</h1><p>${words(300)}</p>`,
      `<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":"#org","name":"Hostinger","sameAs":["https://facebook.com/h"],"logo":"https://x/logo.png"},{"@type":"Service","provider":{"@type":"Organization","name":"Hostinger"}}]}</script>`,
    );
    const local = home(
      `<h1>Dentista</h1><p>${words(300)}</p>`,
      `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Dentist","name":"Rossi","sameAs":"https://instagram.com/rossi"}</script>`,
    );
    const none = home(`<h1>Loja</h1><p>${words(300)}</p>`, `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Loja"}</script>`);
    expect((await run(crawlOf([graph]), ["schema-org-no-sameas"]))["schema-org-no-sameas"]).toBeUndefined();
    expect((await run(crawlOf([local]), ["schema-org-no-sameas"]))["schema-org-no-sameas"]).toBeUndefined();
    expect((await run(crawlOf([none]), ["schema-org-no-sameas"]))["schema-org-no-sameas"]).toMatchObject({ advisory: true, affectedUrls: [none.url] });
  });

  it("g1: logo na Organization principal basta; parentOrganization só com @id não é cobrada", async () => {
    const g1home = home(
      `<h1>g1</h1><p>${words(300)}</p>`,
      `<script type="application/ld+json">{"@type":"Organization","@context":"http://schema.org","name":"G1","logo":{"@type":"ImageObject","url":"https://x/g1.png"},"parentOrganization":{"@type":"Organization","@id":"https://redeglobo.globo.com/"}}</script>`,
    );
    const r = await run(crawlOf([g1home]), ["schema-org-no-logo", "schema-organization-incomplete"]);
    expect(r["schema-org-no-logo"]).toBeUndefined();
    expect(r["schema-organization-incomplete"]).toBeUndefined();
  });
});

describe("JSON-LD com \"type\" no lugar de \"@type\"", () => {
  it("g1: com @context do schema.org, \"type\" é apelido válido de \"@type\" (o validador do schema.org aceita)", async () => {
    const p = home(
      `<h1>g1</h1><p>${words(300)}</p>`,
      `<script type="application/ld+json">{"@context":"http://schema.org","type":"WebPage","name":"g1","url":"https://g1.globo.com/"}</script>`,
    );
    expect(p.schema?.map((s) => s.type)).toContain("WebPage");
    expect(p.jsonLd[0].types).toContain("WebPage");
    const r = await run(crawlOf([p]), ["schema-type-missing"]);
    expect(r["schema-type-missing"]).toBeUndefined();
  });

  it("sem @context, \"type\" não vale nada: check novo aponta", async () => {
    const p = home(`<h1>Loja</h1><p>${words(300)}</p>`, `<script type="application/ld+json">{"type":"Organization","name":"Loja"}</script>`);
    const r = await run(crawlOf([p]), ["schema-type-missing"]);
    expect(r["schema-type-missing"]).toMatchObject({ severity: "warning", affectedUrls: [p.url] });
    expect(r["schema-type-missing"]!.description).toContain('"Organization"');
  });

  it("JSON-LD quebrado: atenção (não crítico), com o erro na descrição", async () => {
    const p = home(`<h1>x</h1><p>${words(300)}</p>`, `<script type="application/ld+json">{"@context":"http://schema.org", "name": "a",}</script>`);
    const r = await run(crawlOf([p]), ["structured-data-invalid"]);
    expect(r["structured-data-invalid"]).toMatchObject({ severity: "warning" });
    expect(r["structured-data-invalid"]!.description).toContain(p.url);
  });
});

describe("conteúdo quase duplicado: só o conteúdo principal", () => {
  const megamenu = `<header><nav>${Array.from({ length: 400 }, (_, i) => `<a href="/s${i}">Seção ${i} do portal de notícias</a>`).join(" ")}</nav></header>`;
  const footer = `<footer>${words(300, "rodape")}</footer>`;

  it("g1: megamenu gigante igual em páginas diferentes não as torna quase iguais", async () => {
    const a = page("/", doc({ body: `${megamenu}<main><h1>Home</h1><p>${words(200, "home")}</p></main>${footer}` }), { depth: 0 });
    const b = page("/ciencia/", doc({ body: `${megamenu}<main><h1>Ciência</h1><p>${words(200, "ciencia")}</p></main>${footer}` }));
    expect(a.mainWordCount).toBeLessThan(260);
    const r = await run(crawlOf([a, b]), ["near-duplicate-content"]);
    expect(r["near-duplicate-content"]).toBeUndefined();
  });

  it("mesmo conteúdo principal com cabeçalho diferente continua apontado", async () => {
    const body = (h: string) => `<header>${h}</header><main><h1>Implante dentário</h1><p>${words(220, "implante")}</p></main>`;
    const a = page("/implante-dentario-em-santo-andre/", doc({ body: body("Menu A") }));
    const b = page("/implante-dentario-santo-andre/", doc({ body: body("Outro menu B com mais itens") }));
    const r = await run(crawlOf([home(), a, b]), ["near-duplicate-content"]);
    expect(urlsOf(r["near-duplicate-content"]).sort()).toEqual([a.url, b.url].sort());
  });

  it("páginas com menos de 150 palavras principais não entram na comparação", async () => {
    const a = page("/a", doc({ body: `<main><h1>A</h1><p>${words(100, "igual")}</p></main>` }));
    const b = page("/b", doc({ body: `<main><h1>B</h1><p>${words(100, "igual")}</p></main>` }));
    expect(a.mainSimhash).toBeUndefined();
    const r = await run(crawlOf([home(), a, b]), ["near-duplicate-content"]);
    expect(r["near-duplicate-content"]).toBeUndefined();
  });
});

describe("lorem ipsum", () => {
  it("web.dev: exemplo dentro de <pre><code> não conta; texto visível conta", async () => {
    const tutorial = page("/articles/typography", doc({ body: `<h1>Tipografia</h1><pre><code>&lt;p&gt;Lorem ipsum dolor sit amet&lt;/p&gt;</code></pre><p>${words(200)}</p>` }));
    const modelo = page("/sobre", doc({ body: `<h1>Sobre</h1><p>Lorem ipsum dolor sit amet, consectetur.</p>` }));
    const r = await run(crawlOf([home(), tutorial, modelo]), ["lorem-ipsum"]);
    expect(urlsOf(r["lorem-ipsum"])).toEqual([modelo.url]);
  });
});

describe("hreflang", () => {
  const alt = (pairs: [string, string][]) => pairs.map(([l, h]) => `<link rel="alternate" hreflang="${l}" href="${ORIGIN}${h}">`).join("");

  it("Rocketseat/ahrefs: página com canonical para outra não entra nos checks de hreflang", async () => {
    const utm = page(
      "/explore?utm_source=blog",
      doc({ head: `<link rel="canonical" href="${ORIGIN}/explore">${alt([["en", "/explore"], ["x-default", "/explore"]])}`, body: `<h1>Explore</h1>` }),
    );
    const r = await run(crawlOf([home(), utm]), ["hreflang-no-self", "hreflang-no-x-default", "hreflang-no-return"]);
    expect(Object.values(r).filter(Boolean)).toEqual([]);
  });

  it("alvo com 403 (firewall, geobloqueio) não é 'quebrado'; 404 é, e a descrição diz qual par", async () => {
    const p = page("/br", doc({ head: alt([["pt-BR", "/br"], ["tr", "/tr"], ["es", "/es"], ["x-default", "/br"]]), body: `<h1>BR</h1>` }), { depth: 0 });
    const linkStatus = new Map([
      [`${ORIGIN}/tr`, { status: 403 }],
      [`${ORIGIN}/es`, { status: 404 }],
    ]);
    const r = await run(crawlOf([p], { linkStatus }), ["hreflang-broken-target"]);
    expect(urlsOf(r["hreflang-broken-target"])).toEqual([p.url]);
    expect(r["hreflang-broken-target"]!.description).toContain(`es → ${ORIGIN}/es (404)`);
    expect(r["hreflang-broken-target"]!.description).not.toContain("/tr");

    const only403 = await run(crawlOf([p], { linkStatus: new Map([[`${ORIGIN}/tr`, { status: 403 }]]) }), ["hreflang-broken-target"]);
    expect(only403["hreflang-broken-target"]).toBeUndefined();
  });

  it("Analog: x-default que redireciona para uma versão de idioma não é erro; idioma que redireciona é", async () => {
    const tags = alt([["pt", "/blog/br/"], ["en", "/blog/en/"], ["x-default", "/blog/"]]);
    const br = page("/blog/br/", doc({ head: tags, body: `<h1>BR</h1>` }));
    const en = page("/blog/en/", doc({ head: tags, body: `<h1>EN</h1>` }));
    // /blog/ redireciona (301) para /blog/br/: a página rastreada é /blog/br/, pedida como /blog/
    const viaRoot = page("/blog/br/", doc({ head: tags, body: `<h1>BR</h1>` }), { requested: `${ORIGIN}/blog/`, redirectChain: [{ url: `${ORIGIN}/blog/`, status: 301 }] });
    const r = await run(crawlOf([home(), br, en, viaRoot]), ["hreflang-broken-target"]);
    expect(r["hreflang-broken-target"]).toBeUndefined();

    // o mesmo redirecionamento num idioma de verdade é apontado
    const tags2 = alt([["pt", "/blog/br/"], ["en", "/blog/"]]);
    const br2 = page("/blog/br/", doc({ head: tags2, body: `<h1>BR</h1>` }));
    const r2 = await run(crawlOf([home(), br2, viaRoot]), ["hreflang-broken-target"]);
    expect(urlsOf(r2["hreflang-broken-target"])).toEqual([br2.url]);
  });

  it("ahrefs: alvo que é a URL final de outro pedido (/blog → /blog/) está ok", async () => {
    const tags = alt([["en", "/blog/"], ["de", "/de/blog/"], ["x-default", "/blog/"]]);
    const blog = page("/blog/", doc({ head: tags, body: `<h1>Blog</h1>` }), { requested: `${ORIGIN}/blog`, redirectChain: [{ url: `${ORIGIN}/blog`, status: 301 }] });
    const de = page("/de/blog/", doc({ head: tags, body: `<h1>Blog DE</h1>` }));
    const r = await run(crawlOf([home(), blog, de]), ["hreflang-broken-target"]);
    expect(r["hreflang-broken-target"]).toBeUndefined();
  });

  it("web.dev: hreflang para versão com noindex (falso negativo de antes)", async () => {
    const tags = alt([["en", "/learn"], ["ru", "/learn?hl=ru"], ["x-default", "/learn"]]);
    const learn = page("/learn", doc({ head: tags, body: `<h1>Learn</h1>` }));
    const ru = page("/learn?hl=ru", doc({ head: `<meta name="robots" content="noindex">${tags}`, body: `<h1>Learn RU</h1>` }));
    const r = await run(crawlOf([home(), learn, ru]), ["hreflang-to-noindex", "hreflang-no-return"]);
    expect(r["hreflang-to-noindex"]).toMatchObject({ severity: "warning", affectedUrls: [learn.url] });
    expect(r["hreflang-to-noindex"]!.description).toContain(`ru → ${ORIGIN}/learn?hl=ru`);
    // o par com noindex sai só uma vez (não também como "sem link de volta")
    expect(r["hreflang-no-return"]).toBeUndefined();
  });
});

describe("canonical para a mesma página sem parâmetros", () => {
  it("hedoseo /en/pricing?cycle=annual não é problema; canonical para a home é", async () => {
    const pricing = page("/en/pricing", doc({ head: `<link rel="canonical" href="${ORIGIN}/en/pricing">`, body: `<h1>Pricing</h1>` }));
    const annual = page("/en/pricing?cycle=annual", doc({ head: `<link rel="canonical" href="${ORIGIN}/en/pricing">`, body: `<h1>Pricing</h1>` }));
    const depo = page("/depoimentos", doc({ head: `<link rel="canonical" href="${ORIGIN}/">`, body: `<h1>Depoimentos</h1>` }));
    const r = await run(crawlOf([home(), pricing, annual, depo]), ["canonical-points-elsewhere"]);
    expect(urlsOf(r["canonical-points-elsewhere"])).toEqual([depo.url]);
  });

  it("variante com parâmetro apontando para versão sem parâmetro com noindex continua apontada", async () => {
    const target = page("/lista", doc({ head: `<meta name="robots" content="noindex">`, body: `<h1>Lista</h1>` }));
    const variant = page("/lista?p=2", doc({ head: `<link rel="canonical" href="${ORIGIN}/lista">`, body: `<h1>Lista</h1>` }));
    const r = await run(crawlOf([home(), target, variant]), ["canonical-points-elsewhere"]);
    expect(urlsOf(r["canonical-points-elsewhere"])).toEqual([variant.url]);
  });
});

describe("<html lang> segue BCP 47 de verdade", () => {
  it.each(["pt-BR", "pt-br", "es-419", "zh-Hant-TW", "fr-x-mtfrom-en", "de-CH-1996", "fil", "en"])("%s é válido", (code) => {
    expect(validHtmlLang(code)).toBe(true);
  });
  it.each(["br", "pt_BR", "portuguese", "xx", "en-"])("%s é inválido", (code) => {
    expect(validHtmlLang(code)).toBe(false);
  });
});

describe("páginas montadas por JavaScript", () => {
  const nextRsc = `<script>self.__next_f.push([1,"0:[\\"$\\",\\"$L1\\",null,{\\"title\\":\\"Mais de 7 milhões de negócios\\"}]"])</script>`;

  it("Nubank: sem H1 no HTML de um site Next.js vira 'H1 só aparece depois do JavaScript', não 'sem H1'", async () => {
    const nu = page("/empresas", doc({ head: nextRsc, body: `<div><h2>Conta PJ</h2><p>${words(500)}</p></div>` }));
    expect(nu.jsFramework).toBe("Next.js");
    expect(nu.jsShell).toBe(false);
    const wp = page("/sobre", doc({ bodyAttrs: `class="page page-id-2 wp-theme-x"`, body: `<h2>Sobre</h2><p>${words(300)}</p>` }));
    const r = await run(crawlOf([home(), nu, wp]), ["h1-missing", "h1-js-only"]);
    expect(urlsOf(r["h1-js-only"])).toEqual([nu.url]);
    expect(r["h1-js-only"]).toMatchObject({ severity: "notice", category: "ai-search" });
    // site sem framework de JS continua com "sem H1"
    expect(urlsOf(r["h1-missing"])).toEqual([wp.url]);
  });

  it("KaBuM: pouco texto + esqueleto vazio + framework = depende de JavaScript, não 'conteúdo raso'", async () => {
    const scripts = Array.from({ length: 10 }, (_, i) => `<script src="/_next/static/chunks/${i}.js"></script>`).join("");
    const skeleton = Array.from({ length: 60 }, () => `<div class="vitrine"><div class="card"></div></div>`).join("");
    const kabum = page(
      "/",
      doc({
        head: `<script id="__NEXT_DATA__" type="application/json">{"props":{}}</script>${scripts}`,
        body: `<div id="__next"><header><h1>KaBuM!</h1><a href="/hardware">Hardware</a></header>${skeleton}<p>${words(100)}</p></div>`,
      }),
      { depth: 0 },
    );
    expect(kabum.wordCount).toBeGreaterThan(60); // o critério antigo (< 60 palavras) não pegava
    expect(kabum.jsShell).toBe(true);
    const r = await run(crawlOf([kabum]), ["thin-content", "ai-js-dependent", "no-privacy-policy", "no-about-page"]);
    expect(urlsOf(r["ai-js-dependent"])).toEqual([kabum.url]);
    expect(r["ai-js-dependent"]!.description).toMatch(/Next\.js/);
    expect(r["thin-content"]).toBeUndefined();
    // rodapé montado por JS: não dá para afirmar que não há política de privacidade ou página Sobre
    expect(r["no-privacy-policy"]).toBeUndefined();
    expect(r["no-about-page"]).toBeUndefined();
  });

  it("KaBuM: <noscript> só com o pixel do Google Tag Manager não conta como conteúdo alternativo", () => {
    const scripts = Array.from({ length: 10 }, (_, i) => `<script src="/_next/static/chunks/${i}.js"></script>`).join("");
    const skeleton = Array.from({ length: 60 }, () => `<div class="vitrine"><div class="card"></div></div>`).join("");
    const gtm = `<noscript><iframe title="Google Tag Manager" src="https://www.googletagmanager.com/ns.html?id=GTM-W3L5TR8" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`;
    const p = page("/", doc({ head: `<script id="__NEXT_DATA__" type="application/json">{}</script>${scripts}`, body: `${gtm}<div id="__next"><h1>KaBuM!</h1>${skeleton}<p>${words(90)}</p></div>` }), { depth: 0 });
    expect(p.hasNoscript).toBe(false);
    const real = page("/b", doc({ body: `<noscript><p>Esta loja precisa de JavaScript, mas aqui estão nossos contatos e endereço completos.</p></noscript><div id="root"></div>` }));
    expect(real.hasNoscript).toBe(true);
  });

  it("site com renderização no servidor e pouco texto não é acusado de depender de JavaScript", async () => {
    const ssr = page("/contato", doc({ head: `<script>self.__next_f.push([1,"x"])</script>`, body: `<main><h1>Contato</h1><p>${words(120)}</p></main>` }));
    expect(ssr.jsShell).toBe(false);
    const r = await run(crawlOf([home(), ssr]), ["thin-content", "ai-js-dependent"]);
    expect(r["ai-js-dependent"]).toBeUndefined();
    expect(r["thin-content"]).toMatchObject({ advisory: true, affectedUrls: [ssr.url] });
  });
});

describe("página de agradecimento indexável (falso negativo de antes)", () => {
  it("Rossi: /obrigado/ indexável e no sitemap é apontada; com noindex ou outro caminho, não", async () => {
    const obrigado = page("/obrigado/", doc({ head: `<meta name="robots" content="max-image-preview:large">`, body: `<h1>Obrigado!</h1><p>Recebemos seu contato.</p>` }));
    const fechado = page("/obrigada-pela-compra/", doc({ head: `<meta name="robots" content="noindex">`, body: `<h1>Obrigada</h1>` }));
    const casos = page("/casos-de-sucesso/", doc({ body: `<h1>Casos</h1><p>${words(200)}</p>` }));
    const sitemap = { sources: [], urls: [obrigado.url, casos.url] };
    const r = await run(crawlOf([home(), obrigado, fechado, casos], { sitemap }), ["thank-you-indexable"]);
    expect(r["thank-you-indexable"]).toMatchObject({ severity: "notice", affectedUrls: [obrigado.url] });
    expect(r["thank-you-indexable"]!.description).toMatch(/sitemap/);
  });
});

describe("sinais de confiança", () => {
  it("g1/backlinko: política de privacidade em outro domínio da empresa conta", async () => {
    const h = home(`<h1>g1</h1><p>${words(300)}</p><footer><a href="https://privacidade.globo.com/privacy-policy/">Política de privacidade</a></footer>`);
    const r = await run(crawlOf([h]), ["no-privacy-policy"]);
    expect(r["no-privacy-policy"]).toBeUndefined();
    const sem = home(`<h1>Loja</h1><p>${words(300)}</p>`);
    expect((await run(crawlOf([sem]), ["no-privacy-policy"]))["no-privacy-policy"]).toBeDefined();
  });

  it("feitodeno: \"A Marca\" conta como página Sobre", async () => {
    const h = home(`<h1>Feito de Nó</h1><p>${words(300)}</p><nav><a href="/a-marca">A Marca</a></nav>`);
    const r = await run(crawlOf([h]), ["no-about-page"]);
    expect(r["no-about-page"]).toBeUndefined();
  });

  it("login com noindex linkado no menu de todas as páginas não vira aviso", async () => {
    const entrar = page("/entrar", doc({ head: `<meta name="robots" content="noindex">`, body: `<h1>Entrar</h1>` }));
    const inlinks = new Map([[entrar.url, new Set(["a", "b", "c", "d", "e", "f"].map((x) => `${ORIGIN}/${x}`))]]);
    const r = await run(crawlOf([home(), entrar], { inlinks }), ["noindex-linked-internally"]);
    expect(r["noindex-linked-internally"]).toBeUndefined();
  });
});

describe("GEO coerente com a categoria Busca com IA", () => {
  it("bloquear só robôs de treino e não ter llms.txt não derrubam o resumo (são dica nos dois lugares)", async () => {
    const h = home(`<h1>Loja</h1><p>${words(300)}</p>`, `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Loja"}</script>`);
    const crawl = crawlOf([h], {
      robots: parseRobots(`${ORIGIN}/robots.txt`, 200, "User-agent: GPTBot\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n", "Hedoseo-Bot"),
      probes: { llmsTxt: { url: `${ORIGIN}/llms.txt`, status: 404, finalUrl: `${ORIGIN}/llms.txt`, redirects: 0 } },
    });
    const geo = buildGeo(crawl);
    expect(geo).toMatchObject({ score: 100, passed: 3, total: 3 });
    const r = await run(crawl, ["ai-training-bots-blocked", "llms-txt-missing", "ai-search-bots-blocked"]);
    expect(r["ai-training-bots-blocked"]?.advisory).toBe(true);
    expect(r["llms-txt-missing"]?.advisory).toBe(true);
    expect(r["ai-search-bots-blocked"]).toBeUndefined();
  });

  it("bloquear robô de busca de IA falha no GEO e pesa na categoria", async () => {
    const h = home(`<h1>Loja</h1><p>${words(300)}</p>`, `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Loja"}</script>`);
    const crawl = crawlOf([h], { robots: parseRobots(`${ORIGIN}/robots.txt`, 200, "User-agent: OAI-SearchBot\nDisallow: /\n", "Hedoseo-Bot") });
    expect(buildGeo(crawl).items.find((i) => i.id === "robots-ai-search")?.status).toBe("fail");
    const r = await run(crawl, ["ai-search-bots-blocked"]);
    expect(r["ai-search-bots-blocked"]).toMatchObject({ severity: "warning" });
    expect(r["ai-search-bots-blocked"]!.advisory).toBeUndefined();
  });
});
