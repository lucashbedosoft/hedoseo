/**
 * Motor confiável, frente "Conserta pra mim": plataforma detectada de verdade (nunca
 * WordPress por padrão), instruções que existem na plataforma e correções que não fazem
 * estrago (sitemap parcial, robots.txt sem as regras do dono, og:image inventada).
 * Tudo com páginas sintéticas, montadas pelo mesmo parser do rastreador.
 */
import { describe, expect, it } from "vitest";
import { isAllowedByRobots, parseRobots } from "@/lib/crawler/robots";
import { parsePage } from "@/lib/crawler/parse";
import type { CrawlResult, FetchResult } from "@/lib/crawler/types";
import { buildFix, createFixContext, FIXABLE_CHECK_IDS } from "@/lib/fixes";
import { detectPlatform } from "@/lib/fixes/prompts";
import type { Lang } from "@/lib/lang";
import type { Issue } from "@/lib/report-types";

const ORIGIN = "https://loja.exemplo.com.br";

function fetchOf(url: string, body: string, headers: Record<string, string> = {}): FetchResult {
  return { url, finalUrl: url, status: 200, redirectChain: [], headers: { "content-type": "text/html; charset=utf-8", ...headers }, body, bytes: body.length, ttfbMs: 100, totalMs: 200 };
}

interface SitePage {
  path: string;
  html: string;
  headers?: Record<string, string>;
}

function site(pages: SitePage[], opts: { robots?: string; sitemapUrls?: string[] } = {}): CrawlResult {
  const parsed = pages.map((p, i) => parsePage(fetchOf(`${ORIGIN}${p.path}`, p.html, p.headers), ORIGIN, i === 0 ? 0 : 1));
  const robotsBody = opts.robots ?? "";
  return {
    startUrl: `${ORIGIN}/`,
    origin: ORIGIN,
    pages: parsed,
    robots: parseRobots(`${ORIGIN}/robots.txt`, robotsBody ? 200 : 404, robotsBody, "Hedoseo"),
    sitemap: {
      sources: [{ url: `${ORIGIN}/sitemap.xml`, status: opts.sitemapUrls ? 200 : 404, urlCount: opts.sitemapUrls?.length ?? 0 }],
      urls: opts.sitemapUrls ?? [],
    },
    linkStatus: new Map(),
    inlinks: new Map(),
    blockedByRobots: [],
    durationMs: 1,
  };
}

const html = (head: string, body = "<h1>Olá</h1><p>Conteúdo da página.</p>", lang = "pt-BR") =>
  `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>Página | Loja</title>${head}</head><body>${body}</body></html>`;

function issue(id: string, affectedUrls: string[], extra: Partial<Issue> = {}): Issue {
  return { id, category: "crawlability", severity: "warning", title: id, description: id, recommendation: id, affectedUrls, ...extra };
}

function fixFor(crawl: CrawlResult, i: Issue, lang: Lang = "pt") {
  return buildFix(i, createFixContext(crawl, lang));
}

/** Todo o texto que o dono lê: passo a passo, rótulos, trechos e prompts. */
const allText = (fix: ReturnType<typeof fixFor>) =>
  fix ? [fix.howTo, ...fix.items.flatMap((x) => [x.label, x.code]), ...fix.prompts.map((p) => p.prompt)].join("\n") : "";

// ---------- plataforma ----------

describe("detectPlatform: só afirma o que tem sinal", () => {
  const one = (head: string, body = "", headers: Record<string, string> = {}) => detectPlatform(site([{ path: "/", html: html(head, body), headers }]));

  it("Next.js com link para wp-content de outro subdomínio continua Next.js (caso nubank)", () => {
    const body = `<img src="https://backend.blog.exemplo.com.br/wp-content/uploads/2026/09/9.png"><script>(self.__next_f=self.__next_f||[]).push([0])</script>`;
    expect(one(`<link rel="stylesheet" href="https://static.exemplo.com.br/abc/_next/static/css/a.css">`, body)).toBe("Next.js");
  });

  it("sem sinal nenhum, a plataforma fica desconhecida (nunca WordPress por padrão)", () => {
    expect(one("", `<a href="https://outro-site.com/wp-content/uploads/a.pdf">PDF</a>`)).toBeNull();
    expect(one("", "<p>Falamos de WordPress, Shopify e Wix neste texto.</p>")).toBeNull();
  });

  it("WordPress pelo generator, pelo cabeçalho da API ou por wp-content do próprio site", () => {
    expect(one(`<meta name="generator" content="WordPress 6.8">`)).toBe("WordPress");
    expect(one("", "", { link: `<${ORIGIN}/wp-json/>; rel="https://api.w.org/"` })).toBe("WordPress");
    expect(one(`<link rel="stylesheet" href="/wp-content/themes/x/style.css">`)).toBe("WordPress");
  });

  it.each([
    ["Shopify", "", "", { "powered-by": "Shopify" }],
    ["Shopify", `<link href="//loja.exemplo.com.br/cdn/shop/t/856/assets/base.css" rel="stylesheet">`, "", {}],
    ["Wix", "", "", { "x-wix-request-id": "1" }],
    ["Wix", `<meta name="generator" content="Wix.com Website Builder">`, "", {}],
    ["Squarespace", `<link href="https://static1.squarespace.com/static/a.css" rel="stylesheet">`, "", {}],
    ["Webflow", "", `<div data-wf-page="abc"></div>`, {}],
    ["Next.js", "", "", { "x-powered-by": "Next.js" }],
    ["Nuxt", `<script src="/br/_nuxt/entry.js"></script>`, "", {}],
    ["Nuxt", "", `<script>window.__NUXT__={}</script>`, {}],
    ["Gatsby", "", `<div id="___gatsby"></div>`, {}],
    ["Framer", `<link href="https://framerusercontent.com/a.css" rel="stylesheet">`, "", {}],
    ["VTEX", `<img src="https://loja.vteximg.com.br/arquivos/a.png">`, "", {}],
    ["Nuvemshop", `<img src="https://d26lpennugtm8s.cloudfront.net/stores/1/a.png">`, "", {}],
    ["Tray", `<img src="https://images.tcdn.com.br/img/a.png">`, "", {}],
    ["Loja Integrada", `<script src="https://cdn.awsli.com.br/production/static/loja.js"></script>`, "", {}],
    ["Magento", "", `<div data-mage-init='{"x":{}}'></div>`, {}],
    ["Joomla", `<meta name="generator" content="Joomla! - Open Source Content Management">`, "", {}],
    ["Drupal", "", "", { "x-generator": "Drupal 10 (https://www.drupal.org)" }],
    ["Ghost", `<meta name="generator" content="Ghost 5.80">`, "", {}],
    ["Blogger", `<meta content="blogger" name="generator">`, "", {}],
    ["Duda", `<img src="https://irp.cdn-website.com/abc/a.png">`, "", {}],
    ["Hostinger Website Builder", `<img src="https://assets.zyrosite.com/a.png">`, "", {}],
  ])("%s", (expected, head, body, headers) => {
    expect(one(head, body, headers as Record<string, string>)).toBe(expected);
  });
});

describe("prompts falam só o que foi detectado", () => {
  const titleIssue = (crawl: CrawlResult) => issue("title-too-short", [crawl.pages[0].url], { category: "onpage" });

  it("plataforma desconhecida: o prompt diz que não identificou, e nada de WordPress/Yoast", () => {
    const crawl = site([{ path: "/", html: html("") }]);
    const text = allText(fixFor(crawl, titleIssue(crawl)));
    expect(text).toContain("não identificou a plataforma");
    expect(text).not.toMatch(/WordPress é|feito em WordPress|Yoast/);
  });

  it("Next.js: fala de metadata, não de Yoast", () => {
    const crawl = site([{ path: "/", html: html(""), headers: { "x-powered-by": "Next.js" } }]);
    const text = allText(fixFor(crawl, titleIssue(crawl)));
    expect(text).toContain("O site é feito em Next.js");
    expect(text).toContain("generateMetadata");
    expect(text).not.toMatch(/WordPress|Yoast|Rank Math/);
  });

  it("WordPress: aí sim, Yoast ou Rank Math", () => {
    const crawl = site([{ path: "/", html: html(`<meta name="generator" content="WordPress 6.8">`) }]);
    expect(allText(fixFor(crawl, titleIssue(crawl)))).toMatch(/Yoast/);
  });

  it("o prompt de código pede para não apagar regras que não são a causa", () => {
    const crawl = site([{ path: "/", html: html("") }]);
    const code = fixFor(crawl, titleIssue(crawl))!.prompts.find((p) => p.target === "code-editor")!.prompt;
    expect(code).toContain("não apague regras ou configurações que não são a causa");
  });
});

// ---------- sitemap ----------

describe("sitemap: nunca trocar o arquivo por uma lista parcial", () => {
  const pages = [
    { path: "/", html: html("") },
    { path: "/sobre", html: html("") },
    { path: "/privado", html: html(`<meta name="robots" content="noindex">`) },
  ];

  it("sitemap existente com página noindex: lista só os endereços a mexer, sem <urlset> nem 'troque'", () => {
    const crawl = site(pages, { sitemapUrls: [`${ORIGIN}/`, `${ORIGIN}/sobre`, `${ORIGIN}/privado`] });
    const fix = fixFor(crawl, issue("noindex-in-sitemap", [`${ORIGIN}/privado`]))!;
    const text = allText(fix);
    expect(text).not.toContain("<urlset");
    expect(text).not.toMatch(/Troque o seu sitemap/i);
    expect(fix.items[0].code).toBe(`${ORIGIN}/privado`);
    expect(fix.items[0].label).toContain("1 endereço)");
  });

  it.each(["sitemap-bad-urls", "sitemap-non-canonical", "sitemap-http-urls", "sitemap-bad-lastmod", "sitemap-blocked-by-robots", "sitemap-other-host", "sitemap-repeated-urls"])(
    "%s não manda substituir o sitemap",
    (id) => {
      const crawl = site(pages, { sitemapUrls: [`${ORIGIN}/`, `${ORIGIN}/sobre`] });
      const text = allText(fixFor(crawl, issue(id, [`${ORIGIN}/sobre`])));
      expect(text).not.toContain("<urlset");
      expect(text).not.toMatch(/Troque o seu sitemap|Replace your sitemap/i);
    },
  );

  it("página fora do sitemap: só os trechos <url> para ACRESCENTAR", () => {
    const crawl = site(pages, { sitemapUrls: [`${ORIGIN}/`] });
    const fix = fixFor(crawl, issue("sitemap-missing-pages", [`${ORIGIN}/sobre`]))!;
    expect(fix.howTo).toMatch(/^Acrescente/);
    expect(fix.items[0].code).toBe(`<url>\n  <loc>${ORIGIN}/sobre</loc>\n</url>`);
  });

  it("sem sitemap: ponto de partida avisado como parcial, sem <lastmod> com a data de hoje e sem a página noindex", () => {
    const crawl = site(pages);
    const fix = fixFor(crawl, issue("sitemap-missing", [`${ORIGIN}/sitemap.xml`]))!;
    const xml = fix.items[0].code;
    expect(fix.items[0].label).toContain("parcial: 2 páginas visitadas");
    expect(fix.howTo).toContain("gerador de sitemap");
    expect(xml).toContain(`<loc>${ORIGIN}/sobre</loc>`);
    expect(xml).not.toContain("/privado");
    expect(xml).not.toContain("<lastmod>");
  });

  it("sem sitemap numa loja Shopify: aponta o sitemap automático em vez de mandar subir arquivo", () => {
    const crawl = site([{ path: "/", html: html(""), headers: { "powered-by": "Shopify" } }]);
    const fix = fixFor(crawl, issue("sitemap-missing", [`${ORIGIN}/sitemap.xml`]))!;
    expect(fix.items.some((i) => i.code.includes("<urlset"))).toBe(false);
    expect(fix.howTo).toContain("A Shopify gera o sitemap sozinha");
  });
});

// ---------- robots.txt ----------

const SHOPIFY_ROBOTS = `# robots padrão
User-agent: *
Disallow: /admin
Disallow: /cart
Disallow: /orders
Disallow: /checkouts/
Disallow: /checkout
Disallow: /*?*oseid=*
Sitemap: ${ORIGIN}/sitemap.xml
`;

describe("robots.txt: liberar só o que bloqueia, sem apagar as outras regras", () => {
  it("Shopify: preloads.js do checkout vira uma linha Allow no robots.txt.liquid; /admin e /cart ficam", () => {
    const page = html(`<script async src="/checkouts/internal/preloads.js?locale=pt-BR"></script><link rel="stylesheet" href="/cdn/shop/t/1/assets/base.css">`);
    const crawl = site([{ path: "/", html: page, headers: { "powered-by": "Shopify" } }], { robots: SHOPIFY_ROBOTS });
    const fix = fixFor(crawl, issue("robots-blocks-resources", [`${ORIGIN}/`]))!;
    const text = allText(fix);
    expect(fix.items[0].code).toBe("/checkouts/internal/preloads.js?locale=pt-BR   (Disallow: /checkouts/)");
    expect(fix.items[1].code).toContain("{{ 'Allow: /checkouts/internal/preloads.js' }}");
    expect(fix.items[1].code).toContain("robots.default_groups");
    expect(fix.howTo).toContain("robots.txt.liquid");
    expect(fix.howTo).toContain("segundo plano");
    // nada que mande apagar regras da Shopify nem trocar por "Allow: /"
    expect(fix.items.map((i) => i.code).join("\n")).not.toMatch(/Disallow: \/admin|Disallow: \/cart|Allow: \/\n/);
    expect(text).not.toMatch(/apague\)|\(delete them\)/);
  });

  it("muitos arquivos de uma pasta bloqueada (Nuxt da Hostinger): Allow por pasta e extensão, que de fato libera todos", () => {
    const files = ["a", "b", "c", "d", "e", "f", "g"];
    const head = files.map((f) => `<link rel="stylesheet" href="/br/_nuxt/${f}.css"><script src="/br/_nuxt/${f}.js" type="module"></script>`).join("");
    const robots = "User-agent: *\nDisallow: /cart-hosting\nDisallow: /api-proxy/\nDisallow: */_nuxt/*\nDisallow: /*?utm_\n";
    const crawl = site([{ path: "/", html: html(head) }], { robots });
    const fix = fixFor(crawl, issue("robots-blocks-resources", [`${ORIGIN}/`]))!;
    const allowLines = fix.items[1].code.split("\n").filter((l) => l.startsWith("Allow: ")).map((l) => l.slice(7));
    expect(allowLines.sort()).toEqual(["/br/_nuxt/*.css", "/br/_nuxt/*.js"]);
    const rules = [...crawl.robots.rules, ...allowLines.map((path) => ({ allow: true, path }))];
    for (const f of files) {
      expect(isAllowedByRobots(crawl.robots, `${ORIGIN}/br/_nuxt/${f}.js`, rules)).toBe(true);
      expect(isAllowedByRobots(crawl.robots, `${ORIGIN}/br/_nuxt/${f}.css`, rules)).toBe(true);
    }
    // as regras que não são a causa continuam bloqueando
    expect(isAllowedByRobots(crawl.robots, `${ORIGIN}/cart-hosting`, rules)).toBe(false);
    expect(fix.howTo).toContain(`"Disallow: */_nuxt/*"`);
    expect(fix.howTo).not.toContain("segundo plano");
  });

  it("bloqueio total: tira só o 'Disallow: /' do grupo *, e mantém o resto (inclusive o bloqueio a um robô de IA)", () => {
    const robots = "User-agent: *\nDisallow: /\nDisallow: /admin\n\nUser-agent: Bytespider\nDisallow: /\n";
    const crawl = site([{ path: "/", html: html("") }], { robots });
    const code = fixFor(crawl, issue("robots-blocks-all", [`${ORIGIN}/robots.txt`]))!.items[0].code;
    expect(code).toBe("User-agent: *\nDisallow: /admin\n\nUser-agent: Bytespider\nDisallow: /\n");
  });

  it("linhas inválidas: não oferece robots.txt 'modelo' que apagaria as regras; Content-Signal da Cloudflare pode ficar", () => {
    const robots = "User-agent: *\nContent-Signal: search=yes,ai-train=no\nDisallow: /admin\n";
    const crawl = site([{ path: "/", html: html("") }], { robots });
    const fix = fixFor(crawl, issue("robots-invalid-lines", [`${ORIGIN}/robots.txt`]))!;
    expect(fix.items).toHaveLength(1);
    expect(fix.items[0].code).toBe("Content-Signal: search=yes,ai-train=no");
    expect(fix.howTo).toContain("Cloudflare");
  });
});

// ---------- Open Graph ----------

describe("og:image e companhia", () => {
  it("reaproveita o twitter:image, usa o idioma da página e não chama de artigo o que não é artigo", () => {
    const crawl = site([{ path: "/en", html: html(`<meta name="twitter:image" content="/img/share.png">`, "<h1>Hello</h1>", "en") }]);
    const code = fixFor(crawl, issue("og-image-missing", [`${ORIGIN}/en`]))!.items[0].code;
    expect(code).toContain(`<meta property="og:image" content="${ORIGIN}/img/share.png">`);
    expect(code).toContain(`<meta property="og:locale" content="en">`);
    expect(code).toContain(`<meta property="og:type" content="website">`);
  });

  it("sem imagem nenhuma: marcador explícito, nunca um /og.png inventado", () => {
    const crawl = site([{ path: "/", html: html("") }]);
    const fix = fixFor(crawl, issue("og-image-missing", [`${ORIGIN}/`]))!;
    expect(fix.items[0].code).toContain(`content="URL_DA_IMAGEM_1200x630"`);
    expect(allText(fix)).not.toContain("og.png");
    expect(fix.items[0].code).toContain(`<meta property="og:locale" content="pt_BR">`);
  });

  it("artigo de verdade (schema BlogPosting) ganha og:type article", () => {
    const ld = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"BlogPosting","headline":"x"}</script>`;
    const crawl = site([{ path: "/blog/post", html: html(ld) }]);
    expect(fixFor(crawl, issue("og-type-missing", [`${ORIGIN}/blog/post`]))!.items[0].code).toContain(`content="article"`);
  });
});

// ---------- redirecionamentos e servidor por plataforma ----------

describe("redirecionamentos no formato de cada plataforma", () => {
  const broken = (headers: Record<string, string>, head = "") => {
    const crawl = site([
      { path: "/", html: html(head), headers },
      { path: "/servicos/limpeza-de-sofa", html: html(head) },
    ]);
    crawl.inlinks.set(`${ORIGIN}/servicos/limpeza-sofa`, new Set([`${ORIGIN}/`]));
    return fixFor(crawl, issue("broken-internal-links", [`${ORIGIN}/servicos/limpeza-sofa`]))!;
  };

  it("Next.js: regra para o redirects() do next.config", () => {
    const fix = broken({ "x-powered-by": "Next.js" });
    expect(fix.items[0].code).toBe(`{ source: "/servicos/limpeza-sofa", destination: "/servicos/limpeza-de-sofa", permanent: true },`);
    expect(fix.howTo).toContain("next.config");
    expect(allText(fix)).not.toContain(".htaccess");
  });

  it("WordPress: plugin Redirection", () => {
    expect(broken({}, `<meta name="generator" content="WordPress 6.8">`).howTo).toContain("plugin Redirection");
  });

  it("Shopify: Navegação > Redirecionamentos de URL, sem .htaccess", () => {
    const fix = broken({ "powered-by": "Shopify" });
    expect(fix.howTo).toContain("Navegação > Redirecionamentos de URL");
    expect(fix.items[0].code).toBe("De: /servicos/limpeza-sofa\nPara: /servicos/limpeza-de-sofa");
    expect(allText(fix)).not.toMatch(/\.htaccess|Redirect 301/);
  });

  it("Wix: Gerenciador de redirecionamento", () => {
    const fix = broken({ "x-wix-request-id": "1" });
    expect(fix.howTo).toContain("Gerenciador de redirecionamento");
    expect(allText(fix)).not.toMatch(/\.htaccess|Redirect 301/);
  });

  it("plataforma desconhecida: mantém a linha Apache e explica as outras hospedagens", () => {
    const fix = broken({});
    expect(fix.items[0].code).toBe(`Redirect 301 /servicos/limpeza-sofa ${ORIGIN}/servicos/limpeza-de-sofa`);
    expect(fix.howTo).toContain("Nginx, Vercel, Netlify");
  });
});

describe("opções de servidor que existem na pilha do site", () => {
  const hsts = (headers: Record<string, string>, head = "") => {
    const crawl = site([{ path: "/", html: html(head), headers }]);
    return fixFor(crawl, issue("no-hsts", [`${ORIGIN}/`]))!;
  };

  it("Wix: nada de Apache/Nginx/Vercel; avisa que a plataforma cuida do servidor", () => {
    const fix = hsts({ "x-wix-request-id": "1" });
    expect(fix.items.map((i) => i.label)).toEqual(["Wix"]);
    expect(fix.items[0].code).toContain("cuida do servidor");
    expect(fix.prompts.map((p) => p.target)).not.toContain("server");
  });

  it("Vercel: só a opção da Vercel, sem .htaccess", () => {
    const fix = hsts({ server: "Vercel", "x-vercel-id": "gru1::abc" });
    expect(fix.items.every((i) => !/^(Apache|Nginx)/.test(i.label))).toBe(true);
    expect(fix.items.some((i) => i.label.startsWith("Vercel"))).toBe(true);
  });

  it("desconhecida: mantém todas as opções", () => {
    expect(hsts({}).items.map((i) => i.label.split(" ")[0])).toEqual(["Vercel", "Apache", "Nginx"]);
  });

  it("Wix: correções de código avisam que a plataforma gera o HTML", () => {
    const crawl = site([{ path: "/", html: html(`<style>${"a{}".repeat(10)}</style>`), headers: { "x-wix-request-id": "1" } }]);
    const fix = fixFor(crawl, issue("large-inline-code", [`${ORIGIN}/`]));
    expect(fix?.howTo).toContain("gerada pela própria plataforma");
  });
});

// ---------- ids que saem e plurais ----------

describe("ids removidos e plurais", () => {
  it("low-text-ratio e title-same-as-h1 não têm mais correção pronta", () => {
    expect(FIXABLE_CHECK_IDS).not.toContain("low-text-ratio");
    expect(FIXABLE_CHECK_IDS).not.toContain("title-same-as-h1");
  });

  it("singular de verdade: '1 página', sem 'página(s)'", () => {
    const crawl = site([{ path: "/", html: html(`<meta name="viewport" content="width=1024">`) }]);
    const fix = fixFor(crawl, issue("viewport-not-responsive", [`${ORIGIN}/`]))!;
    expect(fix.items[0].label).toContain("(1 página)");
    expect(allText(fix)).not.toMatch(/\(s\)|\(ões\)/);
  });
});

describe("textos novos em inglês, sem português", () => {
  const PT = /[ãõçáéíóúâêôà]|\b(página|páginas|não|você|seu|sua|para|com|uma|cole|abra)\b/i;
  it.each([
    ["Shopify", { "powered-by": "Shopify" }, ""],
    ["Wix", { "x-wix-request-id": "1" }, ""],
    ["WordPress", {}, `<meta name="generator" content="WordPress 6.8">`],
    ["Next.js", { "x-powered-by": "Next.js" }, ""],
    ["Hostinger", {}, `<img src="https://assets.zyrosite.com/a.png">`],
    ["desconhecida", {}, ""],
  ])("%s", (_name, headers, head) => {
    const crawl = site(
      [
        { path: "/", html: html(head, "<h1>Hello</h1>", "en"), headers: headers as Record<string, string> },
        { path: "/a", html: html(head, "<h1>A</h1>", "en") },
      ],
      { robots: SHOPIFY_ROBOTS, sitemapUrls: [`${ORIGIN}/`] },
    );
    const ids = ["title-too-short", "og-image-missing", "sitemap-missing-pages", "noindex-in-sitemap", "robots-blocks-all", "page-4xx", "no-hsts", "h1-missing", "large-inline-code", "html-lang-missing"];
    for (const id of ids) {
      const fix = fixFor(crawl, issue(id, [`${ORIGIN}/a`]), "en");
      if (!fix) continue;
      for (const text of [fix.howTo, ...fix.items.map((i) => i.label)]) expect(`${id}: ${text.replace(/https?:\/\/\S+|\b[\w.-]+\.(?:com|br|txt|xml)\b\S*/g, "")}`).not.toMatch(PT);
    }
  });
});
