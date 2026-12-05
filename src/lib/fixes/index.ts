/**
 * "Conserta pra mim": para cada problema, a correção pronta para copiar e colar,
 * montada com os dados reais do site (títulos, subtítulos, imagens, links).
 *
 * Para adicionar a correção de um check novo, registre um gerador em GENERATORS
 * com o mesmo id do check. Sem gerador, o problema sai sem `fix` e a UI mostra só a
 * `recommendation`.
 */
import type { CrawlResult, PageData } from "../crawler/types";
import type { L, Lang } from "../lang";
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
  translator,
  type T,
} from "./text";
import { buildPrompts } from "./prompts";
import { EXTRA_GENERATORS, robotsWithout, type ExtraHelpers } from "./extra";
import {
  autoSitemap,
  detectHosting,
  detectPlatform,
  generatedCodeNote,
  itemsForStack,
  pasteInHead,
  platformTip,
  redirectCode,
  redirectWhere,
  wpOnly,
  type Platform,
  type Stack,
} from "./platform";
import { plural } from "../checks/types";

/** Máximo de trechos por problema; o resto vira `moreItems`. */
export const MAX_FIX_ITEMS = 20;

export interface FixContext {
  crawl: CrawlResult;
  /** páginas HTML 2xx, como nos checks */
  htmlPages: PageData[];
  byUrl: Map<string, PageData>;
  brand: string;
  platform: Platform;
  /** plataforma e hospedagem detectadas (para escolher onde e como corrigir) */
  stack: Stack;
  /** idioma de howTo, rótulos, trechos de texto e prompts */
  lang: Lang;
  /** t("texto em português", "English text") conforme `lang` */
  t: T;
}

type Generator = (issue: Issue, ctx: FixContext) => { howTo: string; items: FixItem[] } | null;

export function createFixContext(crawl: CrawlResult, lang: Lang = "pt"): FixContext {
  const htmlPages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  const byUrl = new Map<string, PageData>();
  for (const p of crawl.pages) {
    byUrl.set(p.url, p);
    byUrl.set(p.fetch.url, p);
  }
  const stack: Stack = { platform: detectPlatform(crawl), hosting: detectHosting(crawl) };
  return { crawl, htmlPages, byUrl, brand: siteName(crawl), platform: stack.platform, stack, lang, t: translator(lang) };
}

function pagesOf(issue: Issue, ctx: FixContext): PageData[] {
  return issue.affectedUrls.map((u) => ctx.byUrl.get(u)).filter((p): p is PageData => !!p);
}

/**
 * Origem e destino de cada redirecionamento apontado: da página rastreada ou, quando a URL só foi
 * conferida como link (não virou página), do crawl.linkStatus.
 */
function redirectsOf(issue: Issue, ctx: FixContext): [string, string][] {
  return issue.affectedUrls.flatMap((u): [string, string][] => {
    const p = ctx.byUrl.get(u);
    if (p && p.fetch.finalUrl !== p.fetch.url) return [[p.fetch.url, p.fetch.finalUrl]];
    const s = ctx.crawl.linkStatus.get(u);
    return s?.finalUrl && s.finalUrl !== u ? [[u, s.finalUrl]] : [];
  });
}

/** Abertura das correções que vão no <head>, já com o caminho certo na plataforma do site. */
const head = (ctx: FixContext) => pasteInHead(ctx.stack, ctx.t);

// ---------- trechos de servidor reaproveitados ----------

const HTTPS_SERVER = (t: T): FixItem[] => [
  {
    label: t("Vercel (vercel.json): força HTTPS e HSTS", "Vercel (vercel.json): forces HTTPS and HSTS"),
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
    label: t("Apache / hospedagem comum (.htaccess na raiz do site)", "Apache / shared hosting (.htaccess in the site root)"),
    kind: "server",
    code: `RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [L,R=301]
Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"`,
  },
  {
    label: t("Nginx (dentro do bloco server)", "Nginx (inside the server block)"),
    kind: "server",
    code: `if ($scheme = http) { return 301 https://$host$request_uri; }
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`,
  },
];

const COMPRESSION_SERVER = (t: T): FixItem[] => [
  {
    label: t("Apache / hospedagem comum (.htaccess na raiz do site)", "Apache / shared hosting (.htaccess in the site root)"),
    kind: "server",
    code: `<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml
</IfModule>`,
  },
  {
    label: t("Nginx (dentro do bloco http ou server)", "Nginx (inside the http or server block)"),
    kind: "server",
    code: `gzip on;
gzip_types text/html text/css application/javascript application/json image/svg+xml;
gzip_min_length 1024;`,
  },
  {
    label: t("Cloudflare (sem mexer no servidor)", "Cloudflare (no server changes)"),
    kind: "text",
    code: t(
      "Painel da Cloudflare > Speed > Optimization > ative Brotli. A compressão passa a valer em minutos.",
      "Cloudflare dashboard > Speed > Optimization > turn on Brotli. Compression takes effect within minutes.",
    ),
  },
];

/** Endereço do sitemap que de fato existe (o que respondeu ou o do robots.txt), senão o padrão. */
function sitemapUrl(ctx: FixContext): string {
  const live = ctx.crawl.sitemap.sources.find((x) => x.urlCount > 0)?.url;
  return live ?? ctx.crawl.robots.sitemaps[0] ?? `${ctx.crawl.origin}/sitemap.xml`;
}

/** robots.txt mínimo: só para quando o site não tem nenhum (ou ele dá erro). */
function robotsFile(ctx: FixContext): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl(ctx)}\n`;
}

/** Páginas que visitamos e que podem ir para o sitemap (200, indexáveis, canonical própria). */
function sitemapCandidates(ctx: FixContext): string[] {
  const isNoindex = (v: string | null) => !!v && /noindex|none/i.test(v);
  return [
    ...new Set(
      ctx.htmlPages
        .filter((p) => !isNoindex(p.metaRobots) && !isNoindex(p.xRobotsTag) && (!p.canonical || p.canonical === p.url))
        .map((p) => p.url),
    ),
  ];
}

/**
 * Sitemap montado com as páginas que visitamos. É só um ponto de partida: lista apenas a
 * amostra rastreada e não leva <lastmod> (não sabemos quando cada página mudou, e a data de
 * hoje seria falsa).
 */
function sitemapFile(ctx: FixContext, urls = sitemapCandidates(ctx)): string {
  const entries = urls.map((u) => `  <url>\n    <loc>${escapeHtml(u)}</loc>\n  </url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

/** Trechos <url> para ACRESCENTAR a um sitemap que já existe. */
function sitemapEntries(urls: string[]): string {
  return urls.map((u) => `<url>\n  <loc>${escapeHtml(u)}</loc>\n</url>`).join("\n");
}

/** Idioma do conteúdo: cabeçalho Content-Language, og:locale ou hreflang da própria home; senão, o do relatório. */
function siteLang(ctx: FixContext): string {
  const home = ctx.crawl.pages.find((p) => p.depth === 0);
  const fromHeader = home?.fetch.headers["content-language"]?.split(",")[0]?.trim();
  const fromOg = home?.social?.["og:locale"]?.replace("_", "-");
  const fromHreflang = home?.hreflang.find((h) => h.href === home.url && h.lang !== "x-default")?.lang;
  const found = [fromHeader, fromOg, fromHreflang].find((l) => !!l && /^[a-z]{2}(-[a-z]{2})?$/i.test(l));
  return found ? found.replace(/^([a-z]{2})-([a-z]{2})$/i, (_m, a: string, b: string) => `${a.toLowerCase()}-${b.toUpperCase()}`) : ctx.t("pt-BR", "en");
}

function organizationJsonLd(ctx: FixContext): string {
  const home = ctx.crawl.pages.find((p) => p.depth === 0);
  const logo = home?.images.find((i) => /logo/i.test(i.src) || /logo/i.test(i.alt ?? ""))?.src;
  const sameAs = (home?.links ?? [])
    .filter((l) => {
      try {
        return /(^|\.)(instagram|facebook|linkedin|youtube|tiktok|x|twitter)\.com$/i.test(new URL(l.url).hostname);
      } catch {
        return false;
      }
    })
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

/** Redirecionamento 301 de uma URL, no formato da plataforma do site. */
function redirectItem(ctx: FixContext, url: string | undefined, label: string, from: string, to: string): FixItem {
  return { url, label, ...redirectCode(from, to, ctx.stack, ctx.t) };
}

// ---------- geradores por check ----------

const titleFix: Generator = (issue, ctx) => {
  const { t } = ctx;
  // em títulos duplicados, garante que as sugestões também não se repitam
  const used = new Set<string>();
  const items = pagesOf(issue, ctx).map((p) => {
    let title = suggestTitle(p, ctx.brand, ctx.lang);
    const slug = humanizeSlug(p.url);
    if (used.has(title) && slug) title = truncate(`${pageTopic(p, ctx.brand)} - ${slug} | ${ctx.brand}`, 60);
    used.add(title);
    return { url: p.url, label: t("Título novo da página", "New page title"), kind: "html" as const, code: `<title>${escapeHtml(title)}</title>` };
  });
  return {
    howTo: t(
      `${head(ctx)} Cada página precisa de um título só dela, com até 60 caracteres. Montamos com o assunto da página e o nome ${ctx.brand}.`,
      `${head(ctx)} Each page needs a title of its own, up to 60 characters. We built it from the page topic and the name ${ctx.brand}.`,
    ),
    items,
  };
};

const descriptionFix: Generator = (issue, ctx) => ({
  howTo: ctx.t(
    `${head(ctx)} A descrição é o texto que aparece embaixo do título no Google. Escrevemos uma com os assuntos da própria página; ajuste o tom se quiser.`,
    `${head(ctx)} The description is the text shown under the title on Google. We wrote one from the page's own topics; adjust the tone if you like.`,
  ),
  items: pagesOf(issue, ctx).map((p) => ({
    url: p.url,
    label: ctx.t("Descrição nova (aparece no Google)", "New description (shown on Google)"),
    kind: "html",
    code: `<meta name="description" content="${escapeHtml(suggestDescription(p, ctx.brand, ctx.lang))}">`,
  })),
});

const canonicalFix: Generator = (issue, ctx) => ({
  howTo: ctx.t(
    `${head(ctx)} Deixe só uma linha canonical por página, apontando para o endereço dela mesma (se a página for cópia de outra de propósito, ignore esta correção).`,
    `${head(ctx)} Keep a single canonical line per page, pointing to the page's own address (if the page is an intentional copy of another one, ignore this fix).`,
  ),
  items: pagesOf(issue, ctx).map((p) => ({
    url: p.url,
    label: ctx.t("Canonical correto", "Correct canonical"),
    kind: "html",
    code: `<link rel="canonical" href="${escapeHtml(p.url)}">`,
  })),
});

/** Dica da plataforma com espaço na frente, ou nada. */
const tipOf = (ctx: FixContext, topic: Parameters<typeof platformTip>[1]) => {
  const tip = platformTip(ctx.stack, topic, ctx.t);
  return tip ? ` ${tip}` : "";
};

/** Sitemap que já existe: nunca trocar por uma lista parcial, só tirar (ou acrescentar) URLs. */
const sitemapUrlsFix =
  (why: L): Generator =>
  (issue, ctx) => {
    const origin =
      tipOf(ctx, "sitemapEdit") ||
      ctx.t(
        " Se o sitemap é gerado por plugin ou pela plataforma, corrija a configuração da página e ele se atualiza sozinho.",
        " If a plugin or the platform generates the sitemap, fix the page's settings and it updates itself.",
      );
    const n = issue.affectedUrls.length;
    return {
      howTo: ctx.t(
        `${why.pt} Mexa só nesses endereços; não troque o arquivo inteiro.${origin}`,
        `${why.en} Change only these addresses; don't replace the whole file.${origin}`,
      ),
      items: [
        {
          label: ctx.t(`Endereços do sitemap com o problema (${plural(n, "endereço", "endereços")})`, `Sitemap addresses with the problem (${plural(n, "address", "addresses")})`),
          kind: "text",
          code: issue.affectedUrls.slice(0, 50).join("\n") + (n > 50 ? `\n(+${n - 50})` : ""),
        },
      ],
    };
  };

const GENERATORS: Record<string, Generator> = {
  "title-missing": titleFix,
  "title-too-long": titleFix,
  "title-too-short": titleFix,
  "title-duplicate": titleFix,
  "title-multiple": (issue, ctx) => {
    const fix = titleFix(issue, ctx);
    return (
      fix && {
        ...fix,
        howTo: ctx.t(
          `Estas páginas têm mais de uma tag <title>. Apague todas e deixe só esta. ${fix.howTo}`,
          `These pages have more than one <title> tag. Delete them all and keep only this one. ${fix.howTo}`,
        ),
      }
    );
  },
  "meta-description-missing": descriptionFix,
  "meta-description-length": descriptionFix,
  "meta-description-duplicate": descriptionFix,

  "h1-missing": (issue, ctx) => ({
    howTo: ctx.t(
      `Coloque este título principal no topo do conteúdo de cada página (só um <h1> por página).${tipOf(ctx, "h1")}`,
      `Put this main heading at the top of each page's content (only one <h1> per page).${tipOf(ctx, "h1")}`,
    ),
    items: pagesOf(issue, ctx).map((p) => ({
      url: p.url,
      label: ctx.t("Título principal (H1)", "Main heading (H1)"),
      kind: "html",
      code: `<h1>${escapeHtml(pageTopic(p, ctx.brand))}</h1>`,
    })),
  }),
  "h1-multiple": (issue, ctx) => ({
    howTo: ctx.t(
      "Mantenha só o primeiro <h1> e troque os outros por <h2>, como abaixo. O visual pode continuar igual via CSS.",
      "Keep only the first <h1> and change the others to <h2>, as below. The look can stay the same via CSS.",
    ),
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.headings
        .filter((h) => h.level === 1)
        .slice(1)
        .map((h) => ({ url: p.url, label: ctx.t("Troque este H1 por H2", "Change this H1 to H2"), kind: "html" as const, code: `<h2>${escapeHtml(h.text)}</h2>` })),
    ),
  }),

  "canonical-missing": canonicalFix,
  "canonical-multiple": canonicalFix,
  "canonical-broken": canonicalFix,
  "canonical-cross-domain": canonicalFix,
  "canonical-points-elsewhere": canonicalFix,

  noindex: (issue, ctx) => ({
    howTo: ctx.t(
      `Estas páginas pedem para o Google NÃO mostrá-las. Se elas devem aparecer no Google, troque a linha robots por esta.${tipOf(ctx, "noindex")} Se o noindex é de propósito (área de cliente, carrinho, página de obrigado), ignore.`,
      `These pages ask Google NOT to show them. If they should appear on Google, replace the robots line with this one.${tipOf(ctx, "noindex")} If the noindex is intentional (customer area, cart, thank-you page), ignore this.`,
    ),
    items: pagesOf(issue, ctx).map((p) => ({
      url: p.url,
      label: p.metaRobots
        ? ctx.t(`Troque <meta name="robots" content="${p.metaRobots}"> por:`, `Replace <meta name="robots" content="${p.metaRobots}"> with:`)
        : ctx.t("Remova o cabeçalho X-Robots-Tag noindex e use:", "Remove the X-Robots-Tag noindex header and use:"),
      kind: "html",
      code: `<meta name="robots" content="index, follow">`,
    })),
  }),
  "noindex-in-sitemap": sitemapUrlsFix({
    pt: "O sitemap lista páginas que pedem para não aparecer no Google (noindex). Se elas devem ficar fora do Google, tire-as do sitemap; se devem aparecer, o problema é o noindex.",
    en: "The sitemap lists pages that ask not to appear on Google (noindex). If they should stay out of Google, remove them from the sitemap; if they should appear, the problem is the noindex.",
  }),

  "viewport-missing": (issue, ctx) => ({
    howTo: ctx.t(`${head(ctx)} Sem esta linha o site aparece minúsculo no celular.`, `${head(ctx)} Without this line the site looks tiny on phones.`),
    items: [
      {
        label: ctx.t(
          `Cole no <head> de todas as páginas (${plural(issue.affectedUrls.length, "página", "páginas")} sem a linha)`,
          `Paste into the <head> of every page (${plural(issue.affectedUrls.length, "page", "pages")} missing the line)`,
        ),
        kind: "html",
        code: `<meta name="viewport" content="width=device-width, initial-scale=1">`,
      },
    ],
  }),
  "viewport-not-responsive": (issue, ctx) => ({
    howTo: ctx.t(
      "Troque a linha viewport atual por esta. Ela deixa o site se ajustar à tela do celular e permite zoom.",
      "Replace the current viewport line with this one. It lets the site fit the phone screen and allows zooming.",
    ),
    items: [
      {
        label: ctx.t(`Linha viewport correta (${plural(issue.affectedUrls.length, "página", "páginas")})`, `Correct viewport line (${plural(issue.affectedUrls.length, "page", "pages")})`),
        kind: "html",
        code: `<meta name="viewport" content="width=device-width, initial-scale=1">`,
      },
    ],
  }),
  // etapa 1 (frente imagens/a11y): check novo, separado do viewport-not-responsive
  "viewport-zoom-blocked": (issue, ctx) => ({
    howTo: ctx.t(
      "Troque a linha viewport atual por esta, sem user-scalable=no nem maximum-scale. Assim quem precisa consegue ampliar o texto.",
      "Replace the current viewport line with this one, without user-scalable=no or maximum-scale. That way people who need it can zoom in on the text.",
    ),
    items: [
      {
        label: ctx.t(`Linha viewport com zoom liberado (${issue.affectedUrls.length} páginas)`, `Viewport line with zoom allowed (${issue.affectedUrls.length} pages)`),
        kind: "html",
        code: `<meta name="viewport" content="width=device-width, initial-scale=1">`,
      },
    ],
  }),
  "html-lang-missing": (_issue, ctx) => ({
    howTo: ctx.t(
      `Troque a primeira tag <html> do site por esta, com o idioma do conteúdo (troque o código se o texto for de outro idioma).${tipOf(ctx, "theme")}`,
      `Replace the site's opening <html> tag with this one, with the content's language (change the code if the text is in another language).${tipOf(ctx, "theme")}`,
    ),
    items: [{ label: ctx.t("Tag <html> com idioma", "<html> tag with language"), kind: "html", code: `<html lang="${siteLang(ctx)}">` }],
  }),

  "img-missing-alt": (issue, ctx) => ({
    howTo: ctx.t(
      "O texto alternativo (alt) descreve a imagem para o Google e para quem usa leitor de tela. Sugerimos um a partir do nome do arquivo; troque se a descrição não bater com a foto.",
      "The alternative text (alt) describes the image for Google and for screen reader users. We suggest one based on the file name; change it if the description doesn't match the picture.",
    ),
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.images
        .filter((i) => i.alt === null && !i.decorative)
        .map((i) => ({
          url: p.url,
          label: ctx.t("Imagem com texto alternativo", "Image with alternative text"),
          kind: "html" as const,
          code: `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(altFromSrc(i.src, pageTopic(p, ctx.brand)))}">`,
        })),
    ),
  }),
  "img-lazy-missing": (issue, ctx) => ({
    howTo: ctx.t(
      `Adicione loading="lazy" nas imagens que ficam mais para baixo na página (deixe as 2 primeiras sem).${wpOnly(ctx.stack, "No WordPress 5.5+ isso já vem ligado; atualize o WordPress ou o tema.")}`,
      `Add loading="lazy" to images further down the page (leave the first 2 without it).${wpOnly(ctx.stack, "WordPress 5.5+ does this by default; update WordPress or the theme.")}`,
    ),
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.images
        .filter((i) => !i.lazy)
        .slice(2, 6)
        .map((i) => ({
          url: p.url,
          label: ctx.t("Imagem com carregamento tardio", "Lazy-loaded image"),
          kind: "html" as const,
          code: `<img src="${escapeHtml(i.src)}" loading="lazy" alt="${escapeHtml(i.alt ?? "")}">`,
        })),
    ),
  }),
  "inline-media-bloat": (issue, ctx) => ({
    howTo: ctx.t(
      "Mova SVGs grandes e imagens em base64 para arquivos externos (.svg, .webp ou .avif) com cache no servidor.",
      "Move large inline SVGs and base64 images into external cacheable files (.svg, .webp, or .avif).",
    ),
    items: issue.affectedUrls.slice(0, 5).map((url) => ({
      url,
      label: ctx.t("Trocar mídia embutida por arquivo externo", "Replace inline media with an external file"),
      code: '<img src="/assets/ilustracao.svg" alt="..." width="320" height="240" loading="lazy">',
      kind: "html" as const,
    })),
  }),

  "structured-data-missing": (_issue, ctx) => ({
    howTo: ctx.t(
      "Cole este código no <head> da página inicial. Ele diz ao Google o nome da empresa, o site e as redes sociais (ajuda a aparecer o painel da marca na busca). Confira em search.google.com/test/rich-results depois.",
      "Paste this code into the <head> of the home page. It tells Google the company name, the website and the social profiles (it helps the brand panel show up in search). Check it at search.google.com/test/rich-results afterwards.",
    ),
    items: [{ url: `${ctx.crawl.origin}/`, label: ctx.t("Dados estruturados da empresa (JSON-LD)", "Company structured data (JSON-LD)"), kind: "html", code: organizationJsonLd(ctx) }],
  }),
  "structured-data-no-organization": (_issue, ctx) => ({
    howTo: ctx.t(
      "A página inicial tem dados estruturados, mas falta dizer quem é a empresa. Cole este código no <head> da página inicial, junto do que já existe.",
      "The home page has structured data, but it doesn't say who the company is. Paste this code into the <head> of the home page, next to what is already there.",
    ),
    items: [{ url: `${ctx.crawl.origin}/`, label: ctx.t("Dados estruturados da empresa (JSON-LD)", "Company structured data (JSON-LD)"), kind: "html", code: organizationJsonLd(ctx) }],
  }),

  "robots-missing": (_issue, ctx) => ({
    howTo: ctx.t(
      `Crie um arquivo chamado robots.txt na raiz do site (onde fica o index) com o conteúdo abaixo.${tipOf(ctx, "robots")}`,
      `Create a file named robots.txt in the site root (where the index file is) with the content below.${tipOf(ctx, "robots")}`,
    ),
    items: [{ label: "robots.txt", kind: "file", code: robotsFile(ctx) }],
  }),
  "robots-blocks-all": (_issue, ctx) => ({
    howTo: ctx.t(
      `Seu robots.txt está bloqueando o Google de ver o site inteiro. Apague só a linha "Disallow: /" do grupo que vale para todos os robôs (User-agent: *); as outras regras podem ficar.${tipOf(ctx, "robots")}${tipOf(ctx, "noindex")}`,
      `Your robots.txt is blocking Google from the whole site. Delete only the "Disallow: /" line in the group for all robots (User-agent: *); the other rules can stay.${tipOf(ctx, "robots")}${tipOf(ctx, "noindex")}`,
    ),
    items: [
      {
        label: ctx.t("robots.txt de hoje, sem o bloqueio geral", "Today's robots.txt without the site-wide block"),
        kind: "file",
        code: ctx.crawl.robots.exists ? robotsWithout(ctx.crawl.robots.body, ["*", "googlebot"], (path) => path === "/") : robotsFile(ctx),
      },
    ],
  }),
  "robots-no-sitemap": (_issue, ctx) => ({
    howTo: ctx.t(
      `Acrescente esta linha no final do seu robots.txt, sem apagar o que já existe.${tipOf(ctx, "robots")}`,
      `Add this line at the end of your robots.txt, without deleting what is already there.${tipOf(ctx, "robots")}`,
    ),
    items: [{ label: ctx.t("Linha para o robots.txt", "Line for robots.txt"), kind: "file", code: `Sitemap: ${sitemapUrl(ctx)}` }],
  }),
  "sitemap-missing": (issue, ctx) => {
    const urls = sitemapCandidates(ctx);
    const tip = tipOf(ctx, "sitemap");
    const tried = issue.affectedUrls.slice(0, 3).join(", ");
    // Shopify, Wix e companhia já geram o sitemap: o certo é achar o dele, não subir outro
    if (autoSitemap(ctx.stack.platform)) {
      return {
        howTo: ctx.t(
          `Não conseguimos ler um sitemap (tentamos ${tried || "/sitemap.xml"}).${tip} Abra ${ctx.crawl.origin}/sitemap.xml no navegador: se abrir, envie esse endereço no Google Search Console (Sitemaps > Adicionar). Se não abrir, fale com o suporte da plataforma.`,
          `We couldn't read a sitemap (we tried ${tried || "/sitemap.xml"}).${tip} Open ${ctx.crawl.origin}/sitemap.xml in your browser: if it loads, submit that address in Google Search Console (Sitemaps > Add). If it doesn't, contact the platform's support.`,
        ),
        items: [{ label: ctx.t("Endereço para enviar ao Search Console", "Address to submit in Search Console"), kind: "text", code: `${ctx.crawl.origin}/sitemap.xml` }],
      };
    }
    return {
      howTo: ctx.t(
        `O melhor caminho é ligar o gerador de sitemap da sua plataforma, que inclui todas as páginas e se atualiza sozinho.${tip} Se não houver gerador, use o arquivo abaixo como ponto de partida: ele lista só as ${plural(urls.length, "página", "páginas")} que visitamos nesta auditoria, então acrescente as que faltarem. Salve como sitemap.xml na raiz do site e envie o endereço no Google Search Console (Sitemaps > Adicionar).`,
        `The best option is to turn on your platform's sitemap generator, which includes every page and updates itself.${tip} If there is no generator, use the file below as a starting point: it only lists the ${plural(urls.length, "page", "pages")} we visited in this audit, so add the missing ones. Save it as sitemap.xml in the site root and submit its address in Google Search Console (Sitemaps > Add).`,
      ),
      items: [
        {
          label: ctx.t(`sitemap.xml inicial (parcial: ${plural(urls.length, "página visitada", "páginas visitadas")})`, `Starter sitemap.xml (partial: ${plural(urls.length, "visited page", "visited pages")})`),
          kind: "file",
          code: sitemapFile(ctx, urls),
        },
        { label: ctx.t("Linha para o robots.txt", "Line for robots.txt"), kind: "file", code: `Sitemap: ${ctx.crawl.origin}/sitemap.xml` },
      ],
    };
  },
  "sitemap-bad-urls": sitemapUrlsFix({
    pt: "O sitemap tem endereços que dão erro ou redirecionam. Troque cada um pelo endereço final (se a página mudou de lugar) ou tire do sitemap (se ela não existe mais).",
    en: "The sitemap has addresses that return errors or redirect. Replace each one with the final address (if the page moved) or remove it from the sitemap (if it no longer exists).",
  }),

  "not-https": (_issue, ctx) => ({
    howTo: ctx.t(
      "Primeiro ative o certificado SSL grátis no painel da sua hospedagem (procure por \"SSL\" ou \"Let's Encrypt\"). Depois cole a regra do seu tipo de servidor para mandar todo mundo para o https.",
      "First turn on the free SSL certificate in your hosting dashboard (look for \"SSL\" or \"Let's Encrypt\"). Then paste the rule for your server type to send everyone to https.",
    ),
    items: HTTPS_SERVER(ctx.t),
  }),
  "no-hsts": (_issue, ctx) => ({
    howTo: ctx.t(
      "Cole a regra do seu tipo de servidor. Ela avisa o navegador para sempre usar a versão segura do site.",
      "Paste the rule for your server type. It tells the browser to always use the secure version of the site.",
    ),
    items: HTTPS_SERVER(ctx.t),
  }),
  "no-compression": (_issue, ctx) => ({
    howTo: ctx.t("Ative a compressão no servidor. Use só a opção do seu tipo de hospedagem.", "Turn on compression on the server. Use only the option for your type of hosting."),
    items: COMPRESSION_SERVER(ctx.t),
  }),
  "mixed-content": (issue, ctx) => ({
    howTo: ctx.t(
      `Estas páginas carregam arquivos pelo endereço antigo (http). Troque cada endereço pelo da direita (https).${wpOnly(ctx.stack, "No WordPress, o plugin Better Search Replace troca todos de uma vez.")}`,
      `These pages load files from the old address (http). Replace each address with the https one shown after the arrow.${wpOnly(ctx.stack, "On WordPress, the Better Search Replace plugin replaces them all at once.")}`,
    ),
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.mixedContent.map((r) => ({ url: p.url, label: ctx.t("Troque este endereço", "Replace this address"), kind: "text" as const, code: `${r}\n→ ${r.replace(/^http:/, "https:")}` })),
    ),
  }),

  "redirect-chain": (issue, ctx) => ({
    howTo: ctx.t(
      `Cada endereço antigo deve ir direto para a página final, num pulo só. ${redirectWhere(ctx.stack, ctx.t)} Se não for você quem cuida do site, envie as regras para quem cuida.`,
      `Each old address should go straight to the final page, in a single hop. ${redirectWhere(ctx.stack, ctx.t)} If you don't manage the site yourself, send the rules to whoever does.`,
    ),
    items: redirectsOf(issue, ctx).map(([from, to]) => redirectItem(ctx, from, ctx.t("Redirecionamento direto", "Direct redirect"), from, to)),
  }),
  "temporary-redirect": (issue, ctx) => ({
    howTo: ctx.t(
      `Se a mudança de endereço é definitiva, troque o redirecionamento temporário (302) por permanente (301). Se é temporária de propósito (promoção, manutenção), ignore. ${redirectWhere(ctx.stack, ctx.t)}`,
      `If the address change is permanent, replace the temporary redirect (302) with a permanent one (301). If it is temporary on purpose (a promotion, maintenance), ignore this. ${redirectWhere(ctx.stack, ctx.t)}`,
    ),
    items: redirectsOf(issue, ctx).map(([from, to]) => redirectItem(ctx, from, ctx.t("Redirecionamento permanente", "Permanent redirect"), from, to)),
  }),
  "internal-links-to-redirects": (issue, ctx) => {
    const redirected = new Map(
      ctx.crawl.pages.filter((p) => p.depth > 0 && p.fetch.redirectChain.length > 0).map((p) => [p.fetch.url, p.fetch.finalUrl]),
    );
    // links conferidos sem virar página rastreada também entram
    for (const [u, s] of ctx.crawl.linkStatus) if (s.redirectChain?.length && s.finalUrl && !redirected.has(u)) redirected.set(u, s.finalUrl);
    return {
      howTo: ctx.t(
        "Estes links passam por um redirecionamento antes de chegar. Troque o endereço do link pelo final.",
        "These links go through a redirect before arriving. Replace the link address with the final one.",
      ),
      items: pagesOf(issue, ctx).flatMap((p) =>
        p.links
          .filter((l) => redirected.has(l.url))
          .map((l) => ({ url: p.url, label: `Link "${l.text || l.url}"`, kind: "html" as const, code: `<a href="${escapeHtml(redirected.get(l.url)!)}">` })),
      ),
    };
  },
  "broken-internal-links": (issue, ctx) => ({
    howTo: ctx.t(
      `Estes links levam a páginas que não existem. O melhor é corrigir ou remover o link nas páginas indicadas. Se o endereço antigo ainda recebe visitas, redirecione-o para a página mais parecida (sugestão abaixo; confira se o destino faz sentido). ${redirectWhere(ctx.stack, ctx.t)}`,
      `These links lead to pages that don't exist. The best fix is to correct or remove the link on the pages listed. If the old address still gets visits, redirect it to the most similar page (suggestion below; check that the destination makes sense). ${redirectWhere(ctx.stack, ctx.t)}`,
    ),
    items: issue.affectedUrls.map((target) => {
      const from = [...(ctx.crawl.inlinks.get(target) ?? [])].slice(0, 3);
      const match = closestPage(target, ctx.htmlPages);
      const where = from.length ? ctx.t(` (aparece em ${from.map(pathOf).join(", ")})`, ` (found on ${from.map(pathOf).join(", ")})`) : "";
      const label = ctx.t(`Link quebrado para ${pathOf(target)}${where}`, `Broken link to ${pathOf(target)}${where}`);
      return match
        ? redirectItem(ctx, from[0], label, target, match.url)
        : { url: from[0], label, kind: "text" as const, code: ctx.t(`Remova ou corrija o link para ${target}`, `Remove or fix the link to ${target}`) };
    }),
  }),
  "page-4xx": (issue, ctx) => ({
    howTo: ctx.t(
      `Estas páginas não existem mais. Se elas foram trocadas por outras, redirecione para a mais parecida (sugestão abaixo; confira o destino). Se sumiram de vez, deixe o 404 e tire os links que apontam para elas: mandar tudo para a página inicial o Google trata como erro do mesmo jeito. ${redirectWhere(ctx.stack, ctx.t)}`,
      `These pages no longer exist. If they were replaced by others, redirect them to the most similar page (suggestion below; check the destination). If they are gone for good, keep the 404 and remove the links pointing to them: Google treats sending everything to the home page as an error anyway. ${redirectWhere(ctx.stack, ctx.t)}`,
    ),
    items: issue.affectedUrls.map((u) => {
      const match = closestPage(u, ctx.htmlPages);
      return match
        ? redirectItem(ctx, u, ctx.t("Redirecionamento da página que sumiu", "Redirect for the missing page"), u, match.url)
        : {
            url: u,
            label: ctx.t("Sem página parecida", "No similar page"),
            kind: "text" as const,
            code: ctx.t(`Deixe ${pathOf(u)} responder 404 e tire os links que apontam para ela.`, `Let ${pathOf(u)} return 404 and remove the links pointing to it.`),
          };
    }),
  }),
  "broken-external-links": (issue, ctx) => ({
    howTo: ctx.t(
      "Estes links para outros sites não funcionam mais. Remova o link ou troque por outra fonte nas páginas indicadas.",
      "These links to other sites no longer work. Remove the link or replace it with another source on the pages listed.",
    ),
    items: issue.affectedUrls.map((target) => ({
      url: [...(ctx.crawl.inlinks.get(target) ?? [])][0],
      label: ctx.t("Link externo quebrado", "Broken external link"),
      kind: "text" as const,
      code: ctx.t(`Remova ou troque: ${target}`, `Remove or replace: ${target}`),
    })),
  }),
  "nofollow-internal-links": (issue, ctx) => ({
    howTo: ctx.t("Tire o rel=\"nofollow\" destes links para o próprio site. Fica assim:", "Remove rel=\"nofollow\" from these links to your own site. Like this:"),
    items: pagesOf(issue, ctx).flatMap((p) =>
      p.links
        .filter((l) => l.internal && l.nofollow)
        .map((l) => ({ url: p.url, label: `Link "${l.text || l.url}"`, kind: "html" as const, code: `<a href="${escapeHtml(l.url)}">${escapeHtml(l.text)}</a>` })),
    ),
  }),
  "no-internal-links": (issue, ctx) => {
    const top = ctx.htmlPages.filter((p) => p.depth <= 1).slice(0, 4);
    const seeAlso = ctx.t("Veja também", "See also");
    const block = `<nav aria-label="${seeAlso}">\n  <h2>${seeAlso}</h2>\n  <ul>\n${top
      .map((p) => `    <li><a href="${escapeHtml(pathOf(p.url))}">${escapeHtml(pageTopic(p, ctx.brand))}</a></li>`)
      .join("\n")}\n  </ul>\n</nav>`;
    return {
      howTo: ctx.t(
        "Estas páginas não levam a lugar nenhum do site. Cole este bloco de links no fim do conteúdo de cada uma.",
        "These pages don't link anywhere else on the site. Paste this block of links at the end of each page's content.",
      ),
      items: pagesOf(issue, ctx).map((p) => ({ url: p.url, label: ctx.t("Bloco \"Veja também\"", "\"See also\" block"), kind: "html" as const, code: block })),
    };
  },
  "thin-content": (issue, ctx) => ({
    howTo: ctx.t(
      "Estas páginas têm pouco texto para o Google entender o assunto. Use este roteiro para escrever pelo menos 300 palavras em cada uma.",
      "These pages have too little text for Google to understand the topic. Use this outline to write at least 300 words on each one.",
    ),
    items: pagesOf(issue, ctx).map((p) => {
      const topic = escapeHtml(pageTopic(p, ctx.brand));
      const brand = escapeHtml(ctx.brand);
      return {
        url: p.url,
        label: ctx.t(`Roteiro de texto (hoje: ${plural(p.wordCount, "palavra", "palavras")})`, `Content outline (currently: ${plural(p.wordCount, "word", "words")})`),
        kind: "html" as const,
        code: ctx.t(
          `<h2>O que é ${topic}</h2>\n<p>(2 a 3 frases explicando para quem é e qual problema resolve)</p>\n<h2>Como funciona</h2>\n<p>(passo a passo simples)</p>\n<h2>Por que escolher a ${brand}</h2>\n<p>(diferenciais, tempo de mercado, cidade/região que atende)</p>\n<h2>Perguntas frequentes</h2>\n<p>(3 perguntas que seus clientes sempre fazem, com a resposta)</p>`,
          `<h2>What is ${topic}</h2>\n<p>(2 to 3 sentences explaining who it is for and what problem it solves)</p>\n<h2>How it works</h2>\n<p>(simple step by step)</p>\n<h2>Why choose ${brand}</h2>\n<p>(what sets you apart, years in business, city/region you serve)</p>\n<h2>Frequently asked questions</h2>\n<p>(3 questions your customers always ask, with the answers)</p>`,
        ),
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
    lang: ctx.lang,
    t: ctx.t,
    pasteInHead: head(ctx),
    pasteIn: (topic) => pasteInHead(ctx.stack, ctx.t, topic),
    stack: ctx.stack,
    redirectItem: (url, label, from, to) => ({ url, label, ...redirectCode(from, to, ctx.stack, ctx.t) }),
    redirectWhere: redirectWhere(ctx.stack, ctx.t),
    tip: (topic) => tipOf(ctx, topic),
    wp: (text) => wpOnly(ctx.stack, text),
    sitemapEntries,
    sitemapUrl: () => sitemapUrl(ctx),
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
  if (!out) return undefined;
  // nada de .htaccess num site Wix nem dica de WordPress num site Next.js
  const items = itemsForStack(out.items, ctx.stack, ctx.t);
  if (!items.length) return undefined;
  const howTo = out.howTo + generatedCodeNote(issue.id, ctx.stack, ctx.t);
  const prompts = buildPrompts({ issue, howTo, items, crawl: ctx.crawl, byUrl: ctx.byUrl, brand: ctx.brand, platform: ctx.platform, stack: ctx.stack, lang: ctx.lang });
  return {
    howTo,
    items: items.slice(0, MAX_FIX_ITEMS),
    moreItems: Math.max(0, items.length - MAX_FIX_ITEMS),
    prompts,
  };
}

/** ids que têm correção pronta (usado nos testes e na página de vendas). */
export const FIXABLE_CHECK_IDS = [...new Set([...Object.keys(GENERATORS), ...Object.keys(EXTRA_GENERATORS)])];
