/**
 * "Conserta pra mim": para cada problema, a correção pronta para copiar e colar,
 * montada com os dados reais do site (títulos, subtítulos, imagens, links).
 *
 * Para adicionar a correção de um check novo, registre um gerador em GENERATORS
 * com o mesmo id do check. Sem gerador, o problema sai sem `fix` e a UI mostra só a
 * `recommendation`.
 */
import type { CrawlResult, PageData } from "../crawler/types";
import type { FixItem, Issue, IssueFix } from "../report-types";
import {
  altFromSrc,
  closestPage,
  escapeHtml,
  humanizeSlug,
  truncate,
  pageTopic,
  pathOf,
  siteName,
  suggestDescription,
  suggestTitle,
} from "./text";
import { buildPrompts, detectPlatform, type Platform } from "./prompts";
import { EXTRA_GENERATORS, type ExtraHelpers } from "./extra";

/** Máximo de trechos por problema; o resto vira `moreItems`. */
export const MAX_FIX_ITEMS = 20;

export interface FixContext {
  crawl: CrawlResult;
  /** páginas HTML 2xx, como nos checks */
  htmlPages: PageData[];
  byUrl: Map<string, PageData>;
  brand: string;
  platform: Platform;
}

type Generator = (issue: Issue, ctx: FixContext) => { howTo: string; items: FixItem[] } | null;

export function createFixContext(crawl: CrawlResult): FixContext {
  const htmlPages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  const byUrl = new Map<string, PageData>();
  for (const p of crawl.pages) {
    byUrl.set(p.url, p);
    byUrl.set(p.fetch.url, p);
  }
  return { crawl, htmlPages, byUrl, brand: siteName(crawl), platform: detectPlatform(crawl) };
}

function pagesOf(issue: Issue, ctx: FixContext): PageData[] {
  return issue.affectedUrls.map((u) => ctx.byUrl.get(u)).filter((p): p is PageData => !!p);
}

const PASTE_IN_HEAD =
  "Abra cada página listada abaixo e cole o trecho dentro do <head> (no WordPress, use o campo de SEO do Yoast ou Rank Math). Se já existir uma linha igual, troque pela nova.";

// ---------- trechos de servidor reaproveitados ----------

const HTTPS_SERVER: FixItem[] = [
  {
    label: "Vercel (vercel.json): força HTTPS e HSTS",
    kind: "server",
    code: `{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [{ "key": "Strict-Transport-Security", "value": "max-age=31536000; includeSubDomains" }]
    }
  ]
}`,
  },
  {
    label: "Apache / hospedagem comum (.htaccess na raiz do site)",
    kind: "server",
    code: `RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [L,R=301]
Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"`,
  },
  {
    label: "Nginx (dentro do bloco server)",
    kind: "server",
    code: `if ($scheme = http) { return 301 https://$host$request_uri; }
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`,
  },
];

const COMPRESSION_SERVER: FixItem[] = [
  {
    label: "Apache / hospedagem comum (.htaccess na raiz do site)",
    kind: "server",
    code: `<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml
</IfModule>`,
  },
  {
    label: "Nginx (dentro do bloco http ou server)",
    kind: "server",
    code: `gzip on;
gzip_types text/html text/css application/javascript application/json image/svg+xml;
gzip_min_length 1024;`,
  },
  {
    label: "Cloudflare (sem mexer no servidor)",
    kind: "text",
    code: "Painel da Cloudflare > Speed > Optimization > ative Brotli. A compressão passa a valer em minutos.",
  },
];

function robotsFile(ctx: FixContext): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${ctx.crawl.origin}/sitemap.xml\n`;
}

function sitemapFile(ctx: FixContext): string {
  const isNoindex = (v: string | null) => !!v && /noindex|none/i.test(v);
  const urls = ctx.htmlPages
    .filter((p) => !isNoindex(p.metaRobots) && !isNoindex(p.xRobotsTag) && (!p.canonical || p.canonical === p.url))
    .map((p) => p.url);
  const today = new Date().toISOString().slice(0, 10);
  const entries = [...new Set(urls)]
    .map((u) => `  <url>\n    <loc>${escapeHtml(u)}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

function organizationJsonLd(ctx: FixContext): string {
  const home = ctx.crawl.pages.find((p) => p.depth === 0);
  const logo = home?.images.find((i) => /logo/i.test(i.src) || /logo/i.test(i.alt ?? ""))?.src;
  const sameAs = (home?.links ?? [])
    .filter((l) => /(instagram|facebook|linkedin|youtube|tiktok|x|twitter)\.com\//i.test(l.url))
    .map((l) => l.url);
  const org: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: ctx.brand,
    url: `${ctx.crawl.origin}/`,
  };
  if (logo) org.logo = new URL(logo, ctx.crawl.origin).toString();
  if (sameAs.length) org.sameAs = [...new Set(sameAs)].slice(0, 6);
  const site = { "@context": "https://schema.org", "@type": "WebSite", name: ctx.brand, url: `${ctx.crawl.origin}/` };
  return `<script type="application/ld+json">\n${JSON.stringify(org, null, 2)}\n</script>\n<script type="application/ld+json">\n${JSON.stringify(site, null, 2)}\n</script>`;
}

function redirectRule(from: string, to: string): string {
  return `Redirect 301 ${pathOf(from)} ${to}`;
}

// ---------- geradores por check ----------

const titleFix: Generator = (issue, ctx) => {
  // em títulos duplicados, garante que as sugestões também não se repitam
  const used = new Set<string>();
  const items = pagesOf(issue, ctx).map((p) => {
    let t = suggestTitle(p, ctx.brand);
    const slug = humanizeSlug(p.url);
    if (used.has(t) && slug) t = truncate(`${pageTopic(p, ctx.brand)} - ${slug} | ${ctx.brand}`, 60);
    used.add(t);
    return { url: p.url, label: "Título novo da página", kind: "html" as const, code: `<title>${escapeHtml(t)}</title>` };
  });
  return {
    howTo: `${PASTE_IN_HEAD} Cada página precisa de um título só dela, com até 60 caracteres. Montamos com o assunto da página e o nome ${ctx.brand}.`,
    items,
  };
};

const descriptionFix: Generator = (issue, ctx) => ({
  howTo: `${PASTE_IN_HEAD} A descrição é o texto que aparece embaixo do título no Google. Escrevemos uma com os assuntos da própria página; ajuste o tom se quiser.`,
  items: pagesOf(issue, ctx).map((p) => ({
    url: p.url,
    label: "Descrição nova (aparece no Google)",
    kind: "html",
    code: `<meta name="description" content="${escapeHtml(suggestDescription(p, ctx.brand))}">`,
  })),
});

const canonicalFix: Generator = (issue, ctx) => ({
  howTo: `${PASTE_IN_HEAD} Deixe só uma linha canonical por página, apontando para o endereço dela mesma (se a página for cópia de outra de propósito, ignore esta correção).`,
  items: pagesOf(issue, ctx).map((p) => ({
    url: p.url,
    label: "Canonical correto",
    kind: "html",
    code: `<link rel="canonical" href="${escapeHtml(p.url)}">`,
  })),
});

const GENERATORS: Record<string, Generator> = {
  "title-missing": titleFix,
  "title-too-long": titleFix,
  "title-too-short": titleFix,
  "title-duplicate": titleFix,
  "title-multiple": (issue, ctx) => {
    const fix = titleFix(issue, ctx);
    return fix && { ...fix, howTo: `Estas páginas têm mais de uma tag <title>. Apague todas e deixe só esta. ${fix.howTo}` };
  },
  "meta-description-missing": descriptionFix,
  "meta-description-length": descriptionFix,
  "meta-description-duplicate": descriptionFix,

  "h1-missing": (issue, ctx) => ({
    howTo: "Coloque este título principal no topo do conteúdo de cada página (só um <h1> por página). No WordPress, é o título do post ou um bloco \"Título\" nível H1.",
    items: pagesOf(issue, ctx).map((p) => ({
      url: p.url,
      label: "Título principal (H1)",
      kind: "html",
      code: `<h1>${escapeHtml(pageTopic(p, ctx.brand))}</h1>`,
    })),
  }),
  "h1-multiple": (issue, ctx) => ({
    howTo: "Mantenha só o primeiro <h1> e troque os outros por <h2>, como abaixo. O visual pode continuar igual via CSS.",
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.headings
        .filter((h) => h.level === 1)
        .slice(1)
        .map((h) => ({ url: p.url, label: "Troque este H1 por H2", kind: "html" as const, code: `<h2>${escapeHtml(h.text)}</h2>` })),
    ),
  }),

  "canonical-missing": canonicalFix,
  "canonical-multiple": canonicalFix,
  "canonical-broken": canonicalFix,
  "canonical-cross-domain": canonicalFix,
  "canonical-points-elsewhere": canonicalFix,

  noindex: (issue, ctx) => ({
    howTo: "Estas páginas pedem para o Google NÃO mostrá-las. Se elas devem aparecer no Google, troque a linha robots por esta (no WordPress: Configurações > Leitura, desmarque \"Evitar que mecanismos de busca indexem\", ou ajuste no Yoast/Rank Math).",
    items: pagesOf(issue, ctx).map((p) => ({
      url: p.url,
      label: p.metaRobots ? `Troque <meta name="robots" content="${p.metaRobots}"> por:` : "Remova o cabeçalho X-Robots-Tag noindex e use:",
      kind: "html",
      code: `<meta name="robots" content="index, follow">`,
    })),
  }),
  "noindex-in-sitemap": (_issue, ctx) => ({
    howTo: "O sitemap lista páginas que pedem para não aparecer no Google. Troque o seu sitemap.xml por este, que já vem só com as páginas certas.",
    items: [{ label: "sitemap.xml corrigido (salve na raiz do site)", kind: "file", code: sitemapFile(ctx) }],
  }),

  "viewport-missing": (issue) => ({
    howTo: `${PASTE_IN_HEAD} Sem esta linha o site aparece minúsculo no celular.`,
    items: [{ label: `Cole no <head> de todas as páginas (${issue.affectedUrls.length} sem a linha)`, kind: "html", code: `<meta name="viewport" content="width=device-width, initial-scale=1">` }],
  }),
  "viewport-not-responsive": (issue) => ({
    howTo: "Troque a linha viewport atual por esta. Ela deixa o site se ajustar à tela do celular e permite zoom.",
    items: [{ label: `Linha viewport correta (${issue.affectedUrls.length} páginas)`, kind: "html", code: `<meta name="viewport" content="width=device-width, initial-scale=1">` }],
  }),
  "html-lang-missing": () => ({
    howTo: "Troque a primeira tag <html> do site por esta (no tema, geralmente no arquivo header.php). Assim o Google sabe que o site é em português do Brasil.",
    items: [{ label: "Tag <html> com idioma", kind: "html", code: `<html lang="pt-BR">` }],
  }),

  "img-missing-alt": (issue, ctx) => ({
    howTo: "O texto alternativo (alt) descreve a imagem para o Google e para quem usa leitor de tela. Sugerimos um a partir do nome do arquivo; troque se a descrição não bater com a foto.",
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.images
        .filter((i) => i.alt === null)
        .map((i) => ({
          url: p.url,
          label: "Imagem com texto alternativo",
          kind: "html" as const,
          code: `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(altFromSrc(i.src, pageTopic(p, ctx.brand)))}">`,
        })),
    ),
  }),
  "img-lazy-missing": (issue, ctx) => ({
    howTo: "Adicione loading=\"lazy\" nas imagens que ficam mais para baixo na página (deixe as 2 primeiras sem). No WordPress 5.5+ isso já vem ligado; atualize o WordPress ou o tema.",
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.images
        .filter((i) => !i.lazy)
        .slice(2, 6)
        .map((i) => ({ url: p.url, label: "Imagem com carregamento tardio", kind: "html" as const, code: `<img src="${escapeHtml(i.src)}" loading="lazy" alt="${escapeHtml(i.alt ?? "")}">` })),
    ),
  }),

  "structured-data-missing": (_issue, ctx) => ({
    howTo: "Cole este código no <head> da página inicial. Ele diz ao Google o nome da empresa, o site e as redes sociais (ajuda a aparecer o painel da marca na busca). Confira em search.google.com/test/rich-results depois.",
    items: [{ url: `${ctx.crawl.origin}/`, label: "Dados estruturados da empresa (JSON-LD)", kind: "html", code: organizationJsonLd(ctx) }],
  }),
  "structured-data-no-organization": (_issue, ctx) => ({
    howTo: "A página inicial tem dados estruturados, mas falta dizer quem é a empresa. Cole este código no <head> da página inicial, junto do que já existe.",
    items: [{ url: `${ctx.crawl.origin}/`, label: "Dados estruturados da empresa (JSON-LD)", kind: "html", code: organizationJsonLd(ctx) }],
  }),

  "robots-missing": (_issue, ctx) => ({
    howTo: "Crie um arquivo chamado robots.txt na raiz do site (onde fica o index) com o conteúdo abaixo.",
    items: [{ label: "robots.txt", kind: "file", code: robotsFile(ctx) }],
  }),
  "robots-blocks-all": (_issue, ctx) => ({
    howTo: "Seu robots.txt está bloqueando o Google de ver o site inteiro. Troque o conteúdo do arquivo por este (no WordPress: Configurações > Leitura, desmarque \"Evitar que mecanismos de busca indexem\").",
    items: [{ label: "robots.txt liberando o site", kind: "file", code: robotsFile(ctx) }],
  }),
  "robots-no-sitemap": (_issue, ctx) => ({
    howTo: "Adicione esta linha no final do seu robots.txt.",
    items: [{ label: "Linha para o robots.txt", kind: "file", code: `Sitemap: ${ctx.crawl.origin}/sitemap.xml` }],
  }),
  "sitemap-missing": (_issue, ctx) => ({
    howTo: "Salve este arquivo como sitemap.xml na raiz do site e envie o endereço no Google Search Console (Sitemaps > Adicionar). Ele já lista as páginas que encontramos. No WordPress, plugins como Yoast criam isso sozinhos.",
    items: [
      { label: "sitemap.xml pronto", kind: "file", code: sitemapFile(ctx) },
      { label: "Linha para o robots.txt", kind: "file", code: `Sitemap: ${ctx.crawl.origin}/sitemap.xml` },
    ],
  }),
  "sitemap-bad-urls": (_issue, ctx) => ({
    howTo: "O sitemap tem endereços que dão erro ou redirecionam. Troque o seu sitemap.xml por este, que só tem páginas que funcionam.",
    items: [{ label: "sitemap.xml corrigido", kind: "file", code: sitemapFile(ctx) }],
  }),

  "not-https": () => ({
    howTo: "Primeiro ative o certificado SSL grátis no painel da sua hospedagem (procure por \"SSL\" ou \"Let's Encrypt\"). Depois cole a regra do seu tipo de servidor para mandar todo mundo para o https.",
    items: HTTPS_SERVER,
  }),
  "no-hsts": () => ({
    howTo: "Cole a regra do seu tipo de servidor. Ela avisa o navegador para sempre usar a versão segura do site.",
    items: HTTPS_SERVER,
  }),
  "no-compression": () => ({
    howTo: "Ative a compressão no servidor. Use só a opção do seu tipo de hospedagem.",
    items: COMPRESSION_SERVER,
  }),
  "mixed-content": (issue, ctx) => ({
    howTo: "Estas páginas carregam arquivos pelo endereço antigo (http). Troque cada endereço pelo da direita (https). No WordPress, o plugin Better Search Replace troca todos de uma vez.",
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.mixedContent.map((r) => ({ url: p.url, label: "Troque este endereço", kind: "text" as const, code: `${r}\n→ ${r.replace(/^http:/, "https:")}` })),
    ),
  }),

  "redirect-chain": (issue, ctx) => ({
    howTo: "Cada endereço antigo deve ir direto para a página final, num pulo só. Cole estas regras no .htaccess (ou peça para quem cuida do site).",
    items: pagesOf(issue, ctx).map((p) => ({ url: p.fetch.url, label: "Redirecionamento direto", kind: "server", code: redirectRule(p.fetch.url, p.fetch.finalUrl) })),
  }),
  "temporary-redirect": (issue, ctx) => ({
    howTo: "Se a mudança de endereço é definitiva, troque o redirecionamento temporário (302) por permanente (301). Regras prontas para o .htaccess:",
    items: pagesOf(issue, ctx).map((p) => ({ url: p.fetch.url, label: "Redirecionamento permanente", kind: "server", code: redirectRule(p.fetch.url, p.fetch.finalUrl) })),
  }),
  "internal-links-to-redirects": (issue, ctx) => {
    const redirected = new Map(
      ctx.crawl.pages.filter((p) => p.depth > 0 && p.fetch.redirectChain.length > 0).map((p) => [p.fetch.url, p.fetch.finalUrl]),
    );
    return {
      howTo: "Estes links passam por um redirecionamento antes de chegar. Troque o endereço do link pelo final.",
      items: pagesOf(issue, ctx).flatMap((p) =>
        p.links
          .filter((l) => redirected.has(l.url))
          .map((l) => ({ url: p.url, label: `Link "${l.text || l.url}"`, kind: "html" as const, code: `<a href="${escapeHtml(redirected.get(l.url)!)}">` })),
      ),
    };
  },
  "broken-internal-links": (issue, ctx) => ({
    howTo: "Estes links levam a páginas que não existem. Para cada um, cole o redirecionamento sugerido no .htaccess (ele manda a visita para a página mais parecida) ou remova o link das páginas indicadas.",
    items: issue.affectedUrls.map((target) => {
      const from = [...(ctx.crawl.inlinks.get(target) ?? [])].slice(0, 3);
      const match = closestPage(target, ctx.htmlPages);
      return {
        url: from[0],
        label: `Link quebrado para ${pathOf(target)}${from.length ? ` (aparece em ${from.map(pathOf).join(", ")})` : ""}`,
        kind: match ? ("server" as const) : ("text" as const),
        code: match ? redirectRule(target, match.url) : `Remova ou corrija o link para ${target}`,
      };
    }),
  }),
  "page-4xx": (issue, ctx) => ({
    howTo: "Estas páginas não existem mais. Cole os redirecionamentos no .htaccess para mandar a visita para a página mais parecida (ou para a inicial).",
    items: issue.affectedUrls.map((u) => ({
      url: u,
      label: "Redirecionamento da página que sumiu",
      kind: "server" as const,
      code: redirectRule(u, closestPage(u, ctx.htmlPages)?.url ?? `${ctx.crawl.origin}/`),
    })),
  }),
  "broken-external-links": (issue, ctx) => ({
    howTo: "Estes links para outros sites não funcionam mais. Remova o link ou troque por outra fonte nas páginas indicadas.",
    items: issue.affectedUrls.map((target) => ({
      url: [...(ctx.crawl.inlinks.get(target) ?? [])][0],
      label: "Link externo quebrado",
      kind: "text" as const,
      code: `Remova ou troque: ${target}`,
    })),
  }),
  "nofollow-internal-links": (issue, ctx) => ({
    howTo: "Tire o rel=\"nofollow\" destes links para o próprio site. Fica assim:",
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.links
        .filter((l) => l.internal && l.nofollow)
        .map((l) => ({ url: p.url, label: `Link "${l.text || l.url}"`, kind: "html" as const, code: `<a href="${escapeHtml(l.url)}">${escapeHtml(l.text)}</a>` })),
    ),
  }),
  "no-internal-links": (issue, ctx) => {
    const top = ctx.htmlPages.filter((p) => p.depth <= 1).slice(0, 4);
    const block = `<nav aria-label="Veja também">\n  <h2>Veja também</h2>\n  <ul>\n${top
      .map((p) => `    <li><a href="${escapeHtml(pathOf(p.url))}">${escapeHtml(pageTopic(p, ctx.brand))}</a></li>`)
      .join("\n")}\n  </ul>\n</nav>`;
    return {
      howTo: "Estas páginas não levam a lugar nenhum do site. Cole este bloco de links no fim do conteúdo de cada uma.",
      items: pagesOf(issue, ctx).map((p) => ({ url: p.url, label: "Bloco \"Veja também\"", kind: "html" as const, code: block })),
    };
  },
  "thin-content": (issue, ctx) => ({
    howTo: "Estas páginas têm pouco texto para o Google entender o assunto. Use este roteiro para escrever pelo menos 300 palavras em cada uma.",
    items: pagesOf(issue, ctx).map((p) => {
      const topic = pageTopic(p, ctx.brand);
      return {
        url: p.url,
        label: `Roteiro de texto (hoje: ${p.wordCount} palavras)`,
        kind: "html" as const,
        code: `<h2>O que é ${escapeHtml(topic)}</h2>\n<p>(2 a 3 frases explicando para quem é e qual problema resolve)</p>\n<h2>Como funciona</h2>\n<p>(passo a passo simples)</p>\n<h2>Por que escolher a ${escapeHtml(ctx.brand)}</h2>\n<p>(diferenciais, tempo de mercado, cidade/região que atende)</p>\n<h2>Perguntas frequentes</h2>\n<p>(3 perguntas que seus clientes sempre fazem, com a resposta)</p>`,
      };
    }),
  }),
};

function extraHelpers(issue: Issue, ctx: FixContext): ExtraHelpers {
  return {
    pagesOf: (i) => pagesOf(i, ctx),
    crawl: ctx.crawl,
    htmlPages: ctx.htmlPages,
    byUrl: ctx.byUrl,
    brand: ctx.brand,
    pasteInHead: PASTE_IN_HEAD,
    redirectRule,
    sitemapFile: () => sitemapFile(ctx),
    robotsFile: () => robotsFile(ctx),
    organizationJsonLd: () => organizationJsonLd(ctx),
  };
}

/** Monta a correção pronta de um problema, ou undefined se ainda não há gerador. */
export function buildFix(issue: Issue, ctx: FixContext): IssueFix | undefined {
  const gen: Generator | undefined =
    GENERATORS[issue.id] ?? (EXTRA_GENERATORS[issue.id] && ((i, c) => EXTRA_GENERATORS[i.id](i, extraHelpers(i, c))));
  if (!gen) return undefined;
  const out = gen(issue, ctx);
  if (!out || !out.items.length) return undefined;
  const prompts = buildPrompts({ issue, howTo: out.howTo, items: out.items, crawl: ctx.crawl, byUrl: ctx.byUrl, brand: ctx.brand, platform: ctx.platform });
  return {
    howTo: out.howTo,
    items: out.items.slice(0, MAX_FIX_ITEMS),
    moreItems: Math.max(0, out.items.length - MAX_FIX_ITEMS),
    prompts,
  };
}

/** ids que têm correção pronta (usado nos testes e na página de vendas). */
export const FIXABLE_CHECK_IDS = [...new Set([...Object.keys(GENERATORS), ...Object.keys(EXTRA_GENERATORS)])];
