/**
 * Correções prontas ("Conserta pra mim") dos checks da ampliação v2.
 * Mesmo formato dos geradores de index.ts: passo a passo curto + trechos para colar,
 * montados com os dados reais do site. Os prompts para IA saem automaticamente deles.
 */
import { AI_SEARCH_BOTS } from "../checks/ai-search";
import { lazyHeroImage } from "../checks/assets";
import { LIGHTHOUSE_RULES } from "../checks/pagespeed";
import { htmlWireBytes } from "../checks/performance";
import { SCHEMA_RULES, missingProps, structureProblems } from "../checks/schema";
import { plural } from "../checks/types";
import { isAllowedByRobots } from "../crawler/robots";
import type { CrawlResult, PageData } from "../crawler/types";
import type { Lang } from "../lang";
import type { FixItem, Issue } from "../report-types";
import { autoSitemap, isHosted, platformName, type Stack, type Topic } from "./platform";
import { altFromSrc, escapeHtml, pageTopic, pathOf, suggestDescription, suggestTitle, truncate, type T } from "./text";

/** O que os geradores extras recebem de index.ts (evita import circular). */
export interface ExtraHelpers {
  pagesOf: (issue: Issue) => PageData[];
  crawl: CrawlResult;
  htmlPages: PageData[];
  byUrl: Map<string, PageData>;
  brand: string;
  /** idioma dos textos gerados */
  lang: Lang;
  /** t("texto em português", "English text") conforme `lang` */
  t: T;
  pasteInHead: string;
  /** abertura de correção no <head> com a dica do assunto (ex.: "social") */
  pasteIn: (topic: Topic) => string;
  /** plataforma e hospedagem detectadas */
  stack: Stack;
  /** redirecionamento 301 no formato da plataforma */
  redirectItem: (url: string | undefined, label: string, from: string, to: string) => FixItem;
  /** onde cadastrar os redirecionamentos nesta plataforma */
  redirectWhere: string;
  /** " Dica da plataforma." para o assunto, ou "" */
  tip: (topic: Topic) => string;
  /** " texto" só quando o site é WordPress */
  wp: (text: string) => string;
  /** trechos <url> para acrescentar a um sitemap existente */
  sitemapEntries: (urls: string[]) => string;
  /** endereço do sitemap que existe (ou o padrão) */
  sitemapUrl: () => string;
  robotsFile: () => string;
  organizationJsonLd: () => string;
}

export type ExtraGenerator = (issue: Issue, h: ExtraHelpers) => { howTo: string; items: FixItem[] } | null;

// ---------- trechos reaproveitados ----------

/** Cabeçalhos HTTP para Vercel, Apache, Nginx e Cloudflare. */
function headerItems(t: T, headers: [string, string][]): FixItem[] {
  const vercel = JSON.stringify(
    { headers: [{ source: "/(.*)", headers: headers.map(([key, value]) => ({ key, value })) }] },
    null,
    2,
  );
  return [
    { label: "Vercel (vercel.json)", kind: "server", code: vercel },
    { label: t("Apache / hospedagem comum (.htaccess na raiz)", "Apache / shared hosting (.htaccess in the root)"), kind: "server", code: `<IfModule mod_headers.c>\n${headers.map(([k, v]) => `  Header always set ${k} "${v}"`).join("\n")}\n</IfModule>` },
    { label: t("Nginx (dentro do bloco server)", "Nginx (inside the server block)"), kind: "server", code: headers.map(([k, v]) => `add_header ${k} "${v}" always;`).join("\n") },
    {
      label: t("Cloudflare (sem mexer no servidor)", "Cloudflare (no server changes)"),
      kind: "text",
      code: `${t("Painel da Cloudflare > Rules > Transform Rules > Modify Response Header > adicione:", "Cloudflare dashboard > Rules > Transform Rules > Modify Response Header > add:")}\n${headers.map(([k, v]) => `${k}: ${v}`).join("\n")}`,
    },
  ];
}

const HTTPS_REDIRECT = (t: T): FixItem[] => [
  { label: t("Apache / hospedagem comum (.htaccess na raiz)", "Apache / shared hosting (.htaccess in the root)"), kind: "server", code: "RewriteEngine On\nRewriteCond %{HTTPS} off\nRewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [L,R=301]" },
  { label: t("Nginx (bloco server da porta 80)", "Nginx (server block for port 80)"), kind: "server", code: "server {\n  listen 80;\n  server_name _;\n  return 301 https://$host$request_uri;\n}" },
  {
    label: "Vercel, Netlify, Cloudflare",
    kind: "text",
    code: t(
      "Nesses serviços o redirecionamento para https é automático: confira se o domínio está ligado ao projeto e, na Cloudflare, ative SSL/TLS > Edge Certificates > Always Use HTTPS.",
      "On these services the redirect to https is automatic: check that the domain is connected to the project and, on Cloudflare, turn on SSL/TLS > Edge Certificates > Always Use HTTPS.",
    ),
  },
];

const COMPRESS_ASSETS = (t: T): FixItem[] => [
  { label: "Apache (.htaccess)", kind: "server", code: "<IfModule mod_deflate.c>\n  AddOutputFilterByType DEFLATE text/html text/css application/javascript text/javascript application/json image/svg+xml\n</IfModule>" },
  { label: "Nginx", kind: "server", code: "gzip on;\ngzip_types text/css application/javascript text/javascript application/json image/svg+xml;\ngzip_min_length 1024;" },
  { label: "Cloudflare", kind: "text", code: t("Speed > Optimization > Content Optimization > ative Brotli.", "Speed > Optimization > Content Optimization > turn on Brotli.") },
];

const CACHE_ASSETS = (t: T): FixItem[] => [
  { label: "Apache (.htaccess)", kind: "server", code: "<IfModule mod_expires.c>\n  ExpiresActive On\n  ExpiresByType image/webp \"access plus 1 year\"\n  ExpiresByType image/avif \"access plus 1 year\"\n  ExpiresByType image/jpeg \"access plus 1 year\"\n  ExpiresByType image/png \"access plus 1 year\"\n  ExpiresByType image/svg+xml \"access plus 1 year\"\n  ExpiresByType text/css \"access plus 1 year\"\n  ExpiresByType application/javascript \"access plus 1 year\"\n  ExpiresByType font/woff2 \"access plus 1 year\"\n</IfModule>" },
  { label: "Nginx", kind: "server", code: "location ~* \\.(css|js|webp|avif|jpe?g|png|gif|svg|woff2)$ {\n  expires 1y;\n  add_header Cache-Control \"public, max-age=31536000, immutable\";\n}" },
  {
    label: "WordPress",
    kind: "text",
    code: t(
      "Instale um plugin de cache (WP Rocket, LiteSpeed Cache ou W3 Total Cache) e ative \"Cache do navegador\".",
      "Install a caching plugin (WP Rocket, LiteSpeed Cache or W3 Total Cache) and turn on \"Browser caching\".",
    ),
  },
];

const list = (t: T, xs: string[], max = 8) => xs.slice(0, max).join("\n") + (xs.length > max ? `\n(+${xs.length - max} ${t("outros", "more")})` : "");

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

/** Marcador para a imagem de compartilhamento quando o site não tem nenhuma: nunca inventamos um arquivo. */
export const OG_IMAGE_PLACEHOLDER = { pt: "URL_DA_IMAGEM_1200x630", en: "IMAGE_URL_1200x630" };

/** A página é um artigo (schema de artigo)? Só aí og:type vira "article"; data de publicação sozinha não basta. */
function isArticle(p: PageData): boolean {
  if (/^article$/i.test(p.social?.["og:type"] ?? "")) return true;
  return (p.schema ?? []).some((n) => /^(Article|BlogPosting|NewsArticle|Report|ScholarlyArticle|TechArticle)$/.test(n.type));
}

/** "pt-BR" -> "pt_BR", do <html lang> da própria página (não do idioma do relatório). */
function ogLocale(p: PageData): string | null {
  const m = p.lang?.trim().match(/^([a-z]{2,3})(?:[-_]([a-z]{2}))?/i);
  if (!m) return null;
  return m[2] ? `${m[1].toLowerCase()}_${m[2].toUpperCase()}` : m[1].toLowerCase();
}

function ogBlock(p: PageData, h: ExtraHelpers): string {
  const s = p.social ?? {};
  const abs = (u: string | undefined) => {
    if (!u?.trim()) return undefined;
    try {
      return new URL(u, p.url).toString();
    } catch {
      return undefined;
    }
  };
  // reaproveita a imagem que o site já declara (og ou twitter); sem nenhuma, deixa um marcador explícito
  const image = abs(s["og:image"]) ?? abs(s["twitter:image"]) ?? abs(s["twitter:image:src"]) ?? h.t(OG_IMAGE_PLACEHOLDER.pt, OG_IMAGE_PLACEHOLDER.en);
  const locale = ogLocale(p);
  return [
    `<meta property="og:type" content="${escapeHtml(s["og:type"] || (isArticle(p) ? "article" : "website"))}">`,
    `<meta property="og:site_name" content="${escapeHtml(s["og:site_name"] || h.brand)}">`,
    `<meta property="og:title" content="${escapeHtml(s["og:title"] || p.title?.trim() || suggestTitle(p, h.brand, h.lang))}">`,
    `<meta property="og:description" content="${escapeHtml(s["og:description"] || p.metaDescription || suggestDescription(p, h.brand, h.lang))}">`,
    `<meta property="og:url" content="${escapeHtml(p.canonical ?? p.url)}">`,
    `<meta property="og:image" content="${escapeHtml(image)}">`,
    ...(locale ? [`<meta property="og:locale" content="${locale}">`] : []),
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join("\n");
}

function breadcrumbJsonLd(p: PageData, h: ExtraHelpers): string {
  const u = new URL(p.url);
  const parts = u.pathname.split("/").filter(Boolean);
  const items = [{ name: h.t("Início", "Home"), item: `${h.crawl.origin}/` }];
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
  const noDate = h.t("AAAA-MM-DD", "YYYY-MM-DD");
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: truncate(pageTopic(p, h.brand), 110),
    datePublished: p.publishedTime ?? noDate,
    dateModified: p.modifiedTime ?? p.publishedTime ?? noDate,
    author: { "@type": "Person", name: p.author ?? h.t("Nome do autor", "Author name"), url: `${h.crawl.origin}${h.t("/sobre", "/about")}` },
    publisher: { "@type": "Organization", name: h.brand },
    mainEntityOfPage: p.canonical ?? p.url,
  };
  if (img) data.image = [img];
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n</script>`;
}

/** Preço e moeda achados no HTML. Em português, só real (R$); em inglês, real ou dólar. */
function findPrice(body: string, lang: Lang): { price?: string; currency: string } {
  const brl = body.match(/R\$\s?([\d.]+,\d{2})/)?.[1]?.replace(/\./g, "").replace(",", ".");
  if (lang === "pt" || brl) return { price: brl, currency: "BRL" };
  return { price: body.match(/(?<![A-Z])\$\s?(\d[\d,]*\.\d{2})/)?.[1]?.replace(/,/g, ""), currency: "USD" };
}

function productJsonLd(p: PageData, h: ExtraHelpers): string {
  const img = p.social?.["og:image"] || p.images.find((i) => !i.src.startsWith("data:"))?.src;
  const { price, currency } = findPrice(p.fetch.body, h.lang);
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: pageTopic(p, h.brand),
    ...(img && { image: [img] }),
    description: p.metaDescription ?? suggestDescription(p, h.brand, h.lang),
    brand: { "@type": "Brand", name: h.brand },
    offers: {
      "@type": "Offer",
      url: p.canonical ?? p.url,
      priceCurrency: currency,
      price: price ?? "0.00",
      availability: "https://schema.org/InStock",
    },
  };
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n</script>`;
}

function llmsTxt(h: ExtraHelpers): string {
  const { t } = h;
  const home = h.htmlPages.find((p) => p.depth === 0);
  const desc = home?.metaDescription ?? (home ? suggestDescription(home, h.brand, h.lang) : "");
  const pages = h.htmlPages
    .filter((p) => p.depth > 0 && p.wordCount > 80)
    .slice(0, 20)
    .map((p) => `- [${pageTopic(p, h.brand)}](${p.url})${p.metaDescription ? `: ${truncate(p.metaDescription, 120)}` : ""}`);
  return `# ${h.brand}\n\n> ${desc}\n\n## ${t("Páginas principais", "Main pages")}\n\n${pages.join("\n") || `- [${t("Início", "Home")}](${h.crawl.origin}/)`}\n\n## ${t("Contato", "Contact")}\n\n- ${t("Site", "Website")}: ${h.crawl.origin}/\n`;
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

// ---------- robots.txt: mudar só a regra culpada ----------

/**
 * O robots.txt de hoje sem as linhas Disallow que casam com `drop`, e só nos grupos dos
 * robôs indicados. Todo o resto (outras regras, comentários, sitemaps) fica como está.
 */
export function robotsWithout(body: string, agents: string[], drop: (path: string) => boolean): string {
  const want = new Set(agents.map((a) => a.toLowerCase()));
  let group: string[] = [];
  let inRules = false;
  const out: string[] = [];
  for (const line of body.split(/\r?\n/)) {
    const m = line.replace(/#.*$/, "").trim().match(/^([a-z-]+)\s*:\s*(.*)$/i);
    const key = m?.[1].toLowerCase();
    if (key === "user-agent") {
      if (inRules) group = [];
      inRules = false;
      group.push(m![2].trim().toLowerCase());
    } else if (key === "allow" || key === "disallow") {
      inRules = true;
      if (key === "disallow" && group.some((a) => want.has(a)) && drop(m![2].trim())) continue;
    }
    out.push(line);
  }
  return `${out.join("\n").trim()}\n`;
}

/** Regra Disallow que decide o bloqueio de uma URL (a mais longa que casa, como faz o Google). */
function blockingRule(h: ExtraHelpers, url: string): string | null {
  // uma regra "casa" com a URL se, sozinha e como Disallow, ela bloquearia a URL
  const matches = (path: string) => !!path && !isAllowedByRobots(h.crawl.robots, url, [{ allow: false, path }]);
  let best: { allow: boolean; path: string } | null = null;
  for (const r of h.crawl.robots.rules) {
    if (!matches(r.path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return best && !best.allow ? best.path : null;
}

/** CSS e JS do próprio site que o robots.txt bloqueia, com a regra culpada e se carregam em segundo plano. */
function blockedResources(issue: Issue, h: ExtraHelpers): { url: string; rule: string; background: boolean }[] {
  const seen = new Map<string, { url: string; rule: string; background: boolean }>();
  const host = new URL(h.crawl.origin).hostname.replace(/^www\./, "");
  for (const p of h.pagesOf(issue)) {
    const res = [
      ...(p.scripts ?? []).map((x) => ({ url: x.src, background: !!(x.async || x.defer) })),
      ...(p.stylesheets ?? []).map((x) => ({ url: x.href, background: false })),
    ];
    for (const r of res) {
      let abs: URL;
      try {
        abs = new URL(r.url, p.url);
      } catch {
        continue;
      }
      if (abs.hostname.replace(/^www\./, "") !== host || isAllowedByRobots(h.crawl.robots, abs.toString())) continue;
      const rule = blockingRule(h, abs.toString());
      const key = abs.pathname;
      const prev = seen.get(key);
      if (rule) seen.set(key, { url: abs.toString(), rule, background: (prev?.background ?? true) && r.background });
    }
  }
  return [...seen.values()];
}

/**
 * Linhas Allow que liberam exatamente os arquivos bloqueados. Muitos arquivos na mesma pasta
 * viram uma linha por pasta e extensão; cada linha é conferida contra as regras de hoje.
 */
function allowLinesFor(blocked: { url: string }[], h: ExtraHelpers): string[] {
  const paths = [...new Set(blocked.map((b) => new URL(b.url).pathname))];
  const wins = (lines: string[]) => {
    const rules = [...h.crawl.robots.rules, ...lines.map((l) => ({ allow: true, path: l }))];
    return paths.every((p) => isAllowedByRobots(h.crawl.robots, new URL(p, h.crawl.origin).toString(), rules));
  };
  if (paths.length > 5) {
    const grouped = [
      ...new Set(
        paths.map((p) => {
          const dir = p.slice(0, p.lastIndexOf("/") + 1);
          const ext = p.match(/\.([a-z0-9]+)$/i)?.[1];
          return ext ? `${dir}*.${ext}` : p;
        }),
      ),
    ];
    if (grouped.length < paths.length && wins(grouped)) return grouped;
  }
  return paths;
}

/** Campos do robots.txt que os buscadores conhecem (os mesmos do check). */
const ROBOTS_KEYS = /^(user-agent|allow|disallow|sitemap|crawl-delay|host|clean-param|noindex|request-rate|visit-time)$/i;

/** Linhas do robots.txt fora do formato "Campo: valor" ou com campo desconhecido. */
function robotsInvalidLines(body: string): string[] {
  return body
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*$/, "").trim())
    .filter((l) => l && (!/^[a-z-]+\s*:/i.test(l) || !ROBOTS_KEYS.test(l.split(":")[0].trim())));
}

/** Correção de sitemap que existe: lista os endereços a mexer, sem trocar o arquivo. */
function sitemapListFix(why: { pt: string; en: string }, label: { pt: string; en: string }, line: (u: string, h: ExtraHelpers) => string = (u) => u): ExtraGenerator {
  return (issue, h) => ({
    howTo: h.t(
      `${why.pt} Mexa só nesses endereços; o resto do sitemap fica como está.${h.tip("sitemapEdit")}`,
      `${why.en} Change only these addresses; the rest of the sitemap stays as it is.${h.tip("sitemapEdit")}`,
    ),
    items: [
      {
        label: `${h.t(label.pt, label.en)} (${plural(issue.affectedUrls.length, h.t("endereço", "address"), h.t("endereços", "addresses"))})`,
        kind: "text",
        code: list(h.t, issue.affectedUrls.map((u) => line(u, h)), 20),
      },
    ],
  });
}

/** Os exemplos que o check pôs no fim da descrição ("Exemplos: a; b" ou, em inglês, "Examples: a; b"). */
const issueExamples = (issue: Issue) => issue.description.split(/Exemplos: |Examples: /)[1]?.split("; ").filter(Boolean) ?? [];

const SEND_HEADER = {
  pt: "Envie este cabeçalho. Use só a opção do seu servidor.",
  en: "Send this header. Use only the option for your server.",
};

// ---------- geradores ----------

const lighthouseFix: ExtraGenerator = (issue, h) => {
  const rule = LIGHTHOUSE_RULES.find((r) => r.id === issue.id);
  const ps = h.crawl.pageSpeed;
  const items = rule?.audits.flatMap((a) => ps?.audits[a]?.items ?? []) ?? [];
  // a recomendação da regra está em português; em inglês vale a do problema, já traduzida
  const recommendation = h.lang === "en" ? issue.recommendation : (rule?.recommendation ?? issue.recommendation);
  return {
    howTo: h.t(
      `${recommendation} Depois de corrigir, rode de novo em pagespeed.web.dev para conferir.`,
      `${recommendation} After fixing it, run pagespeed.web.dev again to check.`,
    ),
    items: [
      {
        url: ps?.url,
        label: items.length ? h.t("Arquivos e elementos apontados pelo Google", "Files and elements flagged by Google") : h.t("O que o Google mediu", "What Google measured"),
        kind: "text",
        code: items.length ? list(h.t, [...new Set(items)]) : issue.description,
      },
    ],
  };
};

const fieldCwvFix: ExtraGenerator = (issue, h) => ({
  howTo: h.t(
    `${issue.recommendation} Os dados de usuários reais levam cerca de 28 dias para refletir a melhora no Google.`,
    `${issue.recommendation} Real-user data takes about 28 days to reflect the improvement on Google.`,
  ),
  items: siteText(
    h.t("Ordem sugerida", "Suggested order"),
    [
      h.t(
        "1. Imagem principal: comprimir (WebP, até 150 KB), tirar loading=\"lazy\" e colocar fetchpriority=\"high\".",
        "1. Main image: compress it (WebP, up to 150 KB), remove loading=\"lazy\" and add fetchpriority=\"high\".",
      ),
      h.t("2. Scripts: adicionar defer e remover plugins/pixels que não usa.", "2. Scripts: add defer and remove plugins/pixels you don't use."),
      h.t("3. Layout: width/height em todas as imagens e espaço reservado para banners.", "3. Layout: width/height on every image and reserved space for banners."),
      h.t("4. Servidor: cache de página e CDN.", "4. Server: page caching and a CDN."),
      `${h.t("Medição completa", "Full report")}: https://pagespeed.web.dev/analysis?url=${encodeURIComponent(h.crawl.pageSpeed?.url ?? h.crawl.origin)}`,
    ].join("\n"),
  ),
});

const schemaRuleFix: ExtraGenerator = (issue, h) => {
  const rule = SCHEMA_RULES.find((r) => `schema-${r.id}-incomplete` === issue.id);
  if (!rule) return null;
  // "Article (artigo/post)" -> "Article" em inglês: o parêntese é explicação em português
  const label = h.lang === "en" ? rule.label.replace(/\s*\(.*\)\s*$/, "") : rule.label;
  return {
    howTo: h.t(
      `Complete o bloco JSON-LD de ${label} com os campos que faltam (lista por página abaixo). Depois teste em search.google.com/test/rich-results.`,
      `Complete the ${label} JSON-LD block with the missing fields (listed per page below). Then test it at search.google.com/test/rich-results.`,
    ),
    items: perPage(issue, h, h.t(`Campos que faltam no ${label}`, `Missing fields in ${label}`), (p) => {
      const nodes = (p.schema ?? []).filter((n) => rule.types.test(n.type));
      const miss = [...new Set(nodes.flatMap((n) => missingProps(n, rule.required)))];
      if (!miss.length) return null;
      const { t } = h;
      const sample: Record<string, string> = {
        headline: `"headline": "${pageTopic(p, h.brand)}"`,
        image: `"image": ["${p.social?.["og:image"] ?? `${h.crawl.origin}/${t("imagem", "image")}.jpg`}"]`,
        datePublished: `"datePublished": "${p.publishedTime ?? "2025-01-31"}"`,
        author: `"author": { "@type": "Person", "name": "${t("Nome do autor", "Author name")}" }`,
        name: `"name": "${pageTopic(p, h.brand)}"`,
        address: t(
          `"address": { "@type": "PostalAddress", "streetAddress": "Rua ...", "addressLocality": "Cidade", "addressRegion": "UF", "postalCode": "00000-000", "addressCountry": "BR" }`,
          `"address": { "@type": "PostalAddress", "streetAddress": "123 Main St", "addressLocality": "City", "addressRegion": "State", "postalCode": "00000", "addressCountry": "US" }`,
        ),
        priceCurrency: `"priceCurrency": "${t("BRL", "USD")}"`,
        startDate: `"startDate": "2025-01-31T19:00-03:00"`,
        location: t(`"location": { "@type": "Place", "name": "Local", "address": "Endereço" }`, `"location": { "@type": "Place", "name": "Venue", "address": "Address" }`),
        uploadDate: `"uploadDate": "2025-01-31"`,
        thumbnailUrl: `"thumbnailUrl": "https://.../${t("miniatura", "thumbnail")}.jpg"`,
        itemListElement: `"itemListElement": [{ "@type": "ListItem", "position": 1, "name": "${t("Início", "Home")}", "item": "${h.crawl.origin}/" }]`,
        mainEntity: `"mainEntity": [{ "@type": "Question", "name": "${t("Pergunta?", "Question?")}", "acceptedAnswer": { "@type": "Answer", "text": "${t("Resposta.", "Answer.")}" } }]`,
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

const MISSING_PAGES_AUTO = sitemapListFix(
  {
    pt: "Estas páginas estão no ar, mas fora do sitemap. Como o sitemap é automático, veja se elas estão publicadas e liberadas para buscadores; se não deviam existir, despublique.",
    en: "These pages are live but missing from the sitemap. Since the sitemap is automatic, check that they are published and open to search engines; if they shouldn't exist, unpublish them.",
  },
  { pt: "Páginas fora do sitemap", en: "Pages missing from the sitemap" },
);

export const EXTRA_GENERATORS: Record<string, ExtraGenerator> = {
  // ----- rastreamento -----
  "redirect-loop": (issue, h) => ({
    howTo: h.t(
      `Estes endereços ficam redirecionando em círculo. Apague as regras de redirecionamento deles e crie uma só, apontando para a página certa. Abaixo deixamos a página inicial como destino: troque pelo endereço certo se houver um. ${h.redirectWhere}`,
      `These addresses keep redirecting in a loop. Delete their redirect rules and create a single one pointing to the right page. Below we used the home page as the destination: replace it with the right address if there is one. ${h.redirectWhere}`,
    ),
    items: issue.affectedUrls.map((u) => h.redirectItem(u, h.t("Regra única de redirecionamento", "Single redirect rule"), u, `${h.crawl.origin}/`)),
  }),
  "meta-refresh-redirect": (issue, h) => ({
    howTo: h.t(
      `Apague a linha <meta http-equiv="refresh"> do <head> e crie um redirecionamento 301 no lugar. ${h.redirectWhere}`,
      `Delete the <meta http-equiv="refresh"> line from the <head> and create a 301 redirect instead. ${h.redirectWhere}`,
    ),
    items: h.pagesOf(issue).flatMap((p) => {
      const target = p.metaRefresh?.match(/url\s*=\s*['"]?([^'";]+)/i)?.[1];
      return target ? [h.redirectItem(p.url, h.t("Redirecionamento 301 no lugar do meta refresh", "301 redirect instead of the meta refresh"), p.url, new URL(target, p.url).toString())] : [];
    }),
  }),
  "redirect-to-error": (issue, h) => ({
    howTo: h.t(
      `O redirecionamento leva a uma página que não existe. Troque o destino por uma página que funciona (abaixo, a página inicial; troque pela mais parecida se houver). ${h.redirectWhere}`,
      `The redirect leads to a page that doesn't exist. Change the destination to a working page (below, the home page; use the most similar page if there is one). ${h.redirectWhere}`,
    ),
    items: issue.affectedUrls.map((u) => h.redirectItem(u, h.t("Redirecionamento corrigido", "Fixed redirect"), u, `${h.crawl.origin}/`)),
  }),
  "soft-404": (issue, h) => ({
    howTo: h.t(
      "O site responde \"página encontrada\" (200) mesmo para endereços que não existem. Configure a página de erro para responder 404.",
      "The site answers \"page found\" (200) even for addresses that don't exist. Configure the error page to return 404.",
    ),
    items: [
      { label: "Apache (.htaccess)", kind: "server", code: "ErrorDocument 404 /404.html" },
      { label: "Nginx", kind: "server", code: "error_page 404 /404.html;\nlocation = /404.html { internal; }" },
      {
        label: "WordPress",
        kind: "text",
        code: h.t(
          "O WordPress já responde 404 por padrão: um plugin de redirecionamento (\"redirecionar 404 para a home\") costuma ser a causa. Desative essa opção.",
          "WordPress already returns 404 by default: a redirect plugin (\"redirect 404 to home page\") is usually the cause. Turn that option off.",
        ),
      },
      {
        label: "Next.js / React",
        kind: "text",
        code: h.t(
          "Next.js: chame notFound() quando o conteúdo não existir. SPA (React/Vue): o servidor deve responder 404 para rotas desconhecidas em vez de sempre devolver index.html.",
          "Next.js: call notFound() when the content doesn't exist. SPA (React/Vue): the server should return 404 for unknown routes instead of always serving index.html.",
        ),
      },
      { label: h.t("Endereço testado", "Address tested"), kind: "text", code: issue.affectedUrls[0] ?? "" },
    ],
  }),
  "www-duplicate": (_issue, h) => {
    const main = new URL(h.crawl.origin).hostname;
    const www = main.startsWith("www.");
    const other = www ? main.slice(4) : `www.${main}`;
    return {
      howTo: h.t(`Seu endereço principal é ${main}. Redirecione a outra versão para ele com 301.`, `Your main address is ${main}. Redirect the other version to it with a 301.`),
      items: [
        { label: "Apache (.htaccess)", kind: "server", code: www ? `RewriteEngine On\nRewriteCond %{HTTP_HOST} !^www\\. [NC]\nRewriteRule ^(.*)$ https://www.%{HTTP_HOST}/$1 [L,R=301]` : `RewriteEngine On\nRewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]\nRewriteRule ^(.*)$ https://%1/$1 [L,R=301]` },
        { label: "Nginx", kind: "server", code: `server {\n  server_name ${other};\n  return 301 https://${main}$request_uri;\n}` },
        { label: "Vercel", kind: "text", code: h.t(`Settings > Domains > no domínio ${other}, escolha "Redirect to ${main}" (308).`, `Settings > Domains > on the domain ${other}, choose "Redirect to ${main}" (308).`) },
      ],
    };
  },
  "trailing-slash-duplicate": (issue, h) => ({
    howTo: h.t(
      "Escolha um formato (com ou sem barra no final) e redirecione o outro. Abaixo, a canonical para cada página apontar para a versão sem barra.",
      "Pick one format (with or without a trailing slash) and redirect the other. Below, the canonical for each page pointing to the version without the slash.",
    ),
    items: perPage(issue, h, h.t("Canonical para a versão escolhida", "Canonical for the chosen version"), (p) => `<link rel="canonical" href="${escapeHtml(p.url.replace(/\/$/, ""))}">`),
  }),

  // ----- robots.txt -----
  "robots-blocks-googlebot": (_i, h) => ({
    howTo: h.t(
      `No robots.txt, apague só a linha "Disallow: /" do grupo do Googlebot (ou o grupo inteiro, se ele não tiver outras regras). As outras regras ficam.${h.tip("robots")}`,
      `In robots.txt, delete only the "Disallow: /" line in the Googlebot group (or the whole group, if it has no other rules). The other rules stay.${h.tip("robots")}`,
    ),
    items: [{ label: h.t("robots.txt de hoje, sem o bloqueio ao Google", "Today's robots.txt without the Google block"), kind: "file", code: robotsWithout(h.crawl.robots.body, ["googlebot"], (path) => path === "/") }],
  }),
  "robots-blocks-bing": (_i, h) => ({
    howTo: h.t(
      `No robots.txt, apague só a linha "Disallow: /" do grupo do Bingbot. As outras regras ficam.${h.tip("robots")}`,
      `In robots.txt, delete only the "Disallow: /" line in the Bingbot group. The other rules stay.${h.tip("robots")}`,
    ),
    items: [{ label: h.t("robots.txt de hoje, sem o bloqueio ao Bing", "Today's robots.txt without the Bing block"), kind: "file", code: robotsWithout(h.crawl.robots.body, ["bingbot"], (path) => path === "/") }],
  }),
  "robots-blocks-resources": (issue, h) => {
    const blocked = blockedResources(issue, h);
    if (!blocked.length) return null;
    const allows = allowLinesFor(blocked, h);
    const rules = [...new Set(blocked.map((b) => b.rule))];
    const background = blocked.every((b) => b.background);
    const shopify = h.stack.platform === "Shopify";
    const n = plural(blocked.length, h.t("arquivo bloqueado", "blocked file"), h.t("arquivos bloqueados", "blocked files"));
    const one = blocked.length === 1;
    const ruleList = rules.map((r) => `"Disallow: ${r}"`).join(", ");
    // a mesma regra pode estar em mais de um grupo (ex.: "*" e "Googlebot")
    const repeated = rules.some((r) => h.crawl.robots.body.split(/\r?\n/).filter((l) => l.replace(/#.*$/, "").trim().replace(/\s+/g, "").toLowerCase() === `disallow:${r}`.toLowerCase()).length > 1);
    return {
      howTo: h.t(
        `O Google não consegue baixar ${n} do próprio site por causa ${rules.length > 1 ? "das regras" : "da regra"} ${ruleList}. Não apague ${rules.length > 1 ? "essas regras" : "essa regra"} nem nenhuma outra: acrescente as linhas Allow abaixo no mesmo grupo (User-agent: *), que liberam só ${one ? "esse arquivo" : "esses arquivos"}.${repeated ? " A mesma regra aparece em mais de um grupo: acrescente as linhas Allow em cada um deles." : ""}${h.tip("robots")}${background ? ` ${one ? "Esse arquivo é um script carregado" : "Esses arquivos são scripts carregados"} em segundo plano (async/defer); se ${one ? "ele não muda" : "eles não mudam"} o que aparece na página, o impacto é pequeno e você pode deixar como está.` : ""} Depois, confira no Google Search Console (Inspecionar URL > Testar URL publicada > Mais informações > Recursos da página).`,
        `Google can't download ${n} from your own site because of the ${rules.length > 1 ? "rules" : "rule"} ${ruleList}. Don't delete ${rules.length > 1 ? "those rules" : "that rule"} or any other: add the Allow lines below to the same group (User-agent: *); they unblock only ${one ? "that file" : "those files"}.${repeated ? " The same rule appears in more than one group: add the Allow lines to each of them." : ""}${h.tip("robots")}${background ? ` ${one ? "This file is a script loaded" : "These files are scripts loaded"} in the background (async/defer); if ${one ? "it doesn't" : "they don't"} change what the page shows, the impact is small and you can leave it as is.` : ""} Then check it in Google Search Console (URL Inspection > Test live URL > More info > Page resources).`,
      ),
      items: [
        {
          label: h.t("Arquivos bloqueados e a regra que bloqueia", "Blocked files and the rule that blocks them"),
          kind: "text",
          code: list(h.t, blocked.map((b) => `${pathOf(b.url)}   (Disallow: ${b.rule})`), 10),
        },
        shopify
          ? {
              label: h.t("Trecho para o robots.txt.liquid (Shopify)", "Snippet for robots.txt.liquid (Shopify)"),
              kind: "file",
              code: `{% for group in robots.default_groups %}\n  {{- group.user_agent }}\n  {%- for rule in group.rules -%}\n    {{ rule }}\n  {%- endfor -%}\n  {%- if group.user_agent.value == '*' -%}\n${allows.map((a) => `    {{ 'Allow: ${a}' }}`).join("\n")}\n  {%- endif -%}\n  {%- if group.sitemap != blank -%}\n    {{ group.sitemap }}\n  {%- endif -%}\n{% endfor %}`,
            }
          : {
              label: h.t("Linhas para acrescentar no grupo User-agent: *", "Lines to add to the User-agent: * group"),
              kind: "file",
              code: `User-agent: *\n${allows.map((a) => `Allow: ${a}`).join("\n")}`,
            },
      ],
    };
  },
  "robots-too-large": (_i, h) => ({
    howTo: h.t(
      "O Google só lê os primeiros 500 KB do robots.txt. Junte as regras parecidas numa regra de pasta (ex.: várias linhas \"Disallow: /busca?...\" viram \"Disallow: /busca\") e apague as que bloqueiam páginas que já não existem. Revise com calma: cada regra apagada libera páginas para o Google.",
      "Google only reads the first 500 KB of robots.txt. Merge similar rules into a folder rule (e.g. many \"Disallow: /search?...\" lines become \"Disallow: /search\") and delete the ones that block pages that no longer exist. Review carefully: every rule you delete opens pages to Google.",
    ),
    items: [
      {
        label: h.t("Tamanho hoje", "Size today"),
        kind: "text",
        code: h.t(
          `${Math.round(h.crawl.robots.body.length / 1024)} KB, ${plural(h.crawl.robots.rules.length, "regra", "regras")} para o robô do Google`,
          `${Math.round(h.crawl.robots.body.length / 1024)} KB, ${plural(h.crawl.robots.rules.length, "rule", "rules")} for Google's crawler`,
        ),
      },
    ],
  }),
  "robots-invalid-lines": (issue, h) => {
    const bad = robotsInvalidLines(h.crawl.robots.body);
    const cloudflare = bad.some((l) => /^content-signal\s*:/i.test(l));
    return {
      howTo: h.t(
        `Apague ou corrija só as linhas que os buscadores não entendem; o resto do arquivo fica igual. Os campos que o Google usa são User-agent, Allow, Disallow e Sitemap.${cloudflare ? " As linhas Content-Signal são da Cloudflare: o Google ignora sem prejuízo, então pode deixá-las." : ""}${h.tip("robots")}`,
        `Delete or fix only the lines search engines don't understand; the rest of the file stays the same. The fields Google uses are User-agent, Allow, Disallow and Sitemap.${cloudflare ? " Content-Signal lines come from Cloudflare: Google ignores them harmlessly, so you can keep them." : ""}${h.tip("robots")}`,
      ),
      items: [{ label: h.t("Linhas com problema", "Problem lines"), kind: "text", code: bad.length ? list(h.t, bad, 10) : issue.description.replace(/^.*robots\.txt: /, "") }],
    };
  },

  // ----- sitemap (nunca trocar o arquivo inteiro por uma lista parcial) -----
  "sitemap-invalid": (issue, h) => ({
    howTo: h.t(
      `O arquivo existe, mas não é um XML válido. Abra-o no navegador para ver o erro, ou cole o endereço num validador de sitemap. Se ele é gerado por plugin ou pela plataforma, gere de novo pelo painel (não monte à mão).${h.tip("sitemap")}`,
      `The file exists, but it isn't valid XML. Open it in the browser to see the error, or paste the address into a sitemap validator. If a plugin or the platform generates it, regenerate it from the dashboard (don't build it by hand).${h.tip("sitemap")}`,
    ),
    items: [
      { label: h.t("Sitemap com erro", "Sitemap with an error"), kind: "text", code: list(h.t, issue.affectedUrls) },
      {
        label: h.t("Formato mínimo esperado", "Minimum expected format"),
        kind: "file",
        code: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${h.crawl.origin}/</loc>\n  </url>\n</urlset>`,
      },
    ],
  }),
  "sitemap-other-host": sitemapListFix(
    { pt: "O sitemap tem endereços de outro domínio, que o Google ignora. Tire-os deste sitemap (cada domínio precisa do próprio sitemap).", en: "The sitemap has addresses from another domain, which Google ignores. Remove them from this sitemap (each domain needs its own sitemap)." },
    { pt: "Endereços para tirar do sitemap", en: "Addresses to remove from the sitemap" },
  ),
  "sitemap-http-urls": sitemapListFix(
    { pt: "Troque http:// por https:// nestes endereços do sitemap.", en: "Change http:// to https:// in these sitemap addresses." },
    { pt: "Endereços para trocar", en: "Addresses to change" },
    (u) => `${u}\n→ ${u.replace(/^http:/, "https:")}`,
  ),
  "sitemap-missing-pages": (issue, h) => {
    // sitemap automático (Shopify, Wix...): não dá para colar nada nele
    if (autoSitemap(h.stack.platform)) return MISSING_PAGES_AUTO(issue, h);
    const origin =
      h.tip("sitemapEdit") ||
      h.t(
        " Se o sitemap é gerado por plugin ou pela plataforma, veja por que essas páginas ficaram de fora (ex.: marcadas para não aparecer no sitemap) em vez de editar o arquivo.",
        " If a plugin or the platform generates the sitemap, find out why these pages were left out (e.g. marked to stay out of the sitemap) instead of editing the file.",
      );
    const n = issue.affectedUrls.length;
    return {
      howTo: h.t(
        `Acrescente estas páginas ao sitemap que você já tem, sem apagar nada dele.${origin}`,
        `Add these pages to the sitemap you already have, without deleting anything from it.${origin}`,
      ),
      items: [
        {
          label: h.t(`Trechos para acrescentar (${plural(n, "página", "páginas")})`, `Entries to add (${plural(n, "page", "pages")})`),
          kind: "file",
          code: h.sitemapEntries(issue.affectedUrls.slice(0, 50)),
        },
      ],
    };
  },
  "sitemap-repeated-urls": sitemapListFix(
    { pt: "Estes endereços aparecem em mais de um sitemap. Deixe cada um em um só.", en: "These addresses appear in more than one sitemap. Keep each one in a single sitemap." },
    { pt: "Endereços repetidos", en: "Repeated addresses" },
  ),
  "sitemap-bad-lastmod": sitemapListFix(
    {
      pt: "Use no <lastmod> a data real da última mudança da página, no formato AAAA-MM-DD (ex.: 2025-01-31). Se não houver como saber, é melhor tirar o <lastmod> do que pôr a data de hoje em tudo.",
      en: "In <lastmod>, use the real date the page last changed, in YYYY-MM-DD format (e.g. 2025-01-31). If there is no way to know it, removing <lastmod> is better than putting today's date on everything.",
    },
    { pt: "Datas com problema hoje", en: "Problem dates today" },
    (u, h) => `${u}   <lastmod>${h.crawl.sitemap.lastmod?.[u] ?? "?"}</lastmod>`,
  ),
  "sitemap-non-canonical": sitemapListFix(
    {
      pt: "Estas páginas dizem que a versão oficial é outra (canonical). No sitemap, troque cada uma pela versão oficial, ou corrija a canonical se a página do sitemap é que é a certa.",
      en: "These pages say the official version is another one (canonical). In the sitemap, replace each one with the official version, or fix the canonical if the sitemap page is the right one.",
    },
    { pt: "Endereço no sitemap → versão oficial", en: "Address in the sitemap → official version" },
    (u, h) => `${u}\n→ ${h.byUrl.get(u)?.canonical ?? "?"}`,
  ),
  "sitemap-blocked-by-robots": sitemapListFix(
    {
      pt: "O sitemap manda indexar páginas que o robots.txt proíbe. Se elas devem ficar fora do Google, tire-as do sitemap; se devem aparecer, ajuste a regra do robots.txt que as bloqueia.",
      en: "The sitemap asks Google to index pages that robots.txt forbids. If they should stay out of Google, remove them from the sitemap; if they should appear, adjust the robots.txt rule that blocks them.",
    },
    { pt: "Endereços bloqueados pelo robots.txt", en: "Addresses blocked by robots.txt" },
  ),
  "sitemap-too-large": (issue, h) => ({
    howTo: h.t(
      `Divida o sitemap em arquivos de até 50.000 endereços e junte todos num índice de sitemaps; envie só o índice no Search Console.${h.tip("sitemap")}`,
      `Split the sitemap into files of up to 50,000 addresses each and list them all in a sitemap index; submit only the index in Search Console.${h.tip("sitemap")}`,
    ),
    items: [
      { label: h.t("Sitemap grande demais", "Sitemap that is too large"), kind: "text", code: list(h.t, issue.affectedUrls) },
      {
        label: h.t("Modelo de índice de sitemaps", "Sitemap index template"),
        kind: "file",
        code: `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap><loc>${h.crawl.origin}/sitemap-1.xml</loc></sitemap>\n  <sitemap><loc>${h.crawl.origin}/sitemap-2.xml</loc></sitemap>\n</sitemapindex>`,
      },
    ],
  }),

  // ----- arquitetura e links -----
  "orphan-pages": (issue, h) => {
    const hubs = h.htmlPages.filter((p) => p.depth <= 1).slice(0, 3);
    const block = `<ul class="${h.t("relacionados", "related")}">\n${h
      .pagesOf(issue)
      .slice(0, 10)
      .map((p) => `  <li><a href="${escapeHtml(pathOf(p.url))}">${escapeHtml(pageTopic(p, h.brand))}</a></li>`)
      .join("\n")}\n</ul>`;
    const hubList = hubs.map((p) => pathOf(p.url)).join(", ");
    return {
      howTo: h.t(
        `Nenhuma página linka para estas. Cole este bloco de links numa página forte do site (sugestão: ${hubList || "a página inicial"}) ou no menu/rodapé.`,
        `No page links to these. Paste this block of links on a strong page of the site (suggestion: ${hubList || "the home page"}) or in the menu/footer.`,
      ),
      items: [{ url: hubs[0]?.url, label: h.t("Bloco de links para as páginas órfãs", "Block of links to the orphan pages"), kind: "html", code: block }],
    };
  },
  "deep-pages": (issue, h) => ({
    howTo: h.t(
      "Estas páginas estão longe da home. Linke-as a partir da home ou de uma categoria do menu (bloco pronto abaixo).",
      "These pages are far from the home page. Link to them from the home page or from a menu category (ready-made block below).",
    ),
    items: [
      {
        url: `${h.crawl.origin}/`,
        label: h.t("Links para colocar na home ou no menu", "Links to add to the home page or menu"),
        kind: "html",
        code: h.pagesOf(issue).slice(0, 12).map((p) => `<a href="${escapeHtml(pathOf(p.url))}">${escapeHtml(pageTopic(p, h.brand))}</a>`).join("\n"),
      },
    ],
  }),
  "single-inlink": (issue, h) => ({
    howTo: h.t(
      "Linke estas páginas a partir de outros conteúdos relacionados (2 ou 3 links cada). Use o texto do link abaixo.",
      "Link to these pages from other related content (2 or 3 links each). Use the link text below.",
    ),
    items: perPage(issue, h, h.t("Link para usar em páginas relacionadas", "Link to use on related pages"), (p) => `<a href="${escapeHtml(pathOf(p.url))}">${escapeHtml(pageTopic(p, h.brand))}</a>`),
  }),
  "generic-anchor-text": (issue, h) => ({
    howTo: h.t(
      "Troque os textos genéricos por um que diga o destino. Exemplos com os links reais da página:",
      "Replace the generic text with text that describes the destination. Examples using the page's real links:",
    ),
    items: h.pagesOf(issue).flatMap((p) =>
      (p.genericAnchors ?? []).slice(0, 6).map((g) => {
        const [text, url] = g.split(" → ");
        const target = h.byUrl.get(url);
        const label = target ? pageTopic(target, h.brand) : h.t("(descreva o destino)", "(describe the destination)");
        return { url: p.url, label: `Link "${text}"`, kind: "html" as const, code: `<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>` };
      }),
    ),
  }),
  "too-many-links": (issue, h) => ({
    howTo: h.t(
      "Opcional: o Google não tem limite de links por página. Se os menus e o rodapé estiverem difíceis de usar, enxugue-os e agrupe o resto em páginas de categoria.",
      "Optional: Google has no per-page link limit. If the menus and footer are hard to use, trim them and group the rest into category pages.",
    ),
    items: perPage(issue, h, h.t("Links na página hoje", "Links on the page today"), (p) => `${p.outlinks ?? p.links.length} links`, "text"),
  }),
  "https-links-to-http": (issue, h) => ({
    howTo: h.t(
      `Troque http:// por https:// nestes links.${h.wp("No WordPress, o plugin Better Search Replace troca todos de uma vez no banco.")}`,
      `Change http:// to https:// in these links.${h.wp("On WordPress, the Better Search Replace plugin replaces them all at once in the database.")}`,
    ),
    items: h
      .pagesOf(issue)
      .flatMap((p) => (p.httpInternalLinks ?? []).slice(0, 8).map((u) => ({ url: p.url, label: h.t("Troque este link", "Replace this link"), kind: "text" as const, code: `${u}\n→ ${u.replace(/^http:/, "https:")}` }))),
  }),
  "links-to-dev-site": (issue, h) => ({
    howTo: h.t("Estes links apontam para o ambiente de teste. Troque pelo endereço do site no ar.", "These links point to the test environment. Replace them with the live site's address."),
    items: h.pagesOf(issue).flatMap((p) =>
      p.links
        .filter((l) => /localhost|127\.0\.0\.1|\.local\b|staging|homolog|\bdev\./i.test(new URL(l.url).hostname))
        .slice(0, 8)
        .map((l) => ({ url: p.url, label: h.t("Link de teste", "Test link"), kind: "text" as const, code: `${l.url}\n→ ${h.crawl.origin}${pathOf(l.url)}` })),
    ),
  }),
  "external-links-all-nofollow": (issue, h) => ({
    howTo: h.t(
      "Tire o nofollow dos links para fontes que você recomenda. Mantenha rel=\"sponsored\" em links pagos e rel=\"ugc\" em comentários.",
      "Remove nofollow from links to sources you recommend. Keep rel=\"sponsored\" on paid links and rel=\"ugc\" on comments.",
    ),
    items: perPage(issue, h, h.t("Exemplo de link editorial", "Editorial link example"), (p) => {
      const l = p.links.find((x) => !x.internal);
      return l ? `<a href="${escapeHtml(l.url)}">${escapeHtml(l.text || l.url)}</a>` : null;
    }),
  }),
  "page-no-outgoing-links-to-sources": (issue, h) => ({
    howTo: h.t(
      "Cite pelo menos 2 fontes confiáveis nos textos longos (órgãos oficiais, estudos, fabricantes), com link.",
      "Cite at least 2 trustworthy sources in long texts (official bodies, studies, manufacturers), with a link.",
    ),
    items: perPage(issue, h, h.t("Modelo de citação", "Citation template"), () =>
      h.t(`<p>Fonte: <a href="https://..." rel="noopener">Nome da fonte (ano)</a></p>`, `<p>Source: <a href="https://..." rel="noopener">Source name (year)</a></p>`),
    ),
  }),

  // ----- endereços -----
  ...Object.fromEntries(
    ["url-too-long", "url-uppercase", "url-underscores", "url-special-chars", "url-double-slash"].map((id) => [
      id,
      ((issue, h) => ({
        howTo: h.t(
          `Só mude endereços que ainda não têm muitos acessos. Para cada um: crie o endereço novo (abaixo) e redirecione o antigo com 301 para não perder visitas. ${h.redirectWhere}`,
          `Only change addresses that don't get much traffic yet. For each one: create the new address (below) and redirect the old one with a 301 so you don't lose visits. ${h.redirectWhere}`,
        ),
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
          return h.redirectItem(u, h.t("Endereço novo + redirecionamento", "New address + redirect"), u, `${h.crawl.origin}${clean}`);
        }),
      })) as ExtraGenerator,
    ]),
  ),
  "url-many-params": (issue, h) => ({
    howTo: h.t(
      "Coloque canonical apontando para a versão sem parâmetros nas páginas com filtros e ordenação.",
      "Add a canonical pointing to the version without parameters on pages with filters and sorting.",
    ),
    items: perPage(issue, h, h.t("Canonical sem parâmetros", "Canonical without parameters"), (p) => `<link rel="canonical" href="${escapeHtml(p.url.split("?")[0])}">`),
  }),
  "url-session-id": (issue, h) => ({
    howTo: h.t(
      "Tire o identificador de sessão da URL (guarde em cookie). Enquanto isso, use canonical sem o parâmetro.",
      "Remove the session identifier from the URL (keep it in a cookie). Meanwhile, use a canonical without the parameter.",
    ),
    items: [
      ...perPage(issue, h, h.t("Canonical sem a sessão", "Canonical without the session"), (p) => `<link rel="canonical" href="${escapeHtml(p.url.split("?")[0])}">`),
      { label: h.t("PHP (php.ini ou .htaccess)", "PHP (php.ini or .htaccess)"), kind: "server", code: "php_flag session.use_trans_sid off\nphp_flag session.use_only_cookies on" },
    ],
  }),
  "frames-used": (_i, h) => ({
    howTo: h.t("Refaça a página sem <frameset>: coloque o conteúdo direto no HTML.", "Rebuild the page without <frameset>: put the content directly in the HTML."),
    items: siteText(
      h.t("Passo a passo", "Step by step"),
      h.t(
        "1. Abra o arquivo de cada frame e copie o conteúdo.\n2. Monte uma página única com cabeçalho, menu e conteúdo.\n3. Redirecione os endereços dos frames para a página nova com 301.",
        "1. Open each frame's file and copy its content.\n2. Build a single page with header, menu and content.\n3. Redirect the frame addresses to the new page with a 301.",
      ),
    ),
  }),

  // ----- canonical, diretivas, hreflang -----
  ...Object.fromEntries(
    ["canonical-relative", "canonical-http", "canonical-to-noindex", "canonical-chain", "canonical-in-body"].map((id) => [
      id,
      ((issue, h) => ({
        howTo: h.t(
          `${h.pasteInHead} Deixe uma única canonical, no <head>, com o endereço completo e https.`,
          `${h.pasteInHead} Keep a single canonical, in the <head>, with the full https address.`,
        ),
        items: perPage(issue, h, h.t("Canonical correta", "Correct canonical"), (p) => `<link rel="canonical" href="${escapeHtml(p.url)}">`),
      })) as ExtraGenerator,
    ]),
  ),
  "nofollow-page": (issue, h) => ({
    howTo: h.t("Troque a meta robots por esta, que deixa o Google seguir os links da página.", "Replace the meta robots with this one, which lets Google follow the page's links."),
    items: perPage(issue, h, "Meta robots", () => `<meta name="robots" content="index, follow">`),
  }),
  "robots-directives-conflict": (issue, h) => ({
    howTo: h.t(
      "Apague as instruções repetidas e deixe uma só (meta robots OU cabeçalho X-Robots-Tag).",
      "Delete the repeated directives and keep just one (meta robots OR the X-Robots-Tag header).",
    ),
    items: perPage(issue, h, h.t("Instrução única", "Single directive"), (p) =>
      /noindex/i.test(`${p.metaRobots} ${p.xRobotsTag}`) ? `<meta name="robots" content="noindex, follow">` : `<meta name="robots" content="index, follow">`,
    ),
  }),
  "noindex-linked-internally": (issue, h) => ({
    howTo: h.t(
      "Se estas páginas devem ficar fora do Google, tire os links delas do menu e do rodapé. Se devem aparecer, troque a meta robots por esta:",
      "If these pages should stay out of Google, remove their links from the menu and footer. If they should appear, replace the meta robots with this one:",
    ),
    items: perPage(issue, h, h.t("Meta robots para indexar", "Meta robots to allow indexing"), () => `<meta name="robots" content="index, follow">`),
  }),
  ...Object.fromEntries(
    ["hreflang-invalid-code", "hreflang-no-self", "hreflang-no-return", "hreflang-no-x-default", "hreflang-broken-target", "hreflang-relative", "hreflang-duplicate-lang", "hreflang-lang-mismatch"].map((id) => [
      id,
      ((issue, h) => ({
        howTo: h.t(
          `${h.pasteInHead} Cada versão de idioma deve ter o MESMO bloco: todas as versões (inclusive ela mesma), com endereço completo, código válido (pt-BR, en-US, es) e um x-default.`,
          `${h.pasteInHead} Each language version must have the SAME block: every version (including itself), with the full address, a valid code (en-US, pt-BR, es) and an x-default.`,
        ),
        items: perPage(issue, h, h.t("Bloco hreflang completo", "Complete hreflang block"), (p) => {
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
          const selfLang = p.lang ? p.lang.replace(/^([a-z]{2})(-[a-z]{2})?$/i, (_m, a: string, b?: string) => `${a.toLowerCase()}${b ? b.toUpperCase() : ""}`) : h.t("pt-BR", "en");
          if (![...entries.values()].includes(p.url)) entries.set(selfLang, p.url);
          if (!entries.has("x-default")) entries.set("x-default", entries.get(selfLang) ?? p.url);
          return [...entries].map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${escapeHtml(u)}">`).join("\n");
        }),
      })) as ExtraGenerator,
    ]),
  ),
  "html-lang-invalid": (_i, h) => ({
    howTo: h.t(
      `Troque a tag <html> por esta, com o código do idioma do conteúdo (troque se o texto for de outro idioma).${h.tip("theme")}`,
      `Replace the <html> tag with this one, using the content's language code (change it if the text is in another language).${h.tip("theme")}`,
    ),
    items: [{ label: h.t("Tag <html> com idioma válido", "<html> tag with a valid language"), kind: "html", code: h.t(`<html lang="pt-BR">`, `<html lang="en">`) }],
  }),

  // ----- conteúdo -----
  "description-same-as-title": (issue, h) => ({
    howTo: h.t(`${h.pasteInHead} Use esta descrição, que complementa o título.`, `${h.pasteInHead} Use this description, which complements the title.`),
    items: perPage(issue, h, h.t("Descrição nova", "New description"), (p) => `<meta name="description" content="${escapeHtml(suggestDescription(p, h.brand, h.lang))}">`),
  }),
  "title-keyword-stuffing": (issue, h) => ({
    howTo: `${h.pasteInHead}`,
    items: perPage(issue, h, h.t("Título sem repetição", "Title without repetition"), (p) => `<title>${escapeHtml(suggestTitle(p, h.brand, h.lang))}</title>`),
  }),
  "h1-too-long": (issue, h) => ({
    howTo: h.t("Encurte o H1 para a ideia principal; o restante pode virar o primeiro parágrafo.", "Shorten the H1 to the main idea; the rest can become the first paragraph."),
    items: perPage(issue, h, h.t("H1 mais curto", "Shorter H1"), (p) => `<h1>${escapeHtml(truncate(pageTopic(p, h.brand), 70))}</h1>`),
  }),
  "h1-duplicate": (issue, h) => ({
    howTo: h.t(
      "Dê a cada página um H1 próprio. Sugestão a partir do endereço e do título de cada uma:",
      "Give each page its own H1. Suggestions based on each page's address and title:",
    ),
    items: perPage(issue, h, h.t("H1 único", "Unique H1"), (p) => `<h1>${escapeHtml(truncate(p.title?.split(/\s+[|–—-]\s+/)[0] || pageTopic(p, h.brand), 70))}</h1>`),
  }),
  "empty-headings": (issue, h) => ({
    howTo: h.t(
      "Apague as tags de título vazias (ex: <h2></h2>) e use margin/padding no CSS para o espaço.",
      "Delete the empty heading tags (e.g. <h2></h2>) and use margin/padding in CSS for spacing.",
    ),
    items: perPage(
      issue,
      h,
      h.t("Estrutura de títulos hoje", "Heading structure today"),
      (p) => list(h.t, p.headings.map((x) => `<h${x.level}>${x.text || h.t("(vazio)", "(empty)")}</h${x.level}>`), 12),
      "text",
    ),
  }),
  "h2-missing": (issue, h) => ({
    howTo: h.t(
      "Divida o texto em 3 a 5 seções e dê um H2 para cada (de preferência em forma de pergunta que o cliente faria).",
      "Split the text into 3 to 5 sections and give each one an H2 (ideally phrased as a question a customer would ask).",
    ),
    items: perPage(issue, h, h.t("Modelo de seções", "Section template"), (p) => {
      const topic = escapeHtml(pageTopic(p, h.brand));
      return h.t(
        `<h2>O que é ${topic}?</h2>\n<h2>Como funciona</h2>\n<h2>Quanto custa</h2>\n<h2>Perguntas frequentes</h2>`,
        `<h2>What is ${topic}?</h2>\n<h2>How it works</h2>\n<h2>How much it costs</h2>\n<h2>Frequently asked questions</h2>`,
      );
    }),
  }),
  "duplicate-content": (issue, h) => ({
    howTo: h.t(
      "Escolha a página principal de cada grupo. Nas cópias, ou reescreva o texto, ou cole a canonical abaixo apontando para a principal.",
      "Pick the main page of each group. On the copies, either rewrite the text or paste the canonical below pointing to the main page.",
    ),
    items: perPage(issue, h, h.t("Canonical para a página principal do grupo", "Canonical to the group's main page"), (p) => {
      const main = h.pagesOf(issue).find((x) => x.textHash === p.textHash);
      return main && main.url !== p.url ? `<link rel="canonical" href="${escapeHtml(main.url)}">` : null;
    }),
  }),
  "near-duplicate-content": (issue, h) => ({
    howTo: h.t(
      "As páginas mudam pouco entre si. Acrescente em cada uma pelo menos 150 palavras próprias: detalhes do produto ou da cidade, fotos reais, depoimentos e perguntas frequentes.",
      "These pages barely differ from each other. Add at least 150 unique words to each one: product or city details, real photos, testimonials and FAQs.",
    ),
    items: perPage(issue, h, h.t("Roteiro de conteúdo próprio", "Unique content outline"), (p) => {
      const topic = escapeHtml(pageTopic(p, h.brand));
      return h.t(
        `<h2>Sobre ${topic}</h2>\n<p>(o que só esta página tem: medidas, região atendida, prazo, preço)</p>\n<h2>Perguntas frequentes</h2>\n<p>(2 perguntas específicas desta página)</p>`,
        `<h2>About ${topic}</h2>\n<p>(what only this page has: sizes, area served, lead time, price)</p>\n<h2>Frequently asked questions</h2>\n<p>(2 questions specific to this page)</p>`,
      );
    }),
  }),
  "lorem-ipsum": (issue, h) => ({
    howTo: h.t("Procure \"lorem ipsum\" no editor do site e troque pelo texto real.", "Search for \"lorem ipsum\" in the site editor and replace it with the real text."),
    items: perPage(issue, h, h.t("Página com texto de exemplo", "Page with placeholder text"), (p) => h.t(`Procure por "lorem ipsum" em ${p.url}`, `Search for "lorem ipsum" on ${p.url}`), "text"),
  }),
  "doctype-missing": (_i, h) => ({
    howTo: h.t(`Coloque esta linha como a PRIMEIRA linha do HTML.${h.tip("theme")}`, `Put this line as the FIRST line of the HTML.${h.tip("theme")}`),
    items: [{ label: h.t("Primeira linha do HTML", "First line of the HTML"), kind: "html", code: "<!DOCTYPE html>" }],
  }),
  "charset-missing": (_i, h) => ({
    howTo: h.t(`Cole como primeira linha dentro do <head>.${h.tip("theme")}`, `Paste it as the first line inside the <head>.${h.tip("theme")}`),
    items: [{ label: h.t("Codificação", "Character encoding"), kind: "html", code: `<meta charset="utf-8">` }],
  }),
  "deprecated-html": (issue, h) => ({
    howTo: h.t("Troque as tags antigas por HTML e CSS atuais:", "Replace the old tags with modern HTML and CSS:"),
    items: [
      ...perPage(issue, h, h.t("Tags obsoletas na página", "Obsolete tags on the page"), (p) => (p.deprecatedTags ?? []).map((t) => `<${t}>`).join(", "), "text").slice(0, 5),
      {
        label: h.t("Equivalentes modernos", "Modern equivalents"),
        kind: "html",
        code: `<!-- <center> -->\n<div style="text-align:center">...</div>\n<!-- <font color="red"> -->\n<span style="color:red">...</span>\n<!-- <marquee>: ${h.t("remova (atrapalha a leitura)", "remove it (it hurts readability)")} -->`,
      },
    ],
  }),
  "article-no-author": (issue, h) => ({
    howTo: h.t(
      `Mostre o autor no topo de cada artigo, com link para uma página sobre ele, e cole a meta no <head>.`,
      `Show the author at the top of each article, with a link to a page about them, and paste the meta tag into the <head>.`,
    ),
    items: perPage(issue, h, h.t("Autor do artigo", "Article author"), () =>
      h.t(
        `<meta name="author" content="Nome do autor">\n<p class="autor">Por <a href="/sobre">Nome do autor</a>, (cargo/experiência)</p>`,
        `<meta name="author" content="Author name">\n<p class="author">By <a href="/about">Author name</a>, (role/experience)</p>`,
      ),
    ),
  }),
  "article-no-date": (issue, h) => ({
    howTo: h.t("Mostre a data no topo do artigo e declare no <head>.", "Show the date at the top of the article and declare it in the <head>."),
    items: perPage(issue, h, h.t("Data do artigo", "Article date"), () =>
      `<meta property="article:published_time" content="2025-01-31">\n<time datetime="2025-01-31">${h.t("31 de janeiro de 2025", "January 31, 2025")}</time>`,
    ),
  }),
  "no-about-page": (_i, h) => ({
    howTo: h.t("Crie a página /sobre com este roteiro e linke no menu e no rodapé.", "Create an /about page with this outline and link to it from the menu and footer."),
    items: [
      {
        label: h.t("Roteiro da página Sobre", "About page outline"),
        kind: "html",
        code: h.t(
          `<h1>Sobre a ${escapeHtml(h.brand)}</h1>\n<p>(quem somos, desde quando, onde atendemos)</p>\n<h2>Nossa equipe</h2>\n<p>(nomes, fotos e experiência)</p>\n<h2>Dados da empresa</h2>\n<p>(razão social, CNPJ, endereço, telefone)</p>`,
          `<h1>About ${escapeHtml(h.brand)}</h1>\n<p>(who we are, since when, where we operate)</p>\n<h2>Our team</h2>\n<p>(names, photos and experience)</p>\n<h2>Company details</h2>\n<p>(legal name, company registration number, address, phone)</p>`,
        ),
      },
    ],
  }),
  "no-contact-page": (_i, h) => ({
    howTo: h.t("Crie a página /contato e linke no menu e no rodapé.", "Create a /contact page and link to it from the menu and footer."),
    items: [
      {
        label: h.t("Bloco de contato", "Contact block"),
        kind: "html",
        code: h.t(
          `<h1>Fale com a ${escapeHtml(h.brand)}</h1>\n<p>WhatsApp: <a href="https://wa.me/55DDDNUMERO">(DDD) 9 0000-0000</a></p>\n<p>E-mail: <a href="mailto:contato@seusite.com.br">contato@seusite.com.br</a></p>\n<p>Endereço: Rua ..., Cidade - UF</p>`,
          `<h1>Contact ${escapeHtml(h.brand)}</h1>\n<p>Phone: <a href="tel:+10000000000">+1 (000) 000-0000</a></p>\n<p>Email: <a href="mailto:hello@yoursite.com">hello@yoursite.com</a></p>\n<p>Address: 123 Main St, City, State</p>`,
        ),
      },
    ],
  }),
  "no-privacy-policy": (_i, h) => ({
    howTo: h.t(
      "Publique a política em /privacidade (pode gerar uma base em geradores gratuitos de política LGPD e revisar) e linke no rodapé de todas as páginas.",
      "Publish the policy at /privacy (you can start from a free privacy policy generator and review it) and link to it in the footer of every page.",
    ),
    items: [
      { label: h.t("Link para o rodapé", "Footer link"), kind: "html", code: h.t(`<a href="/privacidade">Política de Privacidade</a>`, `<a href="/privacy">Privacy Policy</a>`) },
      {
        label: h.t("Itens que a política deve ter", "What the policy must cover"),
        kind: "text",
        code: h.t(
          `Quem é o controlador (${h.brand}, CNPJ, contato), quais dados coleta, para quê, com quem compartilha, por quanto tempo guarda, cookies e como o titular pede acesso ou exclusão (LGPD art. 18).`,
          `Who the data controller is (${h.brand}, company details, contact), what data you collect, why, who you share it with, how long you keep it, cookies, and how people can request access or deletion (GDPR / CCPA rights).`,
        ),
      },
    ],
  }),

  // ----- desempenho -----
  "render-blocking-scripts": (issue, h) => ({
    howTo: h.t(
      "Adicione defer a estes scripts do <head> (eles continuam funcionando, mas não seguram a página). Teste o site depois: se algo parar, tire o defer só desse.",
      "Add defer to these <head> scripts (they keep working but no longer hold up the page). Test the site afterwards: if something breaks, remove defer from that one only.",
    ),
    items: h.pagesOf(issue).flatMap((p) =>
      (p.scripts ?? [])
        .filter((s) => s.inHead && !s.async && !s.defer && !s.module)
        .slice(0, 6)
        .map((s) => ({ url: p.url, label: h.t("Script com defer", "Script with defer"), kind: "html" as const, code: `<script src="${escapeHtml(s.src)}" defer></script>` })),
    ),
  }),
  "too-many-scripts": (issue, h) => ({
    howTo: h.t(
      `Revise a lista e remova o que não usa (pixels antigos, chats, apps ou plugins desativados).${h.wp("No WordPress, plugins como Asset CleanUp desligam scripts por página.")}`,
      `Review the list and remove what you don't use (old pixels, chats, disabled apps or plugins).${h.wp("On WordPress, plugins like Asset CleanUp turn scripts off per page.")}`,
    ),
    items: perPage(issue, h, h.t("Scripts carregados", "Scripts loaded"), (p) => list(h.t, (p.scripts ?? []).map((s) => s.src), 30), "text"),
  }),
  "too-many-stylesheets": (issue, h) => ({
    howTo: h.t(
      "Junte os CSS num arquivo só (plugin de cache com \"combinar CSS\") e remova os de plugins que não usa.",
      "Combine the CSS into a single file (a caching plugin with \"combine CSS\") and remove CSS from plugins you don't use.",
    ),
    items: perPage(issue, h, h.t("CSS carregados", "Stylesheets loaded"), (p) => list(h.t, (p.stylesheets ?? []).map((s) => s.href), 20), "text"),
  }),
  "large-inline-code": (issue, h) => ({
    howTo: h.t(
      "Mova os blocos <script> e <style> grandes para arquivos externos (.js e .css), que ficam em cache.",
      "Move large <script> and <style> blocks into external files (.js and .css), which get cached.",
    ),
    items: perPage(issue, h, h.t("Código embutido hoje", "Inline code today"), (p) => {
      const js = Math.round((p.inlineScriptBytes ?? 0) / 1024);
      const css = Math.round((p.inlineStyleBytes ?? 0) / 1024);
      return h.t(`${js} KB de JavaScript e ${css} KB de CSS dentro do HTML`, `${js} KB of JavaScript and ${css} KB of CSS inside the HTML`);
    }, "text"),
  }),
  "large-dom": (issue, h) => ({
    howTo: h.t(
      `Simplifique a estrutura: use seções mais simples, remova blocos ocultos no celular e pagine listas longas.${h.wp("No WordPress, construtores visuais como Elementor e Divi são a causa mais comum.")}`,
      `Simplify the structure: use simpler sections, remove blocks hidden on mobile and paginate long lists.${h.wp("On WordPress, visual builders like Elementor and Divi are the most common cause.")}`,
    ),
    items: perPage(issue, h, h.t("Elementos na página", "Elements on the page"), (p) => h.t(`${p.domElements} elementos HTML (ideal: até 1.500)`, `${p.domElements} HTML elements (ideal: up to 1,500)`), "text"),
  }),
  "slow-page-download": (issue, h) => ({
    howTo: h.t("Ative cache de página (plugin de cache ou CDN como Cloudflare) e compressão.", "Turn on page caching (a caching plugin or a CDN like Cloudflare) and compression."),
    items: [
      ...perPage(issue, h, h.t("Tempo medido", "Measured time"), (p) => {
        const s = (p.fetch.totalMs / 1000).toFixed(1);
        return h.t(`${s} s para baixar o HTML`, `${s} s to download the HTML`);
      }, "text").slice(0, 5),
      ...COMPRESS_ASSETS(h.t).slice(0, 2),
    ],
  }),
  "too-many-requests": (issue, h) => ({
    howTo: h.t(
      "Reduza o número de arquivos: lazy loading nas imagens, junte CSS/JS e remova widgets que não usa.",
      "Reduce the number of files: lazy-load images, combine CSS/JS and remove widgets you don't use.",
    ),
    items: perPage(issue, h, h.t("Arquivos na página", "Files on the page"), (p) => {
      const imgs = p.images.length;
      const js = (p.scripts ?? []).length;
      const css = (p.stylesheets ?? []).length;
      return h.t(`${imgs} imagens, ${js} scripts, ${css} CSS`, `${imgs} images, ${js} scripts, ${css} CSS`);
    }, "text"),
  }),
  "large-js-file": (issue, h) => ({
    howTo: h.t("Remova bibliotecas não usadas, divida o código por página e ative compressão.", "Remove unused libraries, split the code per page and turn on compression."),
    items: [{ label: h.t("Arquivos pesados", "Heavy files"), kind: "text", code: list(h.t, issueExamples(issue)) }, ...COMPRESS_ASSETS(h.t).slice(0, 2)],
  }),
  "large-css-file": (issue, h) => ({
    howTo: h.t("Remova CSS não usado (tema e plugins) e ative compressão.", "Remove unused CSS (theme and plugins) and turn on compression."),
    items: [{ label: h.t("Arquivos pesados", "Heavy files"), kind: "text", code: list(h.t, issueExamples(issue)) }, ...COMPRESS_ASSETS(h.t).slice(0, 2)],
  }),
  "uncompressed-assets": (_i, h) => ({
    howTo: h.t("Ative a compressão para JS e CSS. Use só a opção do seu servidor.", "Turn on compression for JS and CSS. Use only the option for your server."),
    items: COMPRESS_ASSETS(h.t),
  }),
  "no-browser-cache": (_i, h) => ({
    howTo: h.t("Ative cache longo para arquivos estáticos. Use só a opção do seu servidor.", "Turn on long caching for static files. Use only the option for your server."),
    items: CACHE_ASSETS(h.t),
  }),
  "broken-js-css": (issue, h) => ({
    howTo: h.t(
      "Estes arquivos não existem mais. Corrija o endereço no tema/plugin ou remova a referência.",
      "These files no longer exist. Fix the address in the theme/plugin or remove the reference.",
    ),
    items: [{ label: h.t("Arquivos com erro", "Files with errors"), kind: "text", code: list(h.t, issueExamples(issue)) }],
  }),

  // ----- imagens -----
  "img-broken": (issue, h) => ({
    howTo: h.t(
      "Suba a imagem de novo (no mesmo endereço) ou troque o src pela imagem certa. Se a imagem não é mais necessária, remova a tag.",
      "Upload the image again (at the same address) or change the src to the right image. If the image is no longer needed, remove the tag.",
    ),
    items: [{ label: h.t("Imagens quebradas", "Broken images"), kind: "text", code: list(h.t, issueExamples(issue)) }],
  }),
  "img-too-heavy": (issue, h) => ({
    howTo: h.t(
      `Comprima e redimensione estas imagens. Grátis: squoosh.app (escolha WebP, qualidade 75).${h.wp("No WordPress, Smush, ShortPixel ou Imagify fazem em todas de uma vez.")}`,
      `Compress and resize these images. Free: squoosh.app (choose WebP, quality 75).${h.wp("On WordPress, Smush, ShortPixel or Imagify do it for all images at once.")}`,
    ),
    items: [{ label: h.t("Imagens pesadas", "Heavy images"), kind: "text", code: list(h.t, issueExamples(issue)) }],
  }),
  "img-legacy-format": (issue, h) => ({
    howTo: h.t(
      `Converta para WebP (squoosh.app) e use <picture> para manter uma reserva:${h.wp("(no WordPress, os plugins WebP Express ou Imagify convertem todas de uma vez)")}`,
      `Convert to WebP (squoosh.app) and use <picture> to keep a fallback:${h.wp("(on WordPress, the WebP Express or Imagify plugins convert them all at once)")}`,
    ),
    items: (() => {
      const src = issueExamples(issue).map((e) => e.replace(/ \(.*\)$/, ""))[0] ?? h.pagesOf(issue)[0]?.images.find((i) => /\.(jpe?g|png)/i.test(i.src))?.src;
      return src
        ? [
            {
              label: h.t("Imagem em WebP com reserva", "WebP image with fallback"),
              kind: "html" as const,
              code: `<picture>\n  <source srcset="${escapeHtml(src.replace(/\.(jpe?g|png|gif)(\?.*)?$/i, ".webp"))}" type="image/webp">\n  <img src="${escapeHtml(src)}" alt="..." width="..." height="...">\n</picture>`,
            },
          ]
        : siteText(h.t("Como converter", "How to convert"), h.t("squoosh.app > arraste a imagem > WebP > qualidade 75 > baixar.", "squoosh.app > drag the image in > WebP > quality 75 > download."));
    })(),
  }),
  "img-no-dimensions": (issue, h) => ({
    howTo: h.t(
      "Coloque width e height (o tamanho original da imagem) em cada <img>. O CSS max-width:100%; height:auto mantém responsivo.",
      "Add width and height (the image's original size) to every <img>. The CSS max-width:100%; height:auto keeps it responsive.",
    ),
    items: h.pagesOf(issue).flatMap((p) =>
      p.images
        .filter((i) => i.hasDimensions === false && !i.src.startsWith("data:"))
        .slice(0, 4)
        .map((i) => ({
          url: p.url,
          label: h.t("Imagem com tamanho", "Image with dimensions"),
          kind: "html" as const,
          code: `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(i.alt ?? "")}" width="${h.t("LARGURA", "WIDTH")}" height="${h.t("ALTURA", "HEIGHT")}">`,
        })),
    ),
  }),
  "img-first-lazy": (issue, h) => ({
    howTo: h.t(
      "Na imagem principal do topo da página, tire loading=\"lazy\" e coloque fetchpriority=\"high\":",
      "On the main image at the top of the page, remove loading=\"lazy\" and add fetchpriority=\"high\":",
    ),
    items: perPage(issue, h, h.t("Imagem principal", "Main image"), (p) => {
      const i = lazyHeroImage(p);
      return i ? `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(i.alt ?? "")}" fetchpriority="high">` : null;
    }),
  }),
  "img-not-responsive": (issue, h) => ({
    howTo: h.t(
      `Gere 2 ou 3 tamanhos de cada imagem e use srcset.${h.wp("No WordPress, imagens inseridas pelo editor já fazem isso; o problema costuma vir de imagens coladas no tema ou no page builder.")}`,
      `Generate 2 or 3 sizes of each image and use srcset.${h.wp("On WordPress, images inserted through the editor already do this; the problem usually comes from images placed in the theme or page builder.")}`,
    ),
    items: perPage(issue, h, h.t("Imagem com srcset", "Image with srcset"), (p) => {
      const i = p.images.find((x) => /\.(jpe?g|png|gif)/i.test(x.src));
      if (!i) return null;
      const base = i.src.replace(/\.(jpe?g|png|gif)(\?.*)?$/i, "");
      return `<img src="${escapeHtml(i.src)}"\n  srcset="${escapeHtml(base)}-480.webp 480w, ${escapeHtml(base)}-960.webp 960w, ${escapeHtml(base)}-1600.webp 1600w"\n  sizes="(max-width: 600px) 100vw, 50vw" alt="${escapeHtml(i.alt ?? "")}">`;
    }),
  }),
  "img-alt-too-long": (issue, h) => ({
    howTo: h.t("Encurte o alt para uma frase que descreva a imagem.", "Shorten the alt to one sentence that describes the image."),
    items: h.pagesOf(issue).flatMap((p) =>
      p.images
        .filter((i) => (i.alt?.length ?? 0) > 125)
        .slice(0, 5)
        .map((i) => ({ url: p.url, label: h.t("Alt mais curto", "Shorter alt"), kind: "html" as const, code: `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(truncate(i.alt!, 110))}">` })),
    ),
  }),
  "img-alt-filename": (issue, h) => ({
    howTo: h.t(
      "Troque o nome do arquivo por uma descrição do que aparece. Sugestão (confira com a imagem):",
      "Replace the file name with a description of what is shown. Suggestion (check it against the image):",
    ),
    items: h.pagesOf(issue).flatMap((p) =>
      p.images
        .filter((i) => !!i.alt && /(\.(jpe?g|png|webp|gif|svg)$)|^(img|dsc|image|foto|photo)[-_ ]?\d+/i.test(i.alt.trim()))
        .slice(0, 5)
        .map((i) => ({ url: p.url, label: h.t("Alt descritivo", "Descriptive alt"), kind: "html" as const, code: `<img src="${escapeHtml(i.src)}" alt="${escapeHtml(altFromSrc(i.src, pageTopic(p, h.brand)))}">` })),
    ),
  }),
  "img-empty-src": (issue, h) => ({
    howTo: h.t("Preencha o src ou apague a tag <img> vazia.", "Fill in the src or delete the empty <img> tag."),
    items: perPage(issue, h, h.t("Imagens sem src", "Images without src"), (p) => {
      const n = p.images.filter((i) => i.emptySrc ?? !i.src.trim()).length;
      return h.t(`${plural(n, "tag <img>", "tags <img>")} com src vazio`, `${plural(n, "<img> tag", "<img> tags")} with an empty src`);
    }, "text"),
  }),

  // ----- redes sociais -----
  ...Object.fromEntries(
    ["og-title-missing", "og-description-missing", "og-image-missing", "og-image-relative", "og-url-mismatch", "og-type-missing", "twitter-card-missing"].map((id) => [
      id,
      ((issue, h) => ({
        howTo: h.t(
          `${h.pasteIn("social")} Mantivemos as tags que a página já tem e completamos as que faltam. Onde aparece ${OG_IMAGE_PLACEHOLDER.pt}, coloque o endereço de uma imagem real de 1200x630 px. Teste a prévia em developers.facebook.com/tools/debug.`,
          `${h.pasteIn("social")} We kept the tags the page already has and filled in the missing ones. Where you see ${OG_IMAGE_PLACEHOLDER.en}, put the address of a real 1200x630 px image. Test the preview at developers.facebook.com/tools/debug.`,
        ),
        items: perPage(issue, h, h.t("Tags de compartilhamento (Open Graph + Twitter)", "Sharing tags (Open Graph + Twitter)"), (p) => ogBlock(p, h)),
      })) as ExtraGenerator,
    ]),
  ),
  "favicon-missing": (_i, h) => ({
    howTo: h.t(
      "Crie o ícone (realfavicongenerator.net gera todos os tamanhos a partir do logo), salve na raiz do site e cole no <head> de todas as páginas.",
      "Create the icon (realfavicongenerator.net generates every size from your logo), save it in the site root and paste this into the <head> of every page.",
    ),
    items: [{ url: `${h.crawl.origin}/`, label: "Favicon", kind: "html", code: `<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">` }],
  }),

  // ----- acessibilidade -----
  "a11y-link-no-text": (issue, h) => ({
    howTo: h.t("Dê um nome a cada link de ícone com aria-label:", "Give each icon link a name with aria-label:"),
    items: h.pagesOf(issue).flatMap((p) =>
      (p.emptyLinks ?? []).slice(0, 6).map((u) => {
        const t = h.byUrl.get(u);
        const name = t ? pageTopic(t, h.brand) : /instagram|facebook|linkedin|youtube|whatsapp|wa\.me|tiktok/i.exec(u)?.[0] ?? h.t("Descreva o destino", "Describe the destination");
        return { url: p.url, label: h.t("Link com nome", "Link with a name"), kind: "html" as const, code: `<a href="${escapeHtml(u)}" aria-label="${escapeHtml(name.replace(/^wa\.me$/i, "WhatsApp"))}">` };
      }),
    ),
  }),
  "a11y-button-no-text": (issue, h) => ({
    howTo: h.t("Adicione aria-label nos botões só de ícone. Exemplos comuns:", "Add aria-label to icon-only buttons. Common examples:"),
    items: perPage(issue, h, h.t("Botões com nome", "Buttons with a name"), (p) =>
      h.t(
        `${plural(p.buttonsWithoutText ?? 0, "botão", "botões")} sem nome. Exemplos:\n<button aria-label="Abrir menu">…</button>\n<button aria-label="Buscar">…</button>\n<button aria-label="Fechar">…</button>`,
        `${plural(p.buttonsWithoutText ?? 0, "button", "buttons")} without a name. Examples:\n<button aria-label="Open menu">…</button>\n<button aria-label="Search">…</button>\n<button aria-label="Close">…</button>`,
      ),
    "html"),
  }),
  "a11y-input-no-label": (issue, h) => ({
    howTo: h.t("Ligue cada campo a um rótulo visível:", "Connect each field to a visible label:"),
    items: perPage(issue, h, h.t("Campo com rótulo", "Field with label"), (p) =>
      h.t(
        `<!-- ${plural(p.inputsWithoutLabel ?? 0, "campo", "campos")} sem rótulo nesta página -->\n<label for="email">E-mail</label>\n<input id="email" name="email" type="email" autocomplete="email">`,
        `<!-- ${plural(p.inputsWithoutLabel ?? 0, "field", "fields")} without a label on this page -->\n<label for="email">Email</label>\n<input id="email" name="email" type="email" autocomplete="email">`,
      ),
    ),
  }),
  "a11y-iframe-no-title": (issue, h) => ({
    howTo: h.t("Adicione title em cada iframe dizendo o que ele mostra.", "Add a title to each iframe saying what it shows."),
    items: perPage(issue, h, h.t("Iframe com título", "Iframe with title"), () =>
      h.t(`<iframe src="..." title="Vídeo: (assunto do vídeo)"></iframe>`, `<iframe src="..." title="Video: (video topic)"></iframe>`),
    ),
  }),
  "a11y-positive-tabindex": (issue, h) => ({
    howTo: h.t(
      "Troque tabindex=\"1\", \"2\"... por tabindex=\"0\" e ajuste a ordem no próprio HTML.",
      "Change tabindex=\"1\", \"2\"... to tabindex=\"0\" and fix the order in the HTML itself.",
    ),
    items: perPage(issue, h, h.t("Elementos com tabindex positivo", "Elements with positive tabindex"), (p) =>
      h.t(`${p.positiveTabindex} elemento(s). Troque por tabindex="0".`, `${p.positiveTabindex} element(s). Change to tabindex="0".`),
    "text"),
  }),
  "a11y-duplicate-ids": (issue, h) => ({
    howTo: h.t("Renomeie os ids repetidos para que cada um seja único.", "Rename the repeated ids so each one is unique."),
    items: perPage(issue, h, h.t("IDs repetidos", "Repeated IDs"), (p) => (p.duplicateIds ?? []).map((id) => `id="${id}"`).join(", "), "text"),
  }),
  "a11y-no-main": (issue, h) => ({
    howTo: h.t(
      "No template, envolva o conteúdo principal (entre o cabeçalho e o rodapé) com <main>.",
      "In the template, wrap the main content (between the header and the footer) in <main>.",
    ),
    items: perPage(issue, h, h.t("Estrutura", "Structure"), () =>
      `<header>…</header>\n<main>\n  ${h.t("(conteúdo da página)", "(page content)")}\n</main>\n<footer>…</footer>`,
    ).slice(0, 1),
  }),

  // ----- segurança -----
  "http-not-redirected": (_i, h) => ({
    howTo: h.t("Mande todo acesso http:// para https://. Use só a opção do seu servidor.", "Send all http:// traffic to https://. Use only the option for your server."),
    items: HTTPS_REDIRECT(h.t),
  }),
  "cert-invalid": (issue, h) => ({
    howTo: h.t(
      "No painel da hospedagem, procure \"SSL\" ou \"Let's Encrypt\" e reinstale o certificado para o domínio (com e sem www). Na Cloudflare, use SSL/TLS > Full (strict).",
      "In your hosting dashboard, look for \"SSL\" or \"Let's Encrypt\" and reinstall the certificate for the domain (with and without www). On Cloudflare, use SSL/TLS > Full (strict).",
    ),
    items: siteText(h.t("Erro informado pelo navegador", "Error reported by the browser"), issue.description),
  }),
  "cert-expiring": (_i, h) => ({
    howTo: h.t("Renove agora e ative a renovação automática.", "Renew it now and turn on automatic renewal."),
    items: siteText(
      h.t("Onde renovar", "Where to renew"),
      h.t(
        "Hospedagem comum: painel > SSL/TLS > Let's Encrypt > Renovar (marque renovação automática).\nServidor próprio: sudo certbot renew && sudo systemctl reload nginx\nVercel/Netlify/Cloudflare: a renovação é automática; confira se o domínio aponta para eles.",
        "Shared hosting: dashboard > SSL/TLS > Let's Encrypt > Renew (enable automatic renewal).\nYour own server: sudo certbot renew && sudo systemctl reload nginx\nVercel/Netlify/Cloudflare: renewal is automatic; check that the domain points to them.",
      ),
    ),
  }),
  "old-tls": (_i, h) => ({
    howTo: h.t("Desligue TLS 1.0/1.1 e ligue TLS 1.2/1.3.", "Turn off TLS 1.0/1.1 and turn on TLS 1.2/1.3."),
    items: [
      { label: "Nginx", kind: "server", code: "ssl_protocols TLSv1.2 TLSv1.3;" },
      { label: "Apache", kind: "server", code: "SSLProtocol -all +TLSv1.2 +TLSv1.3" },
      { label: "Cloudflare", kind: "text", code: "SSL/TLS > Edge Certificates > Minimum TLS Version: TLS 1.2" },
    ],
  }),
  "hsts-weak": (_i, h) => ({ howTo: h.t("Aumente o HSTS para 1 ano.", "Raise HSTS to 1 year."), items: headerItems(h.t, [["Strict-Transport-Security", "max-age=31536000; includeSubDomains"]]) }),
  "no-x-content-type-options": (_i, h) => ({ howTo: h.t(SEND_HEADER.pt, SEND_HEADER.en), items: headerItems(h.t, [["X-Content-Type-Options", "nosniff"]]) }),
  "no-clickjacking-protection": (_i, h) => ({ howTo: h.t(SEND_HEADER.pt, SEND_HEADER.en), items: headerItems(h.t, [["X-Frame-Options", "SAMEORIGIN"]]) }),
  "no-csp": (_i, h) => ({
    howTo: h.t(
      "Comece em modo de teste (Report-Only): nada é bloqueado, e você vê no console o que seria. Depois troque para Content-Security-Policy.",
      "Start in test mode (Report-Only): nothing is blocked, and the console shows what would be. Then switch to Content-Security-Policy.",
    ),
    items: headerItems(h.t, [["Content-Security-Policy-Report-Only", "default-src 'self' https:; img-src 'self' https: data:; script-src 'self' 'unsafe-inline' https:; style-src 'self' 'unsafe-inline' https:; frame-ancestors 'self'"]]),
  }),
  "no-referrer-policy": (_i, h) => ({
    howTo: h.t(
      `Opcional: sem o cabeçalho, os navegadores já usam strict-origin-when-cross-origin. Para deixar explícito: ${SEND_HEADER.pt}`,
      `Optional: without the header, browsers already use strict-origin-when-cross-origin. To make it explicit: ${SEND_HEADER.en}`,
    ), items: headerItems(h.t, [["Referrer-Policy", "strict-origin-when-cross-origin"]]) }),
  "server-version-exposed": (_i, h) => ({
    howTo: h.t("Esconda a versão do software do servidor.", "Hide the server software version."),
    items: [
      { label: "PHP (php.ini)", kind: "server", code: "expose_php = Off" },
      { label: h.t("Nginx (bloco http)", "Nginx (http block)"), kind: "server", code: "server_tokens off;" },
      { label: h.t("Apache (configuração principal)", "Apache (main configuration)"), kind: "server", code: "ServerTokens Prod\nServerSignature Off\nHeader unset X-Powered-By" },
    ],
  }),
  "insecure-cookies": (_i, h) => ({
    howTo: h.t("Marque os cookies como seguros (Secure, HttpOnly e SameSite). Use só a opção do seu servidor.", "Mark cookies as secure (Secure, HttpOnly and SameSite). Use only the option for your server."),
    items: [
      { label: h.t("PHP (php.ini ou .htaccess)", "PHP (php.ini or .htaccess)"), kind: "server", code: "session.cookie_secure = 1\nsession.cookie_httponly = 1\nsession.cookie_samesite = \"Lax\"" },
      { label: "Apache (.htaccess)", kind: "server", code: "Header edit Set-Cookie ^(.*)$ \"$1; Secure; HttpOnly; SameSite=Lax\"" },
    ],
  }),
  "password-over-http": (_i, h) => ({ howTo: h.t("Ative HTTPS no site e redirecione tudo para https.", "Turn on HTTPS for the site and redirect everything to https."), items: HTTPS_REDIRECT(h.t) }),
  "form-insecure-action": (issue, h) => ({
    howTo: h.t("Troque o endereço de envio do formulário para https.", "Change the form's submit address to https."),
    items: perPage(issue, h, h.t("Formulário seguro", "Secure form"), (p) => {
      const m = p.fetch.body.match(/<form[^>]*action=["'](http:\/\/[^"']+)/i)?.[1];
      return m ? `<form action="${escapeHtml(m.replace(/^http:/, "https:"))}" method="post">` : null;
    }),
  }),
  "unsafe-target-blank": (issue, h) => ({
    howTo: h.t(
      "Opcional: navegadores atuais já aplicam noopener sozinhos em target=\"_blank\". Para cobrir navegadores antigos, adicione rel=\"noopener\" aos links que abrem em nova aba:",
      "Optional: current browsers already apply noopener to target=\"_blank\" on their own. To cover old browsers, add rel=\"noopener\" to links that open in a new tab:",
    ),
    items: perPage(issue, h, h.t("Link seguro", "Safe link"), (p) => {
      const l = p.links.find((x) => !x.internal);
      return `<a href="${escapeHtml(l?.url ?? "https://...")}" target="_blank" rel="noopener">`;
    }).slice(0, 5),
  }),

  // ----- celular -----
  "plugins-used": (issue, h) => ({
    howTo: h.t(
      "Troque <object>/<embed> por HTML5. Vídeo: use <video> ou o iframe do YouTube. PDF: use um link.",
      "Replace <object>/<embed> with HTML5. Video: use <video> or the YouTube iframe. PDF: use a link.",
    ),
    items: perPage(issue, h, h.t("Exemplo em HTML5", "HTML5 example"), () => `<video src="/video.mp4" controls width="640" height="360"></video>`).slice(0, 3),
  }),

  // ----- dados estruturados -----
  "schema-no-context": (issue, h) => ({
    howTo: h.t("Comece cada bloco JSON-LD com o @context:", "Start every JSON-LD block with @context:"),
    items: perPage(issue, h, h.t("Início do bloco JSON-LD", "Start of the JSON-LD block"), () => `<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "...",\n  ...\n}\n</script>`).slice(0, 3),
  }),
  ...Object.fromEntries(SCHEMA_RULES.map((r) => [`schema-${r.id}-incomplete`, schemaRuleFix])),
  "schema-invalid-date": (issue, h) => ({
    howTo: h.t("Troque as datas para o formato AAAA-MM-DD:", "Change the dates to the YYYY-MM-DD format:"),
    items: perPage(issue, h, h.t("Datas no formato certo", "Dates in the right format"), (p) => {
      const bad = (p.schema ?? []).flatMap((n) => Object.entries(n.props).filter(([k, v]) => /date|Date|validThrough/.test(k) && typeof v === "string" && !/^\d{4}-\d{2}-\d{2}/.test(v)));
      return bad.length
        ? bad
            .slice(0, 5)
            .map(([k, v]) => {
              const m = String(v).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
              // em português a data vem como dia/mês/ano; em inglês, como mês/dia/ano
              const [day, month] = h.lang === "en" && m ? [m[2], m[1]] : [m?.[1], m?.[2]];
              return `"${k}": "${m ? `${m[3]}-${month!.padStart(2, "0")}-${day!.padStart(2, "0")}` : h.t("AAAA-MM-DD", "YYYY-MM-DD")}"   (${h.t("hoje", "currently")}: "${v}")`;
            })
            .join("\n")
        : null;
    }, "text"),
  }),
  "schema-rating-out-of-range": (issue, h) => ({
    howTo: h.t("Informe a escala da nota junto com o valor:", "Declare the rating scale together with the value:"),
    items: perPage(issue, h, h.t("Nota com escala", "Rating with scale"), () => `"aggregateRating": {\n  "@type": "AggregateRating",\n  "ratingValue": "4.8",\n  "bestRating": "5",\n  "worstRating": "1",\n  "ratingCount": "120"\n}`, "text").slice(0, 3),
  }),
  "schema-breadcrumbs-missing": (issue, h) => ({
    howTo: h.t(
      `${h.pasteInHead} Montamos o caminho de cada página a partir do endereço; ajuste os nomes se quiser.`,
      `${h.pasteInHead} We built each page's trail from its address; adjust the names if you like.`,
    ),
    items: perPage(issue, h, "BreadcrumbList", (p) => breadcrumbJsonLd(p, h)),
  }),
  "schema-article-missing": (issue, h) => ({
    howTo: h.t(`${h.pasteInHead} Troque autor e datas pelos reais.`, `${h.pasteInHead} Replace the author and dates with the real ones.`),
    items: perPage(issue, h, h.t("Schema BlogPosting", "BlogPosting schema"), (p) => articleJsonLd(p, h)),
  }),
  "schema-product-missing": (issue, h) => ({
    howTo: h.t(
      `${h.pasteInHead} Confira o preço e a disponibilidade. Em lojas (Shopify, Nuvemshop, WooCommerce), o tema ou um app costuma gerar isso: atualize o tema ou ative o app de SEO.`,
      `${h.pasteInHead} Check the price and availability. In online stores (Shopify, WooCommerce, BigCommerce), the theme or an app usually generates this: update the theme or turn on the SEO app.`,
    ),
    items: perPage(issue, h, h.t("Schema Product", "Product schema"), (p) => productJsonLd(p, h)),
  }),
  "schema-deprecated": (issue, h) => ({
    howTo: h.t(
      "Nada a corrigir com urgência: o código pode ficar. Se quiser enxugar, remova os blocos HowTo. FAQ só aparece no Google para sites de governo e saúde.",
      "Nothing urgent to fix: the code can stay. If you want to trim it, remove the HowTo blocks. FAQ rich results only show on Google for government and health sites.",
    ),
    items: perPage(issue, h, h.t("Tipos encontrados", "Types found"), (p) => (p.schema ?? []).filter((n) => /^(HowTo|FAQPage)$/.test(n.type)).map((n) => n.type).join(", "), "text").slice(0, 3),
  }),
  "schema-org-no-sameas": (_i, h) => ({
    howTo: h.t(
      "Substitua o bloco Organization da home por este (já com as redes sociais que achamos linkadas no site).",
      "Replace the home page's Organization block with this one (it already includes the social profiles we found linked on the site).",
    ),
    items: [{ url: `${h.crawl.origin}/`, label: h.t("Organization com sameAs", "Organization with sameAs"), kind: "html", code: h.organizationJsonLd() }],
  }),
  "schema-org-no-logo": (_i, h) => ({
    howTo: h.t("Substitua o bloco Organization da home por este, com o logo.", "Replace the home page's Organization block with this one, which includes the logo."),
    items: [{ url: `${h.crawl.origin}/`, label: h.t("Organization com logo", "Organization with logo"), kind: "html", code: h.organizationJsonLd() }],
  }),

  // ----- busca com IA -----
  "ai-search-bots-blocked": (_i, h) => ({
    howTo: h.t(
      "Troque o robots.txt por este: ele libera os robôs de busca das IAs e mantém as suas regras atuais.",
      "Replace robots.txt with this one: it allows AI search crawlers and keeps your current rules.",
    ),
    items: [{ label: "robots.txt", kind: "file", code: robotsWithAiBots(h) }],
  }),
  "ai-training-bots-blocked": (_i, h) => ({
    howTo: h.t(
      "Se quiser permitir o uso do conteúdo no treino de modelos, apague estes grupos do robots.txt. Isso não muda se o site aparece nas respostas com busca. Se o bloqueio é intencional, ignore.",
      "If you want to allow your content to be used to train models, delete these groups from robots.txt. This doesn't change whether the site appears in answers that use search. If the block is intentional, ignore this.",
    ),
    items: [
      {
        label: h.t("Grupos de bloqueio hoje", "Blocking groups today"),
        kind: "text",
        code: list(
          h.t,
          h.crawl.robots.body
            .split(/\n(?=user-agent)/i)
            .filter((g) => /gptbot|claudebot|google-extended|ccbot|applebot-extended|bytespider|meta-externalagent/i.test(g))
            .map((g) => g.trim()),
        ),
      },
    ],
  }),
  "llms-txt-missing": (_i, h) => ({
    howTo: h.t(
      "Salve este arquivo como llms.txt na raiz do site (mesmo lugar do robots.txt). Revise a descrição e a lista de páginas.",
      "Save this file as llms.txt in the site root (same place as robots.txt). Review the description and the list of pages.",
    ),
    items: [{ label: h.t("llms.txt pronto", "Ready-made llms.txt"), kind: "file", code: llmsTxt(h) }],
  }),
  "llms-txt-invalid": (_i, h) => ({
    howTo: h.t("Troque o conteúdo do /llms.txt por este, no formato padrão.", "Replace the content of /llms.txt with this one, in the standard format."),
    items: [{ label: h.t("llms.txt no formato padrão", "llms.txt in the standard format"), kind: "file", code: llmsTxt(h) }],
  }),
  "llms-txt-broken-links": (issue, h) => ({
    howTo: h.t(
      "Abra o /llms.txt e, para cada link abaixo, troque pelo endereço certo da página ou apague a linha. Página com noindex não deve estar no arquivo.",
      "Open /llms.txt and, for each link below, replace it with the page's correct address or delete the line. A noindex page shouldn't be in the file.",
    ),
    items: siteText(
      h.t("Links para corrigir ou remover", "Links to fix or remove"),
      (h.crawl.probes?.llmsTxtLinks ?? [])
        .filter((l) => issue.affectedUrls.includes(l.url))
        .map((l) => `${l.url}  ${l.status >= 400 ? `(${l.status})` : "(noindex)"}`)
        .join("\n") || issue.affectedUrls.join("\n"),
    ),
  }),
  "ai-question-unanswered": (issue, h) => ({
    howTo: h.t(
      "Logo abaixo de cada pergunta, escreva a resposta direta (2 a 4 frases) antes de qualquer detalhe, imagem ou botão:",
      "Right below each question, write the direct answer (2 to 4 sentences) before any detail, image or button:",
    ),
    items: perPage(issue, h, h.t("Perguntas sem resposta logo abaixo", "Questions without an answer right below"), (p) => {
      const qs = p.unansweredQuestions ?? [];
      if (!qs.length) return null;
      const answer = h.t("(resposta direta em 2 a 4 frases, 40 a 60 palavras)", "(direct answer in 2 to 4 sentences, 40 to 60 words)");
      return qs.slice(0, 5).map((q) => `<h2>${escapeHtml(q)}</h2>\n<p>${answer}</p>`).join("\n\n");
    }).slice(0, 5),
  }),
  "ai-nosnippet": (issue, h) => ({
    howTo: h.t(
      "Troque a meta robots por esta. Para esconder só um trecho, use <div data-nosnippet>…</div> nele.",
      "Replace the meta robots with this one. To hide just one passage, wrap it in <div data-nosnippet>…</div>.",
    ),
    items: perPage(issue, h, h.t("Meta robots sem nosnippet", "Meta robots without nosnippet"), (p) =>
      `<meta name="robots" content="${escapeHtml((p.metaRobots ?? "index, follow").replace(/,?\s*(nosnippet|max-snippet\s*:\s*0)/gi, "").replace(/^,\s*/, "") || "index, follow")}">`,
    ),
  }),
  "ai-js-dependent": (_i, h) => ({
    howTo: h.t("O conteúdo precisa vir pronto no HTML. Escolha a opção do seu site:", "The content needs to arrive ready in the HTML. Pick the option for your site:"),
    items: [
      {
        label: "Next.js",
        kind: "text",
        code: h.t(
          "Use Server Components (padrão no App Router) ou getStaticProps/getServerSideProps. Evite buscar o conteúdo principal com useEffect.",
          "Use Server Components (the default in the App Router) or getStaticProps/getServerSideProps. Avoid fetching the main content with useEffect.",
        ),
      },
      {
        label: "React/Vue/Angular (SPA)",
        kind: "text",
        code: h.t(
          "Migre para um framework com SSR/SSG (Next.js, Nuxt, Angular Universal) ou use pré-renderização (prerender.io, Rendertron) para robôs.",
          "Move to a framework with SSR/SSG (Next.js, Nuxt, Angular Universal) or use prerendering (prerender.io, Rendertron) for crawlers.",
        ),
      },
      {
        label: h.t("Lovable, Bolt, v0 e similares", "Lovable, Bolt, v0 and similar"),
        kind: "text",
        code: h.t(
          "Peça: \"converta o projeto para renderizar no servidor (SSR/SSG) para SEO, mantendo o visual\".",
          "Ask: \"convert the project to render on the server (SSR/SSG) for SEO, keeping the design\".",
        ),
      },
      {
        label: h.t("Como conferir", "How to check"),
        kind: "text",
        code: h.t(
          `Abra view-source:${h.crawl.origin}/ e procure um texto da página. Se não achar, o robô também não acha.`,
          `Open view-source:${h.crawl.origin}/ and search for some text from the page. If you can't find it, neither can the crawler.`,
        ),
      },
    ],
  }),
  "ai-long-blocks": (issue, h) => ({
    howTo: h.t(
      "Quebre os blocos longos em seções com uma pergunta como subtítulo e a resposta logo abaixo:",
      "Break long blocks into sections with a question as the subheading and the answer right below:",
    ),
    items: perPage(issue, h, h.t("Modelo pergunta e resposta", "Question and answer template"), (p) => {
      const topic = escapeHtml(pageTopic(p, h.brand));
      return h.t(
        `<h2>${topic}: como funciona?</h2>\n<p>(resposta direta em 2 a 4 frases)</p>\n<h3>Quanto tempo leva?</h3>\n<p>(resposta curta)</p>`,
        `<h2>${topic}: how does it work?</h2>\n<p>(direct answer in 2 to 4 sentences)</p>\n<h3>How long does it take?</h3>\n<p>(short answer)</p>`,
      );
    }).slice(0, 5),
  }),
  "ai-outdated-content": (issue, h) => ({
    howTo: h.t(
      "Revise os dados do artigo, acrescente o que mudou e atualize a data de modificação:",
      "Review the article's facts, add what has changed and update the modified date:",
    ),
    items: perPage(issue, h, h.t("Data de atualização", "Update date"), (p) => {
      const iso = new Date().toISOString().slice(0, 10);
      const last = (p.modifiedTime ?? p.publishedTime ?? "?").slice(0, 10);
      return h.t(
        `<meta property="article:modified_time" content="${iso}">\n<p>Atualizado em ${new Date().toLocaleDateString("pt-BR")}</p>\n(última data hoje: ${last})`,
        `<meta property="article:modified_time" content="${iso}">\n<p>Updated on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>\n(current last date: ${last})`,
      );
    }),
  }),
  "ai-no-entity-schema": (_i, h) => ({
    howTo: h.t("Cole no <head> da página inicial. Complete com logo e redes sociais se faltar.", "Paste into the <head> of the home page. Add the logo and social profiles if missing."),
    items: [{ url: `${h.crawl.origin}/`, label: "Organization + WebSite", kind: "html", code: h.organizationJsonLd() }],
  }),
  "ai-thin-indexable": (_i, h) => ({
    howTo: h.t(
      "Escreva conteúdo que responda às perguntas dos clientes. Comece pelas páginas de serviço/produto mais importantes:",
      "Write content that answers your customers' questions. Start with the most important service/product pages:",
    ),
    items: [
      {
        label: h.t("Páginas com menos de 300 palavras", "Pages with fewer than 300 words"),
        kind: "text",
        code: list(h.t, h.htmlPages.filter((p) => p.wordCount < 300).map((p) => `${p.url} (${p.wordCount} ${h.t("palavras", "words")})`), 12),
      },
    ],
  }),

  // ----- checks antigos que ainda não tinham correção -----
  "page-5xx": (issue, h) => ({
    howTo: h.t(
      "O servidor falhou nestas páginas. Abra o log de erros da hospedagem (cPanel > Erros, ou o painel da Vercel > Logs) no horário do teste e corrija a causa. Causas comuns: plugin com erro, falta de memória do PHP, banco de dados fora.",
      "The server failed on these pages. Open your hosting error log (cPanel > Errors, or the Vercel dashboard > Logs) at the time of the test and fix the cause. Common causes: a broken plugin, PHP running out of memory, database down.",
    ),
    items: [
      { label: h.t("Páginas com erro 5xx", "Pages with 5xx errors"), kind: "text", code: list(h.t, issue.affectedUrls) },
      { label: h.t("WordPress: aumentar memória (wp-config.php)", "WordPress: increase memory (wp-config.php)"), kind: "server", code: "define('WP_MEMORY_LIMIT', '256M');" },
    ],
  }),
  "page-unreachable": (issue, h) => ({
    howTo: h.t(
      "Estas páginas não responderam em 10 segundos. Confira se o servidor está no ar, se um firewall (Cloudflare, Wordfence) não está bloqueando robôs e se a página não está pesada demais.",
      "These pages didn't respond within 10 seconds. Check that the server is up, that a firewall (Cloudflare, Wordfence) isn't blocking crawlers and that the page isn't too heavy.",
    ),
    items: [{ label: h.t("Páginas sem resposta", "Pages with no response"), kind: "text", code: list(h.t, issue.affectedUrls) }],
  }),
  "robots-error": (_i, h) => ({
    howTo: h.t(
      "O /robots.txt precisa responder 200 (ou 404 se não existir). Crie o arquivo na raiz do site com o conteúdo abaixo; se ele existe, veja por que o servidor dá erro nesse endereço.",
      "/robots.txt must return 200 (or 404 if it doesn't exist). Create the file in the site root with the content below; if it exists, find out why the server returns an error at that address.",
    ),
    items: [{ label: "robots.txt", kind: "file", code: h.robotsFile() }],
  }),
  "blocked-by-robots": (issue, h) => ({
    howTo: h.t(
      "Se estas páginas devem aparecer no Google, apague do robots.txt a regra Disallow que as bloqueia. Se o bloqueio é intencional (área de cliente, carrinho), ignore.",
      "If these pages should appear on Google, delete the Disallow rule in robots.txt that blocks them. If the block is intentional (customer area, cart), ignore this.",
    ),
    items: [
      { label: h.t("Páginas bloqueadas", "Blocked pages"), kind: "text", code: list(h.t, issue.affectedUrls) },
      {
        label: h.t("Regras de bloqueio do robots.txt hoje", "Current robots.txt blocking rules"),
        kind: "text",
        code: list(h.t, h.crawl.robots.rules.filter((r) => !r.allow).map((r) => `Disallow: ${r.path}`)) || h.t("(nenhuma)", "(none)"),
      },
    ],
  }),
  "heading-level-skip": (issue, h) => ({
    howTo: h.t(
      "Ajuste os subtítulos para seguir a ordem H1 > H2 > H3 sem pular níveis. O visual pode continuar igual via CSS.",
      "Adjust the headings to follow the order H1 > H2 > H3 without skipping levels. The look can stay the same via CSS.",
    ),
    items: perPage(issue, h, h.t("Estrutura corrigida", "Fixed structure"), (p) => {
      let prev = 0;
      return p.headings
        .slice(0, 12)
        .map((x) => {
          const level = Math.min(x.level, prev + 1);
          prev = level;
          return `<h${level}>${escapeHtml(x.text)}</h${level}>${level !== x.level ? `   (${h.t("era", "was")} h${x.level})` : ""}`;
        })
        .join("\n");
    }),
  }),
  "slow-ttfb": (_i, h) => ({
    howTo: h.t(
      "O servidor demora para começar a responder. Ative cache de página (o maior ganho) e, se puder, uma CDN.",
      "The server takes too long to start responding. Turn on page caching (the biggest win) and, if you can, a CDN.",
    ),
    items: [
      {
        label: "WordPress",
        kind: "text",
        code: h.t(
          "Instale LiteSpeed Cache (se a hospedagem for LiteSpeed) ou WP Rocket e ative \"Cache de página\".",
          "Install LiteSpeed Cache (if your host runs LiteSpeed) or WP Rocket and turn on \"Page cache\".",
        ),
      },
      {
        label: h.t("Cloudflare (grátis)", "Cloudflare (free)"),
        kind: "text",
        code: h.t(
          "Aponte o domínio para a Cloudflare e crie uma regra Cache Rules > \"Cache everything\" para páginas que não mudam por usuário.",
          "Point the domain to Cloudflare and create a Cache Rules > \"Cache everything\" rule for pages that don't change per user.",
        ),
      },
      {
        label: h.t("Hospedagem", "Hosting"),
        kind: "text",
        code: h.t(
          "Se o tempo continuar acima de 0,8 s, use PHP 8.2+, ative OPcache ou troque para um plano com mais recursos.",
          "If the time stays above 0.8 s, use PHP 8.2+, turn on OPcache or move to a plan with more resources.",
        ),
      },
    ],
  }),
  "large-html": (issue, h) => ({
    howTo: h.stack.platform && isHosted(h.stack.platform)
      ? h.t(
          `Na plataforma ${platformName(h.stack.platform, h.t)}, o HTML é gerado pela própria plataforma e você não controla esse código. O que está nas suas mãos: tirar da página seções, apps e widgets que não usa, e dividir listas muito longas.`,
          `On ${platformName(h.stack.platform, h.t)}, the HTML is generated by the platform itself and you don't control that code. What you can do: remove sections, apps and widgets you don't use from the page, and split very long lists.`,
        )
      : h.t(
          "Reduza o HTML: mova CSS e JavaScript embutidos para arquivos externos, remova dados JSON grandes da página e pagine listas longas.",
          "Shrink the HTML: move inline CSS and JavaScript into external files, remove large JSON data from the page and paginate long lists.",
        ),
    items: perPage(issue, h, h.t("Tamanho hoje", "Size today"), (p) => {
      const kb = Math.round(p.fetch.bytes / 1024);
      const wire = Math.round(htmlWireBytes(p) / 1024);
      const inline = Math.round(((p.inlineScriptBytes ?? 0) + (p.inlineStyleBytes ?? 0)) / 1024);
      return h.t(
        `${wire} KB comprimido na rede, ${kb} KB aberto (${inline} KB são código embutido)`,
        `${wire} KB compressed over the network, ${kb} KB uncompressed (${inline} KB is inline code)`,
      );
    }, "text"),
  }),
  "structured-data-invalid": (issue, h) => ({
    howTo: h.t(
      "O JSON-LD destas páginas tem erro de digitação (vírgula sobrando, aspas faltando) e é ignorado inteiro. Cole o bloco em validator.schema.org, corrija o erro apontado e substitua.",
      "The JSON-LD on these pages has a typo (an extra comma, a missing quote) and is ignored entirely. Paste the block into validator.schema.org, fix the reported error and replace it.",
    ),
    items: perPage(issue, h, h.t("Bloco com erro", "Block with error"), (p) => p.jsonLd.filter((j) => !j.valid).map((j) => j.raw.slice(0, 600)).join("\n\n") || null, "text"),
  }),

  // ----- checks do motor v3 -----
  "page-blocked-bot": (issue, h) => ({
    howTo: h.t(
      "Abra estas páginas no navegador. Se abrirem, o bloqueio é só para robôs: confira na Inspeção de URL do Google Search Console (Testar URL publicada) se o Google também é barrado. Se for, libere o Googlebot no firewall, na CDN ou no plugin de segurança. Se o Google acessa normalmente, não precisa fazer nada.",
      "Open these pages in the browser. If they load, the block only affects bots: check in Google Search Console's URL Inspection (Test live URL) whether Google is blocked too. If it is, allow Googlebot in the firewall, CDN or security plugin. If Google can access them, nothing needs to change.",
    ),
    items: siteText(h.t("Páginas que recusaram o nosso robô", "Pages that refused our crawler"), list(h.t, issue.affectedUrls, 10)),
  }),
  "site-root-down": (issue, h) => {
    const target = h.htmlPages.find((p) => p.depth === 0)?.url ?? h.crawl.origin;
    const root = issue.affectedUrls[0] ?? `${h.crawl.origin}/`;
    return {
      howTo: h.t(
        `Quem digita só o domínio cai numa página de erro. Coloque a raiz no ar de novo ou redirecione-a com 301 para a página principal do site. ${h.redirectWhere}`,
        `Anyone who types just the domain lands on an error page. Bring the root back online or redirect it with a 301 to the site's main page. ${h.redirectWhere}`,
      ),
      items: [h.redirectItem(root, h.t("Redirecionamento da raiz para a página principal", "Redirect from the root to the main page"), root, target)],
    };
  },
  "robots-4xx": (_issue, h) => ({
    howTo: h.t(
      `O endereço ${h.crawl.origin}/robots.txt responde ${h.crawl.robots.status}. Se o site tem um robots.txt, faça esse endereço responder 200 com o arquivo (confira firewall, proteção contra robôs e o plano da hospedagem). Se não precisa de regras, deixe responder 404 e declare o sitemap no Google Search Console.${h.tip("robots")}`,
      `${h.crawl.origin}/robots.txt responds ${h.crawl.robots.status}. If the site has a robots.txt, make that address return 200 with the file (check the firewall, bot protection and hosting plan). If you don't need rules, let it return 404 and submit the sitemap in Google Search Console.${h.tip("robots")}`,
    ),
    items: [{ label: h.t("robots.txt mínimo", "Minimal robots.txt"), kind: "file", code: `User-agent: *\nDisallow:\n\nSitemap: ${h.sitemapUrl()}` }],
  }),
  "sitemap-declared-broken": (issue, h) => {
    const ok = h.crawl.sitemap.sources.find((s) => s.origin === "guess" && s.status >= 200 && s.status < 300 && !s.error && !s.notSitemap);
    return {
      howTo: ok
        ? h.t(
            `No robots.txt, troque a linha Sitemap que aponta para o endereço quebrado por esta, com o sitemap que achamos funcionando.${h.tip("robots")}`,
            `In robots.txt, replace the Sitemap line pointing to the broken address with this one, using the working sitemap we found.${h.tip("robots")}`,
          )
        : h.t(
            `O sitemap declarado no robots.txt responde com erro e não achamos outro funcionando. Faça o sitemap voltar a responder 200 (gere de novo pelo plugin ou pela plataforma) e depois confira se a linha Sitemap do robots.txt aponta para ele.${h.tip("sitemap")}`,
            `The sitemap declared in robots.txt responds with an error and we found no other working one. Make the sitemap return 200 again (regenerate it with the plugin or platform), then check that the robots.txt Sitemap line points to it.${h.tip("sitemap")}`,
          ),
      items: ok
        ? [{ label: h.t("Linha para o robots.txt", "Line for robots.txt"), kind: "file", code: `Sitemap: ${ok.url}` }]
        : siteText(h.t("Sitemap declarado com erro", "Declared sitemap with an error"), list(h.t, issue.affectedUrls)),
    };
  },
  "sitemap-child-error": (issue, h) => ({
    howTo: h.t(
      `Abra cada arquivo abaixo no navegador. Se der erro, veja o plugin ou a rota que gera esse sitemap e faça-o responder 200; se o arquivo não deve mais existir, tire-o do índice de sitemaps.${h.tip("sitemap")}`,
      `Open each file below in the browser. If it errors, check the plugin or route that generates that sitemap and make it return 200; if the file shouldn't exist anymore, remove it from the sitemap index.${h.tip("sitemap")}`,
    ),
    items: siteText(h.t("Sitemaps com erro", "Sitemaps with errors"), list(h.t, issue.affectedUrls, 10)),
  }),
  "soft-404-redirect": (issue, h) => ({
    howTo: h.t(
      "Endereços que não existem devem responder 404. Procure a regra que manda \"toda página não encontrada para a home\" (plugin de redirecionamento, regra genérica no servidor ou na plataforma) e desative. Redirecione só endereços antigos que têm uma página equivalente.",
      "Addresses that don't exist should return 404. Find the rule that sends \"every page not found to the home page\" (redirect plugin, catch-all rule on the server or platform) and turn it off. Only redirect old addresses that have an equivalent page.",
    ),
    items: siteText(h.t("Endereço inventado que testamos", "Made-up address we tested"), issue.affectedUrls[0] ?? ""),
  }),
  "sitemap-lastmod-generated": (_issue, h) => ({
    howTo: h.t(
      `O <lastmod> de cada URL deve ser a data da última mudança real daquela página. Se o sitemap é gerado por plugin ou pela plataforma, veja se ele tem opção de usar a data de modificação do conteúdo; se não tiver essa informação, é melhor tirar o <lastmod> do que repetir a hora da geração.${h.tip("sitemap")}`,
      `Each URL's <lastmod> should be the date that page really last changed. If a plugin or the platform generates the sitemap, see if it can use the content's modified date; if that information isn't available, removing <lastmod> is better than repeating the generation time.${h.tip("sitemap")}`,
    ),
    items: siteText(h.t("Sitemap", "Sitemap"), h.sitemapUrl()),
  }),
  "thank-you-indexable": (issue, h) => ({
    howTo: h.t(
      `Coloque noindex nestas páginas e tire-as do sitemap.${h.tip("noindex")}`,
      `Add noindex to these pages and remove them from the sitemap.${h.tip("noindex")}`,
    ),
    items: perPage(issue, h, h.t("Tag para o <head>", "Tag for the <head>"), () => '<meta name="robots" content="noindex">'),
  }),
  "hreflang-to-noindex": (issue, h) => ({
    howTo: h.t(
      "Para cada par abaixo, decida: se a versão traduzida deve aparecer no Google, tire o noindex dela; se não deve, tire a linha hreflang que aponta para ela (nas duas páginas do par).",
      "For each pair below, decide: if the translated version should show on Google, remove its noindex; if it shouldn't, remove the hreflang line pointing to it (on both pages of the pair).",
    ),
    items: perPage(issue, h, h.t("hreflang para página noindex", "hreflang to a noindex page"), (p) => {
      const lines = p.hreflang
        .filter((x) => {
          const t = h.byUrl.get(new URL(x.href, p.url).href);
          return !!t && !!(t.metaRobots && /noindex|none/i.test(t.metaRobots) || t.xRobotsTag && /noindex|none/i.test(t.xRobotsTag));
        })
        .map((x) => `<link rel="alternate" hreflang="${escapeHtml(x.lang)}" href="${escapeHtml(x.href)}">`);
      return lines.length ? lines.join("\n") : null;
    }, "text"),
  }),
  "h1-js-only": (issue, h) => ({
    howTo: h.t(
      "Abra cada página no navegador. Se ela mostra um título principal, faça ele sair já no HTML do servidor (renderização no servidor ou geração estática), sem depender do JavaScript. Se não mostra, acrescente um H1 que resuma a página, como o sugerido abaixo.",
      "Open each page in the browser. If it shows a main heading, make it come in the server HTML (server rendering or static generation), without depending on JavaScript. If it doesn't, add an H1 that sums up the page, like the one suggested below.",
    ),
    items: perPage(issue, h, h.t("Título principal sugerido", "Suggested main heading"), (p) => `<h1>${escapeHtml(pageTopic(p, h.brand))}</h1>`),
  }),
  "schema-article-wrong-type": (issue, h) => ({
    howTo: h.t(
      "Nestas páginas, troque o bloco Article (que está sem título) pelo tipo que combina com a página, ou apague o bloco. Se o bloco vem de um plugin de SEO, mude o tipo de conteúdo da página nas configurações de schema dele.",
      "On these pages, replace the Article block (which has no headline) with the type that fits the page, or delete the block. If an SEO plugin adds it, change the page's content type in its schema settings.",
    ),
    items: perPage(issue, h, h.t("Bloco sugerido no lugar do Article", "Suggested block instead of Article"), (p) =>
      `<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@type": p.depth === 0 ? "WebSite" : "CollectionPage", name: pageTopic(p, h.brand), url: p.url }, null, 2)}\n</script>`,
    ),
  }),
  "schema-faq-not-visible": (issue, h) => ({
    howTo: h.t(
      "Mostre estas perguntas (e as respostas) no texto da página, por exemplo num acordeão de perguntas frequentes, ou tire do JSON-LD as que não estão na página. Depois teste em search.google.com/test/rich-results.",
      "Show these questions (and their answers) in the page's text, for example in an FAQ accordion, or remove from the JSON-LD the ones that aren't on the page. Then test it at search.google.com/test/rich-results.",
    ),
    items: perPage(issue, h, h.t("Perguntas do schema que faltam na página", "Schema questions missing from the page"), (p) => {
      const qs = p.faqVisibility?.missing ?? [];
      return qs.length ? qs.map((q) => `<details>\n  <summary>${escapeHtml(q)}</summary>\n  <p>(${h.t("mesma resposta do JSON-LD", "same answer as in the JSON-LD")})</p>\n</details>`).join("\n") : null;
    }),
  }),
  "schema-structure-invalid": (issue, h) => ({
    howTo: h.t(
      "Com @graph, deixe no objeto de topo só \"@context\" e \"@graph\", e mova o tipo que estava solto para dentro da lista. Em ItemList, acrescente \"itemListElement\" com os itens. Depois teste em search.google.com/test/rich-results.",
      "With @graph, keep only \"@context\" and \"@graph\" in the top-level object and move the dangling type into the list. In an ItemList, add \"itemListElement\" with the items. Then test it at search.google.com/test/rich-results.",
    ),
    items: perPage(issue, h, h.t("Estrutura sugerida", "Suggested structure"), (p) => {
      const probs = structureProblems(p);
      const out: string[] = [];
      if (probs.includes("graph-with-type"))
        for (const j of p.jsonLd.filter((x) => x.valid)) {
          const d: unknown = JSON.parse(j.raw);
          for (const o of (Array.isArray(d) ? d : [d]) as Record<string, unknown>[]) {
            if (!o || typeof o !== "object" || !("@type" in o) || !Array.isArray(o["@graph"])) continue;
            // o próprio bloco do site, com o tipo solto movido para dentro do @graph
            const { "@context": ctx, "@graph": graph, ...loose } = o;
            out.push(JSON.stringify({ "@context": ctx ?? "https://schema.org", "@graph": [loose, ...(graph as unknown[])] }, null, 2));
          }
        }
      if (probs.includes("itemlist-empty"))
        out.push(JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", itemListElement: [{ "@type": "ListItem", position: 1, url: `${h.crawl.origin}/` }] }, null, 2));
      return out.length ? `<script type="application/ld+json">\n${out.join("\n</script>\n<script type=\"application/ld+json\">\n")}\n</script>` : null;
    }),
  }),
  "schema-type-missing": (issue, h) => ({
    howTo: h.t(
      "Em cada bloco JSON-LD listado, troque \"type\" por \"@type\" e acrescente \"@context\": \"https://schema.org\" no começo. Depois teste em search.google.com/test/rich-results.",
      "In each listed JSON-LD block, change \"type\" to \"@type\" and add \"@context\": \"https://schema.org\" at the start. Then test it at search.google.com/test/rich-results.",
    ),
    items: perPage(issue, h, h.t("Tipos sem @type", "Types without @type"), (p) => {
      const types = [...new Set(p.jsonLdUntyped ?? [])];
      return types.length ? types.map((t) => `"type": "${t}"  →  "@context": "https://schema.org", "@type": "${t}"`).join("\n") : null;
    }, "text"),
  }),

  // ----- velocidade real (PageSpeed) -----
  ...Object.fromEntries(["cwv-failing", "cwv-lcp", "cwv-inp", "cwv-cls", "cwv-fcp", "cwv-ttfb", "lab-performance-low"].map((id) => [id, fieldCwvFix])),
  ...Object.fromEntries(LIGHTHOUSE_RULES.map((r) => [r.id, lighthouseFix])),
};

/** O que existe hoje no site, para os prompts dos checks v2. */
export function extraSnippet(issueId: string, page: PageData | undefined, crawl: CrawlResult, t: T = (pt) => pt): string | null {
  if (issueId.startsWith("og-") || issueId === "twitter-card-missing") {
    const s = page?.social ?? {};
    const keys = Object.keys(s).filter((k) => k.startsWith("og:") || k.startsWith("twitter:"));
    return keys.length ? keys.map((k) => `<meta property="${k}" content="${s[k]}">`).join("\n") : t("(nenhuma tag og: ou twitter:)", "(no og: or twitter: tags)");
  }
  if (issueId.startsWith("hreflang-")) return page?.hreflang.map((h) => `<link rel="alternate" hreflang="${h.lang}" href="${h.href}">`).join("\n") || null;
  if (issueId.startsWith("canonical-")) return page?.canonicalRaw ? `<link rel="canonical" href="${page.canonicalRaw}">` : null;
  if (issueId.startsWith("schema-")) return page?.jsonLd.map((j) => j.raw.slice(0, 400)).join("\n") || null;
  if (issueId.startsWith("ai-") && issueId.includes("bots")) return crawl.robots.body.slice(0, 800) || t("(sem robots.txt)", "(no robots.txt)");
  if (issueId.startsWith("llms-txt")) return crawl.probes?.llmsTxt?.body?.slice(0, 600) || t("(não existe /llms.txt)", "(/llms.txt does not exist)");
  if (issueId === "render-blocking-scripts" && page) return (page.scripts ?? []).filter((s) => s.inHead && !s.async && !s.defer).map((s) => `<script src="${s.src}">`).join("\n");
  if (issueId === "a11y-link-no-text" && page) return (page.emptyLinks ?? []).slice(0, 6).map((u) => `<a href="${u}"> ${t("(sem texto)", "(no text)")}`).join("\n");
  if (issueId === "generic-anchor-text" && page) return (page.genericAnchors ?? []).slice(0, 6).join("\n");
  if (/^(no-|hsts-|server-version|insecure-cookies)/.test(issueId) && page) {
    const h = page.fetch.headers;
    return ["strict-transport-security", "x-content-type-options", "x-frame-options", "content-security-policy", "referrer-policy", "server", "x-powered-by", "set-cookie"]
      .map((k) => `${k}: ${h[k] ?? t("(ausente)", "(missing)")}`)
      .join("\n");
  }
  if (page && (issueId.startsWith("img-") || issueId.startsWith("lh-"))) return page.images.slice(0, 6).map((i) => `<img src="${i.src}"${i.alt !== null ? ` alt="${i.alt}"` : ""}${i.lazy ? ' loading="lazy"' : ""}>`).join("\n") || null;
  return null;
}

/** Checks v2 cuja correção é escrever texto (ganham também o prompt de redação). */
export const EXTRA_CONTENT_CHECKS = [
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
  "ai-question-unanswered",
  "ai-outdated-content",
  "ai-thin-indexable",
  "llms-txt-missing",
];
