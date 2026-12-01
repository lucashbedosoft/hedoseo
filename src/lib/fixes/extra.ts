/**
 * Correções prontas ("Conserta pra mim") dos checks da ampliação v2.
 * Mesmo formato dos geradores de index.ts: passo a passo curto + trechos para colar,
 * montados com os dados reais do site. Os prompts para IA saem automaticamente deles.
 */
import { AI_SEARCH_BOTS } from "../checks/ai-search";
import { LIGHTHOUSE_RULES } from "../checks/pagespeed";
import { SCHEMA_RULES, missingProps } from "../checks/schema";
import type { CrawlResult, PageData } from "../crawler/types";
import type { FixItem, Issue } from "../report-types";
import { altFromSrc, escapeHtml, pageTopic, pathOf, suggestDescription, suggestTitle, truncate } from "./text";

/** O que os geradores extras recebem de index.ts (evita import circular). */
export interface ExtraHelpers {
  pagesOf: (issue: Issue) => PageData[];
  crawl: CrawlResult;
  htmlPages: PageData[];
  byUrl: Map<string, PageData>;
  brand: string;
  pasteInHead: string;
  redirectRule: (from: string, to: string) => string;
  sitemapFile: () => string;
  robotsFile: () => string;
  organizationJsonLd: () => string;
}

export type ExtraGenerator = (issue: Issue, h: ExtraHelpers) => { howTo: string; items: FixItem[] } | null;

// ---------- trechos reaproveitados ----------

/** Cabeçalhos HTTP para Vercel, Apache, Nginx e Cloudflare. */
function headerItems(headers: [string, string][]): FixItem[] {
  const vercel = JSON.stringify(
    { headers: [{ source: "/(.*)", headers: headers.map(([key, value]) => ({ key, value })) }] },
    null,
    2,
  );
  return [
    { label: "Vercel (vercel.json)", kind: "server", code: vercel },
    { label: "Apache / hospedagem comum (.htaccess na raiz)", kind: "server", code: `<IfModule mod_headers.c>\n${headers.map(([k, v]) => `  Header always set ${k} "${v}"`).join("\n")}\n</IfModule>` },
    { label: "Nginx (dentro do bloco server)", kind: "server", code: headers.map(([k, v]) => `add_header ${k} "${v}" always;`).join("\n") },
    { label: "Cloudflare (sem mexer no servidor)", kind: "text", code: `Painel da Cloudflare > Rules > Transform Rules > Modify Response Header > adicione:\n${headers.map(([k, v]) => `${k}: ${v}`).join("\n")}` },
  ];
}

const HTTPS_REDIRECT: FixItem[] = [
  { label: "Apache / hospedagem comum (.htaccess na raiz)", kind: "server", code: "RewriteEngine On\nRewriteCond %{HTTPS} off\nRewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [L,R=301]" },
  { label: "Nginx (bloco server da porta 80)", kind: "server", code: "server {\n  listen 80;\n  server_name _;\n  return 301 https://$host$request_uri;\n}" },
  { label: "Vercel, Netlify, Cloudflare", kind: "text", code: "Nesses serviços o redirecionamento para https é automático: confira se o domínio está ligado ao projeto e, na Cloudflare, ative SSL/TLS > Edge Certificates > Always Use HTTPS." },
];

const COMPRESS_ASSETS: FixItem[] = [
  { label: "Apache (.htaccess)", kind: "server", code: "<IfModule mod_deflate.c>\n  AddOutputFilterByType DEFLATE text/html text/css application/javascript text/javascript application/json image/svg+xml\n</IfModule>" },
  { label: "Nginx", kind: "server", code: "gzip on;\ngzip_types text/css application/javascript text/javascript application/json image/svg+xml;\ngzip_min_length 1024;" },
  { label: "Cloudflare", kind: "text", code: "Speed > Optimization > Content Optimization > ative Brotli." },
];

const CACHE_ASSETS: FixItem[] = [
  { label: "Apache (.htaccess)", kind: "server", code: "<IfModule mod_expires.c>\n  ExpiresActive On\n  ExpiresByType image/webp \"access plus 1 year\"\n  ExpiresByType image/avif \"access plus 1 year\"\n  ExpiresByType image/jpeg \"access plus 1 year\"\n  ExpiresByType image/png \"access plus 1 year\"\n  ExpiresByType image/svg+xml \"access plus 1 year\"\n  ExpiresByType text/css \"access plus 1 year\"\n  ExpiresByType application/javascript \"access plus 1 year\"\n  ExpiresByType font/woff2 \"access plus 1 year\"\n</IfModule>" },
  { label: "Nginx", kind: "server", code: "location ~* \\.(css|js|webp|avif|jpe?g|png|gif|svg|woff2)$ {\n  expires 1y;\n  add_header Cache-Control \"public, max-age=31536000, immutable\";\n}" },
  { label: "WordPress", kind: "text", code: "Instale um plugin de cache (WP Rocket, LiteSpeed Cache ou W3 Total Cache) e ative \"Cache do navegador\"." },
];

const list = (xs: string[], max = 8) => xs.slice(0, max).join("\n") + (xs.length > max ? `\n(+${xs.length - max} outros)` : "");

function perPage(issue: Issue, h: ExtraHelpers, label: string, code: (p: PageData) => string | null, kind: FixItem["kind"] = "html"): FixItem[] {
  return h
    .pagesOf(issue)
    .map((p): FixItem | null => {
      const c = code(p);
      return c ? { url: p.url, label, kind, code: c } : null;
    })
    .filter((x): x is FixItem => !!x);
}

const siteText = (label: string, code: string): FixItem[] => [{ label, kind: "text", code }];

function ogBlock(p: PageData, h: ExtraHelpers): string {
  const img = p.social?.["og:image"] || p.images.find((i) => !i.src.startsWith("data:") && !/\.svg/i.test(i.src))?.src || `${h.crawl.origin}/og.png`;
  const abs = (() => {
    try {
      return new URL(img, p.url).toString();
    } catch {
      return img;
    }
  })();
  return [
    `<meta property="og:type" content="${p.depth === 0 ? "website" : "article"}">`,
    `<meta property="og:site_name" content="${escapeHtml(h.brand)}">`,
    `<meta property="og:title" content="${escapeHtml(suggestTitle(p, h.brand))}">`,
    `<meta property="og:description" content="${escapeHtml(p.metaDescription || suggestDescription(p, h.brand))}">`,
    `<meta property="og:url" content="${escapeHtml(p.canonical ?? p.url)}">`,
    `<meta property="og:image" content="${escapeHtml(abs)}">`,
    `<meta property="og:locale" content="pt_BR">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join("\n");
}

function breadcrumbJsonLd(p: PageData, h: ExtraHelpers): string {
  const u = new URL(p.url);
  const parts = u.pathname.split("/").filter(Boolean);
  const items = [{ name: "Início", item: `${h.crawl.origin}/` }];
  parts.forEach((seg, i) => {
    const url = `${h.crawl.origin}/${parts.slice(0, i + 1).join("/")}${i === parts.length - 1 && u.pathname.endsWith("/") ? "/" : ""}`;
    const known = h.byUrl.get(url) ?? h.byUrl.get(`${url}/`);
    const name = i === parts.length - 1 ? pageTopic(p, h.brand) : known ? pageTopic(known, h.brand) : decodeURIComponent(seg).replace(/[-_]+/g, " ");
    items.push({ name, item: url });
  });
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.item })),
  };
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n</script>`;
}

function articleJsonLd(p: PageData, h: ExtraHelpers): string {
  const img = p.social?.["og:image"] || p.images.find((i) => !i.src.startsWith("data:"))?.src;
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: truncate(pageTopic(p, h.brand), 110),
    datePublished: p.publishedTime ?? "AAAA-MM-DD",
    dateModified: p.modifiedTime ?? p.publishedTime ?? "AAAA-MM-DD",
    author: { "@type": "Person", name: p.author ?? "Nome do autor", url: `${h.crawl.origin}/sobre` },
    publisher: { "@type": "Organization", name: h.brand },
    mainEntityOfPage: p.canonical ?? p.url,
  };
  if (img) data.image = [img];
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n</script>`;
}

function productJsonLd(p: PageData, h: ExtraHelpers): string {
  const img = p.social?.["og:image"] || p.images.find((i) => !i.src.startsWith("data:"))?.src;
  const price = p.fetch.body.match(/R\$\s?([\d.]+,\d{2})/)?.[1]?.replace(/\./g, "").replace(",", ".");
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: pageTopic(p, h.brand),
    ...(img && { image: [img] }),
    description: p.metaDescription ?? suggestDescription(p, h.brand),
    brand: { "@type": "Brand", name: h.brand },
    offers: {
      "@type": "Offer",
      url: p.canonical ?? p.url,
      priceCurrency: "BRL",
      price: price ?? "0.00",
      availability: "https://schema.org/InStock",
    },
  };
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n</script>`;
}

function llmsTxt(h: ExtraHelpers): string {
  const home = h.htmlPages.find((p) => p.depth === 0);
  const desc = home?.metaDescription ?? (home ? suggestDescription(home, h.brand) : "");
  const pages = h.htmlPages
    .filter((p) => p.depth > 0 && p.wordCount > 80)
    .slice(0, 20)
    .map((p) => `- [${pageTopic(p, h.brand)}](${p.url})${p.metaDescription ? `: ${truncate(p.metaDescription, 120)}` : ""}`);
  return `# ${h.brand}\n\n> ${desc}\n\n## Páginas principais\n\n${pages.join("\n") || `- [Início](${h.crawl.origin}/)`}\n\n## Contato\n\n- Site: ${h.crawl.origin}/\n`;
}

function robotsWithAiBots(h: ExtraHelpers): string {
  const kept = h.crawl.robots.body
    .split(/\r?\n/)
    .filter((l) => !/^\s*sitemap\s*:/i.test(l))
    .join("\n")
    .trim();
  const allow = AI_SEARCH_BOTS.map((b) => `User-agent: ${b}\nAllow: /`).join("\n\n");
  const sitemaps = h.crawl.robots.sitemaps.length ? h.crawl.robots.sitemaps : [`${h.crawl.origin}/sitemap.xml`];
  return `${allow}\n\n${kept}\n\n${sitemaps.map((s) => `Sitemap: ${s}`).join("\n")}\n`;
}

const issueExamples = (issue: Issue) => issue.description.split("Exemplos: ")[1]?.split("; ").filter(Boolean) ?? [];

// ---------- geradores ----------

const lighthouseFix: ExtraGenerator = (issue, h) => {
  const rule = LIGHTHOUSE_RULES.find((r) => r.id === issue.id);
  const ps = h.crawl.pageSpeed;
  const items = rule?.audits.flatMap((a) => ps?.audits[a]?.items ?? []) ?? [];
  return {
    howTo: `${rule?.recommendation ?? issue.recommendation} Depois de corrigir, rode de novo em pagespeed.web.dev para conferir.`,
    items: [
      {
        url: ps?.url,
        label: items.length ? "Arquivos e elementos apontados pelo Google" : "O que o Google mediu",
        kind: "text",
        code: items.length ? list([...new Set(items)]) : issue.description,
      },
    ],
  };
};

const fieldCwvFix: ExtraGenerator = (issue, h) => ({
  howTo: `${issue.recommendation} Os dados de usuários reais levam cerca de 28 dias para refletir a melhora no Google.`,
  items: siteText("Ordem sugerida", [
    "1. Imagem principal: comprimir (WebP, até 150 KB), tirar loading=\"lazy\" e colocar fetchpriority=\"high\".",
    "2. Scripts: adicionar defer e remover plugins/pixels que não usa.",
    "3. Layout: width/height em todas as imagens e espaço reservado para banners.",
    "4. Servidor: cache de página e CDN.",
    `Medição completa: https://pagespeed.web.dev/analysis?url=${encodeURIComponent(h.crawl.pageSpeed?.url ?? h.crawl.origin)}`,
  ].join("\n")),
});

const schemaRuleFix: ExtraGenerator = (issue, h) => {
  const rule = SCHEMA_RULES.find((r) => `schema-${r.id}-incomplete` === issue.id);
  if (!rule) return null;
  return {
    howTo: `Complete o bloco JSON-LD de ${rule.label} com os campos que faltam (lista por página abaixo). Depois teste em search.google.com/test/rich-results.`,
    items: perPage(issue, h, `Campos que faltam no ${rule.label}`, (p) => {
      const nodes = (p.schema ?? []).filter((n) => rule.types.test(n.type));
      const miss = [...new Set(nodes.flatMap((n) => missingProps(n, rule.required)))];
      if (!miss.length) return null;
      const sample: Record<string, string> = {
        headline: `"headline": "${pageTopic(p, h.brand)}"`,
        image: `"image": ["${p.social?.["og:image"] ?? `${h.crawl.origin}/imagem.jpg`}"]`,
        datePublished: `"datePublished": "${p.publishedTime ?? "2025-01-31"}"`,
        author: `"author": { "@type": "Person", "name": "Nome do autor" }`,
        name: `"name": "${pageTopic(p, h.brand)}"`,
        address: `"address": { "@type": "PostalAddress", "streetAddress": "Rua ...", "addressLocality": "Cidade", "addressRegion": "UF", "postalCode": "00000-000", "addressCountry": "BR" }`,
        priceCurrency: `"priceCurrency": "BRL"`,
        startDate: `"startDate": "2025-01-31T19:00-03:00"`,
        location: `"location": { "@type": "Place", "name": "Local", "address": "Endereço" }`,
        uploadDate: `"uploadDate": "2025-01-31"`,
        thumbnailUrl: `"thumbnailUrl": "https://.../miniatura.jpg"`,
        itemListElement: `"itemListElement": [{ "@type": "ListItem", "position": 1, "name": "Início", "item": "${h.crawl.origin}/" }]`,
        mainEntity: `"mainEntity": [{ "@type": "Question", "name": "Pergunta?", "acceptedAnswer": { "@type": "Answer", "text": "Resposta." } }]`,
      };
      return miss
        .map((m) => {
          const first = m.split("|")[0];
          return sample[first] ?? `"${first}": "..."`;
        })
        .join(",\n");
    }, "text"),
  };
};

export const EXTRA_GENERATORS: Record<string, ExtraGenerator> = {
  // ----- rastreamento -----
  "redirect-loop": (issue, h) => ({
    howTo: "Estes endereços ficam redirecionando em círculo. Apague as regras de redirecionamento deles e crie uma só, apontando para a página certa. Abaixo deixamos a página inicial como destino: troque pelo endereço certo se houver um.",
    items: issue.affectedUrls.map((u) => ({ url: u, label: "Regra única de redirecionamento", kind: "server" as const, code: h.redirectRule(u, `${h.crawl.origin}/`) })),
  }),
  "meta-refresh-redirect": (issue, h) => ({
    howTo: "Apague a linha <meta http-equiv=\"refresh\"> do <head> e cole o redirecionamento 301 no .htaccess (ou peça para quem cuida do servidor).",
    items: perPage(issue, h, "Redirecionamento 301 no lugar do meta refresh", (p) => {
      const target = p.metaRefresh?.match(/url\s*=\s*['"]?([^'";]+)/i)?.[1];
      return target ? h.redirectRule(p.url, new URL(target, p.url).toString()) : null;
    }, "server"),
  }),
  "redirect-to-error": (issue, h) => ({
    howTo: "O redirecionamento leva a uma página que não existe. Troque o destino por uma página que funciona (abaixo, a página inicial; troque pela mais parecida se houver).",
    items: issue.affectedUrls.map((u) => ({ url: u, label: "Redirecionamento corrigido", kind: "server" as const, code: h.redirectRule(u, `${h.crawl.origin}/`) })),
  }),
  "soft-404": (issue) => ({
    howTo: "O site responde \"página encontrada\" (200) mesmo para endereços que não existem. Configure a página de erro para responder 404.",
    items: [
      { label: "Apache (.htaccess)", kind: "server", code: "ErrorDocument 404 /404.html" },
      { label: "Nginx", kind: "server", code: "error_page 404 /404.html;\nlocation = /404.html { internal; }" },
      { label: "WordPress", kind: "text", code: "O WordPress já responde 404 por padrão: um plugin de redirecionamento (\"redirecionar 404 para a home\") costuma ser a causa. Desative essa opção." },
      { label: "Next.js / React", kind: "text", code: "Next.js: chame notFound() quando o conteúdo não existir. SPA (React/Vue): o servidor deve responder 404 para rotas desconhecidas em vez de sempre devolver index.html." },
      { label: "Endereço testado", kind: "text", code: issue.affectedUrls[0] ?? "" },
    ],
  }),
  "www-duplicate": (_issue, h) => {
    const main = new URL(h.crawl.origin).hostname;
    const www = main.startsWith("www.");
    return {
      howTo: `Seu endereço principal é ${main}. Redirecione a outra versão para ele com 301.`,
      items: [
        { label: "Apache (.htaccess)", kind: "server", code: www ? `RewriteEngine On\nRewriteCond %{HTTP_HOST} !^www\\. [NC]\nRewriteRule ^(.*)$ https://www.%{HTTP_HOST}/$1 [L,R=301]` : `RewriteEngine On\nRewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]\nRewriteRule ^(.*)$ https://%1/$1 [L,R=301]` },
        { label: "Nginx", kind: "server", code: `server {\n  server_name ${www ? main.slice(4) : `www.${main}`};\n  return 301 https://${main}$request_uri;\n}` },
        { label: "Vercel", kind: "text", code: `Settings > Domains > no domínio ${www ? main.slice(4) : `www.${main}`}, escolha "Redirect to ${main}" (308).` },
      ],
    };
  },
  "trailing-slash-duplicate": (issue, h) => ({
    howTo: "Escolha um formato (com ou sem barra no final) e redirecione o outro. Abaixo, a canonical para cada página apontar para a versão sem barra.",
    items: perPage(issue, h, "Canonical para a versão escolhida", (p) => `<link rel="canonical" href="${escapeHtml(p.url.replace(/\/$/, ""))}">`),
  }),

  // ----- robots.txt -----
  "robots-blocks-googlebot": (_i, h) => ({ howTo: "Troque o robots.txt por este, que libera o Google e mantém o sitemap.", items: [{ label: "robots.txt", kind: "file", code: h.robotsFile() }] }),
  "robots-blocks-bing": (_i, h) => ({ howTo: "Troque o robots.txt por este, que libera o Bing (e o Copilot).", items: [{ label: "robots.txt", kind: "file", code: h.robotsFile() }] }),
  "robots-blocks-resources": (_i, h) => ({
    howTo: "Remova do robots.txt as linhas Disallow que bloqueiam pastas de CSS e JavaScript (ex: /wp-includes/, /assets/, /static/). Se não tiver certeza, use este robots.txt simples.",
    items: [
      { label: "Linhas bloqueando arquivos (apague)", kind: "text", code: list(h.crawl.robots.rules.filter((r) => !r.allow).map((r) => `Disallow: ${r.path}`)) || "(nenhuma regra encontrada)" },
      { label: "robots.txt simples", kind: "file", code: h.robotsFile() },
    ],
  }),
  "robots-too-large": (_i, h) => ({ howTo: "Troque as centenas de regras por regras de pasta. Comece por este modelo e acrescente só o que precisa bloquear.", items: [{ label: "robots.txt enxuto", kind: "file", code: h.robotsFile() }] }),
  "robots-invalid-lines": (issue, h) => ({
    howTo: "Apague ou corrija as linhas que os buscadores não entendem. Os campos válidos são User-agent, Allow, Disallow e Sitemap.",
    items: [
      { label: "Linhas com problema", kind: "text", code: issue.description.replace(/^.*robots\.txt: /, "") },
      { label: "Modelo correto", kind: "file", code: h.robotsFile() },
    ],
  }),

  // ----- sitemap -----
  ...Object.fromEntries(
    ["sitemap-invalid", "sitemap-other-host", "sitemap-http-urls", "sitemap-missing-pages", "sitemap-repeated-urls", "sitemap-bad-lastmod", "sitemap-non-canonical", "sitemap-blocked-by-robots", "sitemap-too-large"].map((id) => [
      id,
      ((_i, h) => ({
        howTo: "Troque o seu sitemap.xml por este, gerado com as páginas indexáveis que encontramos (https, sem cópias, com data válida). No WordPress, Yoast ou Rank Math geram e atualizam sozinhos. Depois envie em Google Search Console > Sitemaps.",
        items: [{ label: "sitemap.xml corrigido", kind: "file", code: h.sitemapFile() }],
      })) as ExtraGenerator,
    ]),
  ),

  // ----- arquitetura e links -----
  "orphan-pages": (issue, h) => {
    const hubs = h.htmlPages.filter((p) => p.depth <= 1).slice(0, 3);
    const block = `<ul class="relacionados">\n${h
      .pagesOf(issue)
      .slice(0, 10)
      .map((p) => `  <li><a href="${escapeHtml(pathOf(p.url))}">${escapeHtml(pageTopic(p, h.brand))}</a></li>`)
      .join("\n")}\n</ul>`;
    return {
      howTo: `Nenhuma página linka para estas. Cole este bloco de links numa página forte do site (sugestão: ${hubs.map((p) => pathOf(p.url)).join(", ") || "a página inicial"}) ou no menu/rodapé.`,
      items: [{ url: hubs[0]?.url, label: "Bloco de links para as páginas órfãs", kind: "html", code: block }],
    };
  },
  "deep-pages": (issue, h) => ({
    howTo: "Estas páginas estão longe da home. Linke-as a partir da home ou de uma categoria do menu (bloco pronto abaixo).",
    items: [{ url: `${h.crawl.origin}/`, label: "Links para colocar na home ou no menu", kind: "html", code: h.pagesOf(issue).slice(0, 12).map((p) => `<a href="${escapeHtml(pathOf(p.url))}">${escapeHtml(pageTopic(p, h.brand))}</a>`).join("\n") }],
  }),
  "single-inlink": (issue, h) => ({
    howTo: "Linke estas páginas a partir de outros conteúdos relacionados (2 ou 3 links cada). Use o texto do link abaixo.",
    items: perPage(issue, h, "Link para usar em páginas relacionadas", (p) => `<a href="${escapeHtml(pathOf(p.url))}">${escapeHtml(pageTopic(p, h.brand))}</a>`),
  }),
  "generic-anchor-text": (issue, h) => ({
    howTo: "Troque os textos genéricos por um que diga o destino. Exemplos com os links reais da página:",
    items: h.pagesOf(issue).flatMap((p) =>
      (p.genericAnchors ?? []).slice(0, 6).map((g) => {
        const [text, url] = g.split(" → ");
        const target = h.byUrl.get(url);
        const label = target ? pageTopic(target, h.brand) : "(descreva o destino)";
        return { url: p.url, label: `Link "${text}"`, kind: "html" as const, code: `<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>` };
      }),
    ),
  }),
  "too-many-links": (issue, h) => ({
    howTo: "Enxugue os menus e o rodapé: mantenha as 30 a 60 páginas mais importantes e agrupe o resto em páginas de categoria.",
    items: perPage(issue, h, "Links na página hoje", (p) => `${p.outlinks ?? p.links.length} links`, "text"),
  }),
  "https-links-to-http": (issue, h) => ({
    howTo: "Troque http:// por https:// nestes links. No WordPress, o plugin Better Search Replace troca todos de uma vez no banco.",
    items: h.pagesOf(issue).flatMap((p) => (p.httpInternalLinks ?? []).slice(0, 8).map((u) => ({ url: p.url, label: "Troque este link", kind: "text" as const, code: `${u}\n→ ${u.replace(/^http:/, "https:")}` }))),
  }),
  "links-to-dev-site": (issue, h) => ({
    howTo: "Estes links apontam para o ambiente de teste. Troque pelo endereço do site no ar.",
    items: h.pagesOf(issue).flatMap((p) =>
      p.links
        .filter((l) => /localhost|127\.0\.0\.1|\.local\b|staging|homolog|\bdev\./i.test(new URL(l.url).hostname))
        .slice(0, 8)
        .map((l) => ({ url: p.url, label: "Link de teste", kind: "text" as const, code: `${l.url}\n→ ${h.crawl.origin}${pathOf(l.url)}` })),
    ),
  }),
  "external-links-all-nofollow": (issue, h) => ({
    howTo: "Tire o nofollow dos links para fontes que você recomenda. Mantenha rel=\"sponsored\" em links pagos e rel=\"ugc\" em comentários.",
    items: perPage(issue, h, "Exemplo de link editorial", (p) => {
      const l = p.links.find((x) => !x.internal);
      return l ? `<a href="${escapeHtml(l.url)}">${escapeHtml(l.text || l.url)}</a>` : null;
    }),
  }),
  "page-no-outgoing-links-to-sources": (issue, h) => ({
    howTo: "Cite pelo menos 2 fontes confiáveis nos textos longos (órgãos oficiais, estudos, fabricantes), com link.",
    items: perPage(issue, h, "Modelo de citação", () => `<p>Fonte: <a href="https://..." rel="noopener">Nome da fonte (ano)</a></p>`),
  }),

  // ----- endereços -----
  ...Object.fromEntries(
    ["url-too-long", "url-uppercase", "url-underscores", "url-special-chars", "url-double-slash"].map((id) => [
      id,
      ((issue, h) => ({
        howTo: "Só mude endereços que ainda não têm muitos acessos. Para cada um: crie o endereço novo (abaixo) e redirecione o antigo com 301 para não perder visitas.",
        items: issue.affectedUrls.map((u) => {
          const url = new URL(u);
          const clean = decodeURIComponent(url.pathname)
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .toLowerCase()
            .replace(/[_\s]+/g, "-")
            .replace(/[^a-z0-9/.-]+/g, "")
            .replace(/\/{2,}/g, "/")
            .split("/")
            .map((seg) => seg.split("-").filter(Boolean).slice(0, 6).join("-"))
            .join("/");
          return { url: u, label: "Endereço novo + redirecionamento", kind: "server" as const, code: h.redirectRule(u, `${h.crawl.origin}${clean}`) };
        }),
      })) as ExtraGenerator,
    ]),
  ),
  "url-many-params": (issue, h) => ({
    howTo: "Coloque canonical apontando para a versão sem parâmetros nas páginas com filtros e ordenação.",
    items: perPage(issue, h, "Canonical sem parâmetros", (p) => `<link rel="canonical" href="${escapeHtml(p.url.split("?")[0])}">`),
  }),
  "url-session-id": (issue, h) => ({
    howTo: "Tire o identificador de sessão da URL (guarde em cookie). Enquanto isso, use canonical sem o parâmetro.",
    items: [
      ...perPage(issue, h, "Canonical sem a sessão", (p) => `<link rel="canonical" href="${escapeHtml(p.url.split("?")[0])}">`),
      { label: "PHP (php.ini ou .htaccess)", kind: "server", code: "php_flag session.use_trans_sid off\nphp_flag session.use_only_cookies on" },
    ],
  }),
  "frames-used": () => ({ howTo: "Refaça a página sem <frameset>: coloque o conteúdo direto no HTML.", items: siteText("Passo a passo", "1. Abra o arquivo de cada frame e copie o conteúdo.\n2. Monte uma página única com cabeçalho, menu e conteúdo.\n3. Redirecione os endereços dos frames para a página nova com 301.") }),

  // ----- canonical, diretivas, hreflang -----
  ...Object.fromEntries(
    ["canonical-relative", "canonical-http", "canonical-to-noindex", "canonical-chain", "canonical-in-body"].map((id) => [
      id,
      ((issue, h) => ({
        howTo: `${h.pasteInHead} Deixe uma única canonical, no <head>, com o endereço completo e https.`,
        items: perPage(issue, h, "Canonical correta", (p) => `<link rel="canonical" href="${escapeHtml(p.url)}">`),
      })) as ExtraGenerator,
    ]),
  ),
  "nofollow-page": (issue, h) => ({
    howTo: "Troque a meta robots por esta, que deixa o Google seguir os links da página.",
    items: perPage(issue, h, "Meta robots", () => `<meta name="robots" content="index, follow">`),
  }),
  "robots-directives-conflict": (issue, h) => ({
    howTo: "Apague as instruções repetidas e deixe uma só (meta robots OU cabeçalho X-Robots-Tag).",
    items: perPage(issue, h, "Instrução única", (p) => (/noindex/i.test(`${p.metaRobots} ${p.xRobotsTag}`) ? `<meta name="robots" content="noindex, follow">` : `<meta name="robots" content="index, follow">`)),
  }),
  "noindex-linked-internally": (issue, h) => ({
    howTo: "Se estas páginas devem ficar fora do Google, tire os links delas do menu e do rodapé. Se devem aparecer, troque a meta robots por esta:",
    items: perPage(issue, h, "Meta robots para indexar", () => `<meta name="robots" content="index, follow">`),
  }),
  ...Object.fromEntries(
    ["hreflang-invalid-code", "hreflang-no-self", "hreflang-no-return", "hreflang-no-x-default", "hreflang-broken-target", "hreflang-relative", "hreflang-duplicate-lang", "hreflang-lang-mismatch"].map((id) => [
      id,
      ((issue, h) => ({
        howTo: `${h.pasteInHead} Cada versão de idioma deve ter o MESMO bloco: todas as versões (inclusive ela mesma), com endereço completo, código válido (pt-BR, en-US, es) e um x-default.`,
        items: perPage(issue, h, "Bloco hreflang completo", (p) => {
          const entries = new Map<string, string>();
          for (const x of p.hreflang) {
            let lang = x.lang.replace(/^br$/i, "pt-BR").replace(/-uk$/i, "-GB");
            if (!/^x-default$/i.test(lang)) lang = lang.replace(/^([a-z]{2})(-[a-z]{2})?$/i, (_m, a: string, b?: string) => `${a.toLowerCase()}${b ? b.toUpperCase() : ""}`);
            try {
              entries.set(lang, new URL(x.href, p.url).toString());
            } catch {
              /* href inválido: fica de fora */
            }
          }
          const selfLang = p.lang ? p.lang.replace(/^([a-z]{2})(-[a-z]{2})?$/i, (_m, a: string, b?: string) => `${a.toLowerCase()}${b ? b.toUpperCase() : ""}`) : "pt-BR";
          if (![...entries.values()].includes(p.url)) entries.set(selfLang, p.url);
          if (!entries.has("x-default")) entries.set("x-default", entries.get(selfLang) ?? p.url);
          return [...entries].map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${escapeHtml(u)}">`).join("\n");
        }),
      })) as ExtraGenerator,
    ]),
  ),
  "html-lang-invalid": () => ({ howTo: "Troque a tag <html> do tema por esta.", items: [{ label: "Tag <html> com idioma válido", kind: "html", code: `<html lang="pt-BR">` }] }),

  // ----- conteúdo -----
  "title-same-as-h1": (issue, h) => ({
    howTo: `${h.pasteInHead} Mantenha o H1 e use este título, que varia as palavras e leva a marca.`,
    items: perPage(issue, h, "Título novo", (p) => `<title>${escapeHtml(truncate(`${pageTopic(p, h.brand)}: ${p.headings.find((x) => x.level === 2)?.text ?? "guia completo"} | ${h.brand}`, 60))}</title>`),
  }),
  "description-same-as-title": (issue, h) => ({
    howTo: `${h.pasteInHead} Use esta descrição, que complementa o título.`,
    items: perPage(issue, h, "Descrição nova", (p) => `<meta name="description" content="${escapeHtml(suggestDescription(p, h.brand))}">`),
  }),
  "title-keyword-stuffing": (issue, h) => ({ howTo: `${h.pasteInHead}`, items: perPage(issue, h, "Título sem repetição", (p) => `<title>${escapeHtml(suggestTitle(p, h.brand))}</title>`) }),
  "h1-too-long": (issue, h) => ({
    howTo: "Encurte o H1 para a ideia principal; o restante pode virar o primeiro parágrafo.",
    items: perPage(issue, h, "H1 mais curto", (p) => `<h1>${escapeHtml(truncate(pageTopic(p, h.brand), 70))}</h1>`),
  }),
  "h1-duplicate": (issue, h) => ({
    howTo: "Dê a cada página um H1 próprio. Sugestão a partir do endereço e do título de cada uma:",
    items: perPage(issue, h, "H1 único", (p) => `<h1>${escapeHtml(truncate(p.title?.split(/\s+[|–—-]\s+/)[0] || pageTopic(p, h.brand), 70))}</h1>`),
  }),
  "empty-headings": (issue, h) => ({
    howTo: "Apague as tags de título vazias (ex: <h2></h2>) e use margin/padding no CSS para o espaço.",
    items: perPage(issue, h, "Estrutura de títulos hoje", (p) => list(p.headings.map((x) => `<h${x.level}>${x.text || "(vazio)"}</h${x.level}>`), 12), "text"),
  }),
  "h2-missing": (issue, h) => ({
    howTo: "Divida o texto em 3 a 5 seções e dê um H2 para cada (de preferência em forma de pergunta que o cliente faria).",
    items: perPage(issue, h, "Modelo de seções", (p) => {
      const t = pageTopic(p, h.brand);
      return `<h2>O que é ${escapeHtml(t)}?</h2>\n<h2>Como funciona</h2>\n<h2>Quanto custa</h2>\n<h2>Perguntas frequentes</h2>`;
    }),
  }),
  "duplicate-content": (issue, h) => ({
    howTo: "Escolha a página principal de cada grupo. Nas cópias, ou reescreva o texto, ou cole a canonical abaixo apontando para a principal.",
    items: perPage(issue, h, "Canonical para a página principal do grupo", (p) => {
      const main = h.pagesOf(issue).find((x) => x.textHash === p.textHash);
      return main && main.url !== p.url ? `<link rel="canonical" href="${escapeHtml(main.url)}">` : null;
    }),
  }),
  "near-duplicate-content": (issue, h) => ({
    howTo: "As páginas mudam pouco entre si. Acrescente em cada uma pelo menos 150 palavras próprias: detalhes do produto ou da cidade, fotos reais, depoimentos e perguntas frequentes.",
    items: perPage(issue, h, "Roteiro de conteúdo próprio", (p) => `<h2>Sobre ${escapeHtml(pageTopic(p, h.brand))}</h2>\n<p>(o que só esta página tem: medidas, região atendida, prazo, preço)</p>\n<h2>Perguntas frequentes</h2>\n<p>(2 perguntas específicas desta página)</p>`),
  }),
  "low-text-ratio": (issue, h) => ({
    howTo: "Reduza código e aumente o texto útil: tire scripts e estilos embutidos, remova blocos ocultos e escreva pelo menos 300 palavras.",
    items: perPage(issue, h, "Peso hoje", (p) => `${Math.round(p.fetch.bytes / 1024)} KB de HTML, ${p.wordCount} palavras de texto (${Math.round((p.textRatio ?? 0) * 100)}%)`, "text"),
  }),
  "lorem-ipsum": (issue, h) => ({ howTo: "Procure \"lorem ipsum\" no editor do site e troque pelo texto real.", items: perPage(issue, h, "Página com texto de exemplo", (p) => `Procure por "lorem ipsum" em ${p.url}`, "text") }),
  "doctype-missing": () => ({ howTo: "Coloque esta linha como a PRIMEIRA linha do HTML (no tema, geralmente no header.php).", items: [{ label: "Primeira linha do HTML", kind: "html", code: "<!DOCTYPE html>" }] }),
  "charset-missing": () => ({ howTo: "Cole como primeira linha dentro do <head>.", items: [{ label: "Codificação", kind: "html", code: `<meta charset="utf-8">` }] }),
  "deprecated-html": (issue, h) => ({
    howTo: "Troque as tags antigas por HTML e CSS atuais:",
    items: [
      ...perPage(issue, h, "Tags obsoletas na página", (p) => (p.deprecatedTags ?? []).map((t) => `<${t}>`).join(", "), "text").slice(0, 5),
      { label: "Equivalentes modernos", kind: "html", code: `<!-- <center> -->\n<div style="text-align:center">...</div>\n<!-- <font color="red"> -->\n<span style="color:red">...</span>\n<!-- <marquee>: remova (atrapalha a leitura) -->` },
    ],
  }),
  "article-no-author": (issue, h) => ({
    howTo: `Mostre o autor no topo de cada artigo, com link para uma página sobre ele, e cole a meta no <head>.`,
    items: perPage(issue, h, "Autor do artigo", () => `<meta name="author" content="Nome do autor">\n<p class="autor">Por <a href="/sobre">Nome do autor</a>, (cargo/experiência)</p>`),
  }),
  "article-no-date": (issue, h) => ({
    howTo: "Mostre a data no topo do artigo e declare no <head>.",
    items: perPage(issue, h, "Data do artigo", () => `<meta property="article:published_time" content="2025-01-31">\n<time datetime="2025-01-31">31 de janeiro de 2025</time>`),
  }),
  "no-about-page": (_i, h) => ({
    howTo: "Crie a página /sobre com este roteiro e linke no menu e no rodapé.",
    items: [{ label: "Roteiro da página Sobre", kind: "html", code: `<h1>Sobre a ${escapeHtml(h.brand)}</h1>\n<p>(quem somos, desde quando, onde atendemos)</p>\n<h2>Nossa equipe</h2>\n<p>(nomes, fotos e experiência)</p>\n<h2>Dados da empresa</h2>\n<p>(razão social, CNPJ, endereço, telefone)</p>` }],
  }),
  "no-contact-page": (_i, h) => ({
    howTo: "Crie a página /contato e linke no menu e no rodapé.",
    items: [{ label: "Bloco de contato", kind: "html", code: `<h1>Fale com a ${escapeHtml(h.brand)}</h1>\n<p>WhatsApp: <a href="https://wa.me/55DDDNUMERO">(DDD) 9 0000-0000</a></p>\n<p>E-mail: <a href="mailto:contato@seusite.com.br">contato@seusite.com.br</a></p>\n<p>Endereço: Rua ..., Cidade - UF</p>` }],
  }),
  "no-privacy-policy": (_i, h) => ({
    howTo: "Publique a política em /privacidade (pode gerar uma base em geradores gratuitos de política LGPD e revisar) e linke no rodapé de todas as páginas.",
    items: [{ label: "Link para o rodapé", kind: "html", code: `<a href="/privacidade">Política de Privacidade</a>` }, { label: "Itens que a política deve ter", kind: "text", code: `Quem é o controlador (${h.brand}, CNPJ, contato), quais dados coleta, para quê, com quem compartilha, por quanto tempo guarda, cookies e como o titular pede acesso ou exclusão (LGPD art. 18).` }],
  }),

  // ----- desempenho -----
  "render-blocking-scripts": (issue, h) => ({
    howTo: "Adicione defer a estes scripts do <head> (eles continuam funcionando, mas não seguram a página). Teste o site depois: se algo parar, tire o defer só desse.",
    items: h.pagesOf(issue).flatMap((p) =>
      (p.scripts ?? []).filter((s) => s.inHead && !s.async && !s.defer && !s.module).slice(0, 6).map((s) => ({ url: p.url, label: "Script com defer", kind: "html" as const, code: `<script src="${escapeHtml(s.src)}" defer></script>` })),
    ),
  }),
  "too-many-scripts": (issue, h) => ({
    howTo: "Revise a lista e remova o que não usa (pixels antigos, chats, plugins desativados). Num WordPress, plugins como Asset CleanUp desligam scripts por página.",
    items: perPage(issue, h, "Scripts carregados", (p) => list((p.scripts ?? []).map((s) => s.src), 30), "text"),
  }),
  "too-many-stylesheets": (issue, h) => ({
    howTo: "Junte os CSS num arquivo só (plugin de cache com \"combinar CSS\") e remova os de plugins que não usa.",
    items: perPage(issue, h, "CSS carregados", (p) => list((p.stylesheets ?? []).map((s) => s.href), 20), "text"),
  }),
  "large-inline-code": (issue, h) => ({
    howTo: "Mova os blocos <script> e <style> grandes para arquivos externos (.js e .css), que ficam em cache.",
    items: perPage(issue, h, "Código embutido hoje", (p) => `${Math.round((p.inlineScriptBytes ?? 0) / 1024)} KB de JavaScript e ${Math.round((p.inlineStyleBytes ?? 0) / 1024)} KB de CSS dentro do HTML`, "text"),
  }),
  "large-dom": (issue, h) => ({
    howTo: "Simplifique a estrutura: page builders (Elementor, Divi) criam muitas camadas. Use seções mais simples, remova blocos ocultos no celular e pagine listas longas.",
    items: perPage(issue, h, "Elementos na página", (p) => `${p.domElements} elementos HTML (ideal: até 1.500)`, "text"),
  }),
  "slow-page-download": (issue, h) => ({
    howTo: "Ative cache de página (plugin de cache ou CDN como Cloudflare) e compressão.",
    items: [...perPage(issue, h, "Tempo medido", (p) => `${(p.fetch.totalMs / 1000).toFixed(1)} s para baixar o HTML`, "text").slice(0, 5), ...COMPRESS_ASSETS.slice(0, 2)],
  }),
  "too-many-requests": (issue, h) => ({
    howTo: "Reduza o número de arquivos: lazy loading nas imagens, junte CSS/JS e remova widgets que não usa.",
    items: perPage(issue, h, "Arquivos na página", (p) => `${p.images.length} imagens, ${(p.scripts ?? []).length} scripts, ${(p.stylesheets ?? []).length} CSS`, "text"),
  }),
  "large-js-file": (issue) => ({ howTo: "Remova bibliotecas não usadas, divida o código por página e ative compressão.", items: [{ label: "Arquivos pesados", kind: "text", code: list(issueExamples(issue)) }, ...COMPRESS_ASSETS.slice(0, 2)] }),
  "large-css-file": (issue) => ({ howTo: "Remova CSS não usado (tema e plugins) e ative compressão.", items: [{ label: "Arquivos pesados", kind: "text", code: list(issueExamples(issue)) }, ...COMPRESS_ASSETS.slice(0, 2)] }),
  "uncompressed-assets": () => ({ howTo: "Ative a compressão para JS e CSS. Use só a opção do seu servidor.", items: COMPRESS_ASSETS }),
  "no-browser-cache": () => ({ howTo: "Ative cache longo para arquivos estáticos. Use só a opção do seu servidor.", items: CACHE_ASSETS }),
  "broken-js-css": (issue) => ({ howTo: "Estes arquivos não existem mais. Corrija o endereço no tema/plugin ou remova a referência.", items: [{ label: "Arquivos com erro", kind: "text", code: list(issueExamples(issue)) }] }),

  // ----- imagens -----
  "img-broken": (issue) => ({ howTo: "Suba a imagem de novo (no mesmo endereço) ou troque o src pela imagem certa. Se a imagem não é mais necessária, remova a tag.", items: [{ label: "Imagens quebradas", kind: "text", code: list(issueExamples(issue)) }] }),
  "img-too-heavy": (issue) => ({
    howTo: "Comprima e redimensione estas imagens. Grátis: squoosh.app (escolha WebP, qualidade 75). WordPress: Smush, ShortPixel ou Imagify fazem em todas de uma vez.",
    items: [{ label: "Imagens pesadas", kind: "text", code: list(issueExamples(issue)) }],
  }),
  "img-legacy-format": (issue, h) => ({
    howTo: "Converta para WebP (squoosh.app, ou plugin WebP Express/Imagify no WordPress) e use <picture> para manter um reserva:",
    items: (() => {
      const src = issueExamples(issue).map((e) => e.replace(/ \(.*\)$/, ""))[0] ?? h.pagesOf(issue)[0]?.images.find((i) => /\.(jpe?g|png)/i.test(i.src))?.src;
      return src ? [{ label: "Imagem em WebP com reserva", kind: "html" as const, code: `<picture>\n  <source srcset="${escapeHtml(src.replace(/\.(jpe?g|png|gif)(\?.*)?$/i, ".webp"))}" type="image/webp">\n  <img src="${escapeHtml(src)}" alt="..." width="..." height="...">\n</picture>` }] : siteText("Como converter", "squoosh.app > arraste a imagem > WebP > qualidade 75 > baixar.");
    })(),
  }),
  "img-no-dimensions": (issue, h) => ({
    howTo: "Coloque width e height (o tamanho original da imagem) em cada <img>. O CSS max-width:100%; height:auto mantém responsivo.",
    items: h.pagesOf(issue).flatMap((p) => p.images.filter((i) => i.hasDimensions === false && !i.src.startsWith("data:")).slice(0, 4).map((i) => ({ url: p.url, label: "Imagem com tamanho", kind: "html" as const, code: `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(i.alt ?? "")}" width="LARGURA" height="ALTURA">` }))),
  }),
  "img-first-lazy": (issue, h) => ({
    howTo: "Na primeira imagem da página, tire loading=\"lazy\" e coloque fetchpriority=\"high\":",
    items: perPage(issue, h, "Primeira imagem", (p) => {
      const i = p.images.find((x) => x.src && !x.src.startsWith("data:"));
      return i ? `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(i.alt ?? "")}" fetchpriority="high">` : null;
    }),
  }),
  "img-not-responsive": (issue, h) => ({
    howTo: "Gere 2 ou 3 tamanhos de cada imagem e use srcset. No WordPress, imagens inseridas pelo editor já fazem isso; o problema costuma vir de imagens coladas no tema ou page builder.",
    items: perPage(issue, h, "Imagem com srcset", (p) => {
      const i = p.images.find((x) => /\.(jpe?g|png|gif)/i.test(x.src));
      if (!i) return null;
      const base = i.src.replace(/\.(jpe?g|png|gif)(\?.*)?$/i, "");
      return `<img src="${escapeHtml(i.src)}"\n  srcset="${escapeHtml(base)}-480.webp 480w, ${escapeHtml(base)}-960.webp 960w, ${escapeHtml(base)}-1600.webp 1600w"\n  sizes="(max-width: 600px) 100vw, 50vw" alt="${escapeHtml(i.alt ?? "")}">`;
    }),
  }),
  "img-alt-too-long": (issue, h) => ({
    howTo: "Encurte o alt para uma frase que descreva a imagem.",
    items: h.pagesOf(issue).flatMap((p) => p.images.filter((i) => (i.alt?.length ?? 0) > 125).slice(0, 5).map((i) => ({ url: p.url, label: "Alt mais curto", kind: "html" as const, code: `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(truncate(i.alt!, 110))}">` }))),
  }),
  "img-alt-filename": (issue, h) => ({
    howTo: "Troque o nome do arquivo por uma descrição do que aparece. Sugestão (confira com a imagem):",
    items: h.pagesOf(issue).flatMap((p) =>
      p.images.filter((i) => !!i.alt && /(\.(jpe?g|png|webp|gif|svg)$)|^(img|dsc|image|foto|photo)[-_ ]?\d+/i.test(i.alt.trim())).slice(0, 5).map((i) => ({ url: p.url, label: "Alt descritivo", kind: "html" as const, code: `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(altFromSrc(i.src, pageTopic(p, h.brand)))}">` })),
    ),
  }),
  "img-empty-src": (issue, h) => ({ howTo: "Preencha o src ou apague a tag <img> vazia.", items: perPage(issue, h, "Imagens sem src", (p) => `${p.images.filter((i) => !i.src.trim()).length} tag(s) <img> com src vazio`, "text") }),

  // ----- redes sociais -----
  ...Object.fromEntries(
    ["og-title-missing", "og-description-missing", "og-image-missing", "og-image-relative", "og-url-mismatch", "og-type-missing", "twitter-card-missing"].map((id) => [
      id,
      ((issue, h) => ({
        howTo: `${h.pasteInHead} No WordPress, o Yoast/Rank Math preenche isso na aba "Social" de cada página. A imagem ideal tem 1200x630 px. Teste a prévia em developers.facebook.com/tools/debug.`,
        items: perPage(issue, h, "Tags de compartilhamento (Open Graph + Twitter)", (p) => ogBlock(p, h)),
      })) as ExtraGenerator,
    ]),
  ),
  "favicon-missing": (_i, h) => ({
    howTo: "Crie o ícone (realfavicongenerator.net gera todos os tamanhos a partir do logo), salve na raiz do site e cole no <head> de todas as páginas.",
    items: [{ url: `${h.crawl.origin}/`, label: "Favicon", kind: "html", code: `<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">` }],
  }),

  // ----- acessibilidade -----
  "a11y-link-no-text": (issue, h) => ({
    howTo: "Dê um nome a cada link de ícone com aria-label:",
    items: h.pagesOf(issue).flatMap((p) =>
      (p.emptyLinks ?? []).slice(0, 6).map((u) => {
        const t = h.byUrl.get(u);
        const name = t ? pageTopic(t, h.brand) : /instagram|facebook|linkedin|youtube|whatsapp|wa\.me|tiktok/i.exec(u)?.[0] ?? "Descreva o destino";
        return { url: p.url, label: "Link com nome", kind: "html" as const, code: `<a href="${escapeHtml(u)}" aria-label="${escapeHtml(name.replace(/^wa\.me$/i, "WhatsApp"))}">` };
      }),
    ),
  }),
  "a11y-button-no-text": (issue, h) => ({ howTo: "Adicione aria-label nos botões só de ícone. Exemplos comuns:", items: perPage(issue, h, "Botões com nome", (p) => `${p.buttonsWithoutText} botão(ões) sem nome. Exemplos:\n<button aria-label="Abrir menu">…</button>\n<button aria-label="Buscar">…</button>\n<button aria-label="Fechar">…</button>`, "html") }),
  "a11y-input-no-label": (issue, h) => ({ howTo: "Ligue cada campo a um rótulo visível:", items: perPage(issue, h, "Campo com rótulo", (p) => `<!-- ${p.inputsWithoutLabel} campo(s) sem rótulo nesta página -->\n<label for="email">E-mail</label>\n<input id="email" name="email" type="email" autocomplete="email">`) }),
  "a11y-iframe-no-title": (issue, h) => ({ howTo: "Adicione title em cada iframe dizendo o que ele mostra.", items: perPage(issue, h, "Iframe com título", () => `<iframe src="..." title="Vídeo: (assunto do vídeo)"></iframe>`) }),
  "a11y-positive-tabindex": (issue, h) => ({ howTo: "Troque tabindex=\"1\", \"2\"... por tabindex=\"0\" e ajuste a ordem no próprio HTML.", items: perPage(issue, h, "Elementos com tabindex positivo", (p) => `${p.positiveTabindex} elemento(s). Troque por tabindex="0".`, "text") }),
  "a11y-duplicate-ids": (issue, h) => ({ howTo: "Renomeie os ids repetidos para que cada um seja único.", items: perPage(issue, h, "IDs repetidos", (p) => (p.duplicateIds ?? []).map((id) => `id="${id}"`).join(", "), "text") }),
  "a11y-no-main": (issue, h) => ({ howTo: "No template, envolva o conteúdo principal (entre o cabeçalho e o rodapé) com <main>.", items: perPage(issue, h, "Estrutura", () => `<header>…</header>\n<main>\n  (conteúdo da página)\n</main>\n<footer>…</footer>`).slice(0, 1) }),

  // ----- segurança -----
  "http-not-redirected": () => ({ howTo: "Mande todo acesso http:// para https://. Use só a opção do seu servidor.", items: HTTPS_REDIRECT }),
  "cert-invalid": (issue) => ({ howTo: "No painel da hospedagem, procure \"SSL\" ou \"Let's Encrypt\" e reinstale o certificado para o domínio (com e sem www). Na Cloudflare, use SSL/TLS > Full (strict).", items: siteText("Erro informado pelo navegador", issue.description) }),
  "cert-expiring": () => ({ howTo: "Renove agora e ative a renovação automática.", items: siteText("Onde renovar", "Hospedagem comum: painel > SSL/TLS > Let's Encrypt > Renovar (marque renovação automática).\nServidor próprio: sudo certbot renew && sudo systemctl reload nginx\nVercel/Netlify/Cloudflare: a renovação é automática; confira se o domínio aponta para eles.") }),
  "old-tls": () => ({
    howTo: "Desligue TLS 1.0/1.1 e ligue TLS 1.2/1.3.",
    items: [
      { label: "Nginx", kind: "server", code: "ssl_protocols TLSv1.2 TLSv1.3;" },
      { label: "Apache", kind: "server", code: "SSLProtocol -all +TLSv1.2 +TLSv1.3" },
      { label: "Cloudflare", kind: "text", code: "SSL/TLS > Edge Certificates > Minimum TLS Version: TLS 1.2" },
    ],
  }),
  "hsts-weak": () => ({ howTo: "Aumente o HSTS para 1 ano.", items: headerItems([["Strict-Transport-Security", "max-age=31536000; includeSubDomains"]]) }),
  "no-x-content-type-options": () => ({ howTo: "Envie este cabeçalho. Use só a opção do seu servidor.", items: headerItems([["X-Content-Type-Options", "nosniff"]]) }),
  "no-clickjacking-protection": () => ({ howTo: "Envie este cabeçalho. Use só a opção do seu servidor.", items: headerItems([["X-Frame-Options", "SAMEORIGIN"]]) }),
  "no-csp": () => ({ howTo: "Comece em modo de teste (Report-Only): nada é bloqueado, e você vê no console o que seria. Depois troque para Content-Security-Policy.", items: headerItems([["Content-Security-Policy-Report-Only", "default-src 'self' https:; img-src 'self' https: data:; script-src 'self' 'unsafe-inline' https:; style-src 'self' 'unsafe-inline' https:; frame-ancestors 'self'"]]) }),
  "no-referrer-policy": () => ({ howTo: "Envie este cabeçalho. Use só a opção do seu servidor.", items: headerItems([["Referrer-Policy", "strict-origin-when-cross-origin"]]) }),
  "server-version-exposed": () => ({
    howTo: "Esconda a versão do software do servidor.",
    items: [
      { label: "PHP (php.ini)", kind: "server", code: "expose_php = Off" },
      { label: "Nginx (bloco http)", kind: "server", code: "server_tokens off;" },
      { label: "Apache (configuração principal)", kind: "server", code: "ServerTokens Prod\nServerSignature Off\nHeader unset X-Powered-By" },
    ],
  }),
  "insecure-cookies": () => ({ howTo: "Marque os cookies como seguros. No PHP/WordPress, use a configuração abaixo.", items: [{ label: "PHP (php.ini ou .htaccess)", kind: "server", code: "session.cookie_secure = 1\nsession.cookie_httponly = 1\nsession.cookie_samesite = \"Lax\"" }, { label: "Apache (.htaccess)", kind: "server", code: "Header edit Set-Cookie ^(.*)$ \"$1; Secure; HttpOnly; SameSite=Lax\"" }] }),
  "password-over-http": () => ({ howTo: "Ative HTTPS no site e redirecione tudo para https.", items: HTTPS_REDIRECT }),
  "form-insecure-action": (issue, h) => ({ howTo: "Troque o endereço de envio do formulário para https.", items: perPage(issue, h, "Formulário seguro", (p) => {
    const m = p.fetch.body.match(/<form[^>]*action=["'](http:\/\/[^"']+)/i)?.[1];
    return m ? `<form action="${escapeHtml(m.replace(/^http:/, "https:"))}" method="post">` : null;
  }) }),
  "unsafe-target-blank": (issue, h) => ({ howTo: "Adicione rel=\"noopener\" aos links que abrem em nova aba:", items: perPage(issue, h, "Link seguro", (p) => {
    const l = p.links.find((x) => !x.internal);
    return `<a href="${escapeHtml(l?.url ?? "https://...")}" target="_blank" rel="noopener">`;
  }).slice(0, 5) }),

  // ----- celular -----
  "plugins-used": (issue, h) => ({ howTo: "Troque <object>/<embed> por HTML5. Vídeo: use <video> ou o iframe do YouTube. PDF: use um link.", items: perPage(issue, h, "Exemplo em HTML5", () => `<video src="/video.mp4" controls width="640" height="360"></video>`).slice(0, 3) }),

  // ----- dados estruturados -----
  "schema-no-context": (issue, h) => ({ howTo: "Comece cada bloco JSON-LD com o @context:", items: perPage(issue, h, "Início do bloco JSON-LD", () => `<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "...",\n  ...\n}\n</script>`).slice(0, 3) }),
  ...Object.fromEntries(SCHEMA_RULES.map((r) => [`schema-${r.id}-incomplete`, schemaRuleFix])),
  "schema-invalid-date": (issue, h) => ({ howTo: "Troque as datas para o formato AAAA-MM-DD:", items: perPage(issue, h, "Datas no formato certo", (p) => {
    const bad = (p.schema ?? []).flatMap((n) => Object.entries(n.props).filter(([k, v]) => /date|Date|validThrough/.test(k) && typeof v === "string" && !/^\d{4}-\d{2}-\d{2}/.test(v)));
    return bad.length ? bad.slice(0, 5).map(([k, v]) => {
      const m = String(v).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      return `"${k}": "${m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "AAAA-MM-DD"}"   (hoje: "${v}")`;
    }).join("\n") : null;
  }, "text") }),
  "schema-rating-out-of-range": (issue, h) => ({ howTo: "Informe a escala da nota junto com o valor:", items: perPage(issue, h, "Nota com escala", () => `"aggregateRating": {\n  "@type": "AggregateRating",\n  "ratingValue": "4.8",\n  "bestRating": "5",\n  "worstRating": "1",\n  "ratingCount": "120"\n}`, "text").slice(0, 3) }),
  "schema-breadcrumbs-missing": (issue, h) => ({ howTo: `${h.pasteInHead} Montamos o caminho de cada página a partir do endereço; ajuste os nomes se quiser.`, items: perPage(issue, h, "BreadcrumbList", (p) => breadcrumbJsonLd(p, h)) }),
  "schema-article-missing": (issue, h) => ({ howTo: `${h.pasteInHead} Troque autor e datas pelos reais.`, items: perPage(issue, h, "Schema BlogPosting", (p) => articleJsonLd(p, h)) }),
  "schema-product-missing": (issue, h) => ({ howTo: `${h.pasteInHead} Confira o preço e a disponibilidade. Em lojas (Shopify, Nuvemshop, WooCommerce), o tema ou um app costuma gerar isso: atualize o tema ou ative o app de SEO.`, items: perPage(issue, h, "Schema Product", (p) => productJsonLd(p, h)) }),
  "schema-deprecated": (issue, h) => ({ howTo: "Nada a corrigir com urgência: o código pode ficar. Se quiser enxugar, remova os blocos HowTo. FAQ só aparece no Google para sites de governo e saúde.", items: perPage(issue, h, "Tipos encontrados", (p) => (p.schema ?? []).filter((n) => /^(HowTo|FAQPage)$/.test(n.type)).map((n) => n.type).join(", "), "text").slice(0, 3) }),
  "schema-org-no-sameas": (_i, h) => ({ howTo: "Substitua o bloco Organization da home por este (já com as redes sociais que achamos linkadas no site).", items: [{ url: `${h.crawl.origin}/`, label: "Organization com sameAs", kind: "html", code: h.organizationJsonLd() }] }),
  "schema-org-no-logo": (_i, h) => ({ howTo: "Substitua o bloco Organization da home por este, com o logo.", items: [{ url: `${h.crawl.origin}/`, label: "Organization com logo", kind: "html", code: h.organizationJsonLd() }] }),

  // ----- busca com IA -----
  "ai-search-bots-blocked": (_i, h) => ({ howTo: "Troque o robots.txt por este: ele libera os robôs de busca das IAs e mantém as suas regras atuais.", items: [{ label: "robots.txt", kind: "file", code: robotsWithAiBots(h) }] }),
  "ai-training-bots-blocked": (_i, h) => ({ howTo: "Se quiser que as IAs conheçam a sua marca, apague estes grupos do robots.txt. Se o bloqueio é intencional, ignore.", items: [{ label: "Grupos de bloqueio hoje", kind: "text", code: list(h.crawl.robots.body.split(/\n(?=user-agent)/i).filter((g) => /gptbot|claudebot|google-extended|ccbot|applebot-extended|bytespider|meta-externalagent/i.test(g)).map((g) => g.trim())) }] }),
  "llms-txt-missing": (_i, h) => ({ howTo: "Salve este arquivo como llms.txt na raiz do site (mesmo lugar do robots.txt). Revise a descrição e a lista de páginas.", items: [{ label: "llms.txt pronto", kind: "file", code: llmsTxt(h) }] }),
  "llms-txt-invalid": (_i, h) => ({ howTo: "Troque o conteúdo do /llms.txt por este, no formato padrão.", items: [{ label: "llms.txt no formato padrão", kind: "file", code: llmsTxt(h) }] }),
  "ai-nosnippet": (issue, h) => ({ howTo: "Troque a meta robots por esta. Para esconder só um trecho, use <div data-nosnippet>…</div> nele.", items: perPage(issue, h, "Meta robots sem nosnippet", (p) => `<meta name="robots" content="${escapeHtml((p.metaRobots ?? "index, follow").replace(/,?\s*(nosnippet|max-snippet\s*:\s*0)/gi, "").replace(/^,\s*/, "") || "index, follow")}">`) }),
  "ai-js-dependent": (_i, h) => ({
    howTo: "O conteúdo precisa vir pronto no HTML. Escolha a opção do seu site:",
    items: [
      { label: "Next.js", kind: "text", code: "Use Server Components (padrão no App Router) ou getStaticProps/getServerSideProps. Evite buscar o conteúdo principal com useEffect." },
      { label: "React/Vue/Angular (SPA)", kind: "text", code: "Migre para um framework com SSR/SSG (Next.js, Nuxt, Angular Universal) ou use pré-renderização (prerender.io, Rendertron) para robôs." },
      { label: "Lovable, Bolt, v0 e similares", kind: "text", code: "Peça: \"converta o projeto para renderizar no servidor (SSR/SSG) para SEO, mantendo o visual\"." },
      { label: "Como conferir", kind: "text", code: `Abra view-source:${h.crawl.origin}/ e procure um texto da página. Se não achar, o robô também não acha.` },
    ],
  }),
  "ai-long-blocks": (issue, h) => ({ howTo: "Quebre os blocos longos em seções com uma pergunta como subtítulo e a resposta logo abaixo:", items: perPage(issue, h, "Modelo pergunta e resposta", (p) => `<h2>${escapeHtml(pageTopic(p, h.brand))}: como funciona?</h2>\n<p>(resposta direta em 2 a 4 frases)</p>\n<h3>Quanto tempo leva?</h3>\n<p>(resposta curta)</p>`).slice(0, 5) }),
  "ai-outdated-content": (issue, h) => ({ howTo: "Revise os dados do artigo, acrescente o que mudou e atualize a data de modificação:", items: perPage(issue, h, "Data de atualização", (p) => `<meta property="article:modified_time" content="${new Date().toISOString().slice(0, 10)}">\n<p>Atualizado em ${new Date().toLocaleDateString("pt-BR")}</p>\n(última data hoje: ${(p.modifiedTime ?? p.publishedTime ?? "?").slice(0, 10)})`) }),
  "ai-no-entity-schema": (_i, h) => ({ howTo: "Cole no <head> da página inicial. Complete com logo e redes sociais se faltar.", items: [{ url: `${h.crawl.origin}/`, label: "Organization + WebSite", kind: "html", code: h.organizationJsonLd() }] }),
  "ai-thin-indexable": (_i, h) => ({
    howTo: "Escreva conteúdo que responda às perguntas dos clientes. Comece pelas páginas de serviço/produto mais importantes:",
    items: [{ label: "Páginas com menos de 300 palavras", kind: "text", code: list(h.htmlPages.filter((p) => p.wordCount < 300).map((p) => `${p.url} (${p.wordCount} palavras)`), 12) }],
  }),

  // ----- checks antigos que ainda não tinham correção -----
  "page-5xx": (issue) => ({
    howTo: "O servidor falhou nestas páginas. Abra o log de erros da hospedagem (cPanel > Erros, ou o painel da Vercel > Logs) no horário do teste e corrija a causa. Causas comuns: plugin com erro, falta de memória do PHP, banco de dados fora.",
    items: [{ label: "Páginas com erro 5xx", kind: "text", code: list(issue.affectedUrls) }, { label: "WordPress: aumentar memória (wp-config.php)", kind: "server", code: "define('WP_MEMORY_LIMIT', '256M');" }],
  }),
  "page-unreachable": (issue) => ({
    howTo: "Estas páginas não responderam em 10 segundos. Confira se o servidor está no ar, se um firewall (Cloudflare, Wordfence) não está bloqueando robôs e se a página não está pesada demais.",
    items: [{ label: "Páginas sem resposta", kind: "text", code: list(issue.affectedUrls) }],
  }),
  "robots-error": (_i, h) => ({
    howTo: "O /robots.txt precisa responder 200 (ou 404 se não existir). Crie o arquivo na raiz do site com o conteúdo abaixo; se ele existe, veja por que o servidor dá erro nesse endereço.",
    items: [{ label: "robots.txt", kind: "file", code: h.robotsFile() }],
  }),
  "blocked-by-robots": (issue, h) => ({
    howTo: "Se estas páginas devem aparecer no Google, apague do robots.txt a regra Disallow que as bloqueia. Se o bloqueio é intencional (área de cliente, carrinho), ignore.",
    items: [
      { label: "Páginas bloqueadas", kind: "text", code: list(issue.affectedUrls) },
      { label: "Regras de bloqueio do robots.txt hoje", kind: "text", code: list(h.crawl.robots.rules.filter((r) => !r.allow).map((r) => `Disallow: ${r.path}`)) || "(nenhuma)" },
    ],
  }),
  "heading-level-skip": (issue, h) => ({
    howTo: "Ajuste os subtítulos para seguir a ordem H1 > H2 > H3 sem pular níveis. O visual pode continuar igual via CSS.",
    items: perPage(issue, h, "Estrutura corrigida", (p) => {
      let prev = 0;
      return p.headings
        .slice(0, 12)
        .map((x) => {
          const level = Math.min(x.level, prev + 1);
          prev = level;
          return `<h${level}>${escapeHtml(x.text)}</h${level}>${level !== x.level ? `   (era h${x.level})` : ""}`;
        })
        .join("\n");
    }),
  }),
  "slow-ttfb": () => ({
    howTo: "O servidor demora para começar a responder. Ative cache de página (o maior ganho) e, se puder, uma CDN.",
    items: [
      { label: "WordPress", kind: "text", code: "Instale LiteSpeed Cache (se a hospedagem for LiteSpeed) ou WP Rocket e ative \"Cache de página\"." },
      { label: "Cloudflare (grátis)", kind: "text", code: "Aponte o domínio para a Cloudflare e crie uma regra Cache Rules > \"Cache everything\" para páginas que não mudam por usuário." },
      { label: "Hospedagem", kind: "text", code: "Se o tempo continuar acima de 0,8 s, use PHP 8.2+, ative OPcache ou troque para um plano com mais recursos." },
    ],
  }),
  "large-html": (issue, h) => ({
    howTo: "Reduza o HTML: mova CSS e JavaScript embutidos para arquivos externos, remova dados JSON grandes da página e pagine listas longas.",
    items: perPage(issue, h, "Tamanho hoje", (p) => `${Math.round(p.fetch.bytes / 1024)} KB de HTML (${Math.round(((p.inlineScriptBytes ?? 0) + (p.inlineStyleBytes ?? 0)) / 1024)} KB são código embutido)`, "text"),
  }),
  "structured-data-invalid": (issue, h) => ({
    howTo: "O JSON-LD destas páginas tem erro de digitação (vírgula sobrando, aspas faltando) e é ignorado inteiro. Cole o bloco em validator.schema.org, corrija o erro apontado e substitua.",
    items: perPage(issue, h, "Bloco com erro", (p) => p.jsonLd.filter((j) => !j.valid).map((j) => j.raw.slice(0, 600)).join("\n\n") || null, "text"),
  }),

  // ----- velocidade real (PageSpeed) -----
  ...Object.fromEntries(["cwv-failing", "cwv-lcp", "cwv-inp", "cwv-cls", "cwv-fcp", "cwv-ttfb", "lab-performance-low"].map((id) => [id, fieldCwvFix])),
  ...Object.fromEntries(LIGHTHOUSE_RULES.map((r) => [r.id, lighthouseFix])),
};

/** O que existe hoje no site, para os prompts dos checks v2. */
export function extraSnippet(issueId: string, page: PageData | undefined, crawl: CrawlResult): string | null {
  if (issueId.startsWith("og-") || issueId === "twitter-card-missing") {
    const s = page?.social ?? {};
    const keys = Object.keys(s).filter((k) => k.startsWith("og:") || k.startsWith("twitter:"));
    return keys.length ? keys.map((k) => `<meta property="${k}" content="${s[k]}">`).join("\n") : "(nenhuma tag og: ou twitter:)";
  }
  if (issueId.startsWith("hreflang-")) return page?.hreflang.map((h) => `<link rel="alternate" hreflang="${h.lang}" href="${h.href}">`).join("\n") || null;
  if (issueId.startsWith("canonical-")) return page?.canonicalRaw ? `<link rel="canonical" href="${page.canonicalRaw}">` : null;
  if (issueId.startsWith("schema-")) return page?.jsonLd.map((j) => j.raw.slice(0, 400)).join("\n") || null;
  if (issueId.startsWith("ai-") && issueId.includes("bots")) return crawl.robots.body.slice(0, 800) || "(sem robots.txt)";
  if (issueId.startsWith("llms-txt")) return crawl.probes?.llmsTxt?.body?.slice(0, 600) || "(não existe /llms.txt)";
  if (issueId === "render-blocking-scripts" && page) return (page.scripts ?? []).filter((s) => s.inHead && !s.async && !s.defer).map((s) => `<script src="${s.src}">`).join("\n");
  if (issueId === "a11y-link-no-text" && page) return (page.emptyLinks ?? []).slice(0, 6).map((u) => `<a href="${u}"> (sem texto)`).join("\n");
  if (issueId === "generic-anchor-text" && page) return (page.genericAnchors ?? []).slice(0, 6).join("\n");
  if (/^(no-|hsts-|server-version|insecure-cookies)/.test(issueId) && page) {
    const h = page.fetch.headers;
    return ["strict-transport-security", "x-content-type-options", "x-frame-options", "content-security-policy", "referrer-policy", "server", "x-powered-by", "set-cookie"]
      .map((k) => `${k}: ${h[k] ?? "(ausente)"}`)
      .join("\n");
  }
  if (page && (issueId.startsWith("img-") || issueId.startsWith("lh-"))) return page.images.slice(0, 6).map((i) => `<img src="${i.src}"${i.alt !== null ? ` alt="${i.alt}"` : ""}${i.lazy ? ' loading="lazy"' : ""}>`).join("\n") || null;
  return null;
}

/** Checks v2 cuja correção é escrever texto (ganham também o prompt de redação). */
export const EXTRA_CONTENT_CHECKS = [
  "title-same-as-h1",
  "description-same-as-title",
  "title-keyword-stuffing",
  "h1-too-long",
  "h1-duplicate",
  "h2-missing",
  "duplicate-content",
  "near-duplicate-content",
  "lorem-ipsum",
  "img-alt-too-long",
  "img-alt-filename",
  "og-title-missing",
  "og-description-missing",
  "generic-anchor-text",
  "no-about-page",
  "ai-long-blocks",
  "ai-outdated-content",
  "ai-thin-indexable",
  "llms-txt-missing",
];
