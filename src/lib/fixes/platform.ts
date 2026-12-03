/**
 * Plataforma e hospedagem do site, para as correções e os prompts falarem a língua certa.
 * Regra de ouro: só afirmamos o que tem sinal claro no HTML ou nos cabeçalhos da página
 * inicial. Sem sinal, a plataforma fica "não identificada" (null), nunca WordPress por padrão.
 */
import type { CrawlResult, PageData } from "../crawler/types";
import type { L } from "../lang";
import type { FixItem } from "../report-types";
import type { T } from "./text";

export type Platform =
  | "WordPress"
  | "Shopify"
  | "Wix"
  | "Squarespace"
  | "Webflow"
  | "Next.js"
  | "Nuxt"
  | "Gatsby"
  | "Framer"
  | "VTEX"
  | "Nuvemshop"
  | "Tray"
  | "Loja Integrada"
  | "Magento"
  | "Joomla"
  | "Drupal"
  | "Ghost"
  | "Blogger"
  | "Duda"
  | "Hostinger Website Builder"
  | null;

/** Onde o site roda, quando dá para saber pelos cabeçalhos. */
export type Hosting = "Vercel" | "Netlify" | null;

/** Nome da plataforma para o texto (a do construtor da Hostinger muda com o idioma). */
export const PLATFORM_NAME: Partial<Record<NonNullable<Platform>, L>> = {
  "Hostinger Website Builder": {
    pt: "construtor de sites da Hostinger",
    en: "Hostinger Website Builder",
  },
};

export function platformName(platform: NonNullable<Platform>, t: T): string {
  const name = PLATFORM_NAME[platform];
  return name ? t(name.pt, name.en) : platform;
}

/** Plataformas fechadas: o dono não tem servidor, .htaccess nem arquivos na raiz. */
const HOSTED = new Set<Platform>([
  "Shopify",
  "Wix",
  "Squarespace",
  "Webflow",
  "Framer",
  "VTEX",
  "Nuvemshop",
  "Tray",
  "Loja Integrada",
  "Blogger",
  "Duda",
  "Hostinger Website Builder",
]);

/** Sites feitos em código (framework JavaScript): a correção vai no projeto, não num painel. */
const FRAMEWORKS = new Set<Platform>(["Next.js", "Nuxt", "Gatsby"]);

export const isHosted = (p: Platform) => HOSTED.has(p);
export const isFramework = (p: Platform) => FRAMEWORKS.has(p);

function homeOf(crawl: CrawlResult): PageData | undefined {
  return crawl.pages.find((p) => p.depth === 0) ?? crawl.pages[0];
}

function byHeaders(h: Record<string, string>): Platform {
  const keys = Object.keys(h).map((k) => k.toLowerCase());
  const get = (k: string) => h[k] ?? h[k.toLowerCase()] ?? "";
  const powered = `${get("x-powered-by")} ${get("powered-by")}`;
  if (/shopify/i.test(powered) || keys.some((k) => k === "x-shopid" || k === "x-shopify-stage")) return "Shopify";
  if (keys.some((k) => k.startsWith("x-wix-"))) return "Wix";
  if (keys.some((k) => k.startsWith("x-vtex-"))) return "VTEX";
  if (/squarespace/i.test(get("server"))) return "Squarespace";
  if (/next\.js/i.test(powered) || keys.some((k) => k.startsWith("x-nextjs-"))) return "Next.js";
  if (/nuxt/i.test(powered)) return "Nuxt";
  if (/drupal/i.test(get("x-generator")) || keys.some((k) => k.startsWith("x-drupal-"))) return "Drupal";
  if (keys.some((k) => k.startsWith("x-magento-"))) return "Magento";
  if (/wordpress/i.test(powered) || /api\.w\.org/.test(get("link")) || keys.includes("x-pingback")) return "WordPress";
  if (/framer/i.test(get("server"))) return "Framer";
  return null;
}

/** <meta name="generator" content="...">, em qualquer ordem de atributos. */
const GENERATORS: [RegExp, NonNullable<Platform>][] = [
  [/wordpress|woocommerce|elementor/i, "WordPress"],
  [/wix\.com/i, "Wix"],
  [/squarespace/i, "Squarespace"],
  [/webflow/i, "Webflow"],
  [/hostinger|zyro/i, "Hostinger Website Builder"],
  [/framer/i, "Framer"],
  [/gatsby/i, "Gatsby"],
  [/next\.js/i, "Next.js"],
  [/nuxt/i, "Nuxt"],
  [/joomla/i, "Joomla"],
  [/drupal/i, "Drupal"],
  [/ghost/i, "Ghost"],
  [/blogger/i, "Blogger"],
  [/duda/i, "Duda"],
  [/nuvemshop|tiendanube/i, "Nuvemshop"],
  [/vtex/i, "VTEX"],
  [/shopify/i, "Shopify"],
  [/magento/i, "Magento"],
];

function byGenerator(html: string): Platform {
  for (const tag of html.match(/<meta\b[^>]*\bname\s*=\s*["']?generator["']?[^>]*>/gi) ?? []) {
    const content = tag.match(/\bcontent\s*=\s*["']([^"']*)/i)?.[1] ?? "";
    const hit = GENERATORS.find(([re]) => re.test(content));
    if (hit) return hit[1];
  }
  return null;
}

/**
 * Marcas no HTML que só a própria plataforma deixa (CDN, variáveis globais, atributos).
 * Os construtores vêm antes dos frameworks: uma loja VTEX ou um site da Hostinger pode
 * usar Next ou Nuxt por baixo, mas o dono mexe pelo painel da plataforma.
 */
const MARKUP: [RegExp, NonNullable<Platform>][] = [
  [/Shopify\.theme|cdn\.shopify\.com\/s\/files|\/cdn\/shop\/t\/\d+\/assets\//i, "Shopify"],
  [/static\.wixstatic\.com|static\.parastorage\.com/i, "Wix"],
  [/static1\.squarespace\.com|squarespace-cdn\.com|Static\.SQUARESPACE_CONTEXT/i, "Squarespace"],
  [/\bdata-wf-(?:page|site)=|assets\.website-files\.com|cdn\.prod\.website-files\.com/i, "Webflow"],
  [/framerusercontent\.com|\bdata-framer-/i, "Framer"],
  [/vteximg\.com\.br|vtexassets\.com|vtexcommercestable/i, "VTEX"],
  [/mitiendanube\.com|d26lpennugtm8s\.cloudfront\.net/i, "Nuvemshop"],
  [/images\.tcdn\.com\.br|tray-commerce|traycdn/i, "Tray"],
  [/cdn\.awsli\.com\.br|lojaintegrada\.com\.br\/[^"']*\.(?:js|css)/i, "Loja Integrada"],
  [/zyrosite\.com|userapp\.zyrosite/i, "Hostinger Website Builder"],
  [/irp\.cdn-website\.com|multiscreensite\.com|\bdmAPI\b/i, "Duda"],
  [/(?:www|resources)\.blogger\.com\/static|blogblog\.com/i, "Blogger"],
  [/__NEXT_DATA__|self\.__next_f|["'][^"']*\/_next\/static\//, "Next.js"],
  [/__NUXT__|__NUXT_DATA__|["'][^"']*\/_nuxt\//, "Nuxt"],
  [/id=["']___gatsby["']/, "Gatsby"],
  [/Magento_[A-Za-z]+\/|\/static\/version\d+\/frontend\/|data-mage-init/i, "Magento"],
  [/drupal-settings-json|\bDrupal\.settings\b/i, "Drupal"],
  [/\/media\/jui\/|\/media\/system\/js\/|\boption=com_[a-z]/i, "Joomla"],
  [/\bghost-(?:portal|search)\b|\/ghost\/api\/content\//i, "Ghost"],
];

/** Só o próprio host conta: um link para blog.site.com/wp-content não faz o site ser WordPress. */
function sameHostWordPress(html: string, pageUrl: string): boolean {
  const host = new URL(pageUrl).hostname.replace(/^www\./, "");
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']*\/wp-(?:content|includes|json)\/[^"']*)/gi)) {
    try {
      if (new URL(m[1], pageUrl).hostname.replace(/^www\./, "") === host) return true;
    } catch {
      // endereço inválido: ignora
    }
  }
  return false;
}

/** Plataforma do site, pela página inicial (cabeçalhos, meta generator e marcas no HTML). */
export function detectPlatform(crawl: CrawlResult): Platform {
  const home = homeOf(crawl);
  if (!home) return null;
  const html = home.fetch.body ?? "";
  const url = home.fetch.finalUrl || home.url;
  return (
    byHeaders(home.fetch.headers ?? {}) ?? byGenerator(html) ?? MARKUP.find(([re]) => re.test(html))?.[1] ?? (sameHostWordPress(html, url) ? "WordPress" : null)
  );
}

/** Hospedagem quando os cabeçalhos dizem (Vercel e Netlify não usam .htaccess nem Nginx do dono). */
export function detectHosting(crawl: CrawlResult): Hosting {
  const h = homeOf(crawl)?.fetch.headers ?? {};
  const server = h.server ?? "";
  if (/vercel/i.test(server) || "x-vercel-id" in h) return "Vercel";
  if (/netlify/i.test(server) || "x-nf-request-id" in h) return "Netlify";
  return null;
}

/** O que sabemos da pilha do site, para escolher instruções. */
export interface Stack {
  platform: Platform;
  hosting: Hosting;
}

/** Com o dono sem acesso a .htaccess/Nginx: plataformas fechadas, Vercel e Netlify. */
export const noServerFiles = (s: Stack) => isHosted(s.platform) || s.hosting !== null;

// ---------- onde fazer cada tipo de correção, por plataforma ----------

/** Assuntos com instrução própria por plataforma. */
export type Topic = "head" | "social" | "h1" | "robots" | "sitemap" | "sitemapEdit" | "noindex" | "theme";

/** Plataformas que já geram o sitemap sozinhas: não faz sentido mandar subir ou editar o arquivo. */
const AUTO_SITEMAP = new Set<Platform>(["Shopify", "Wix", "Squarespace", "Webflow", "Blogger", "Duda", "Hostinger Website Builder", "Framer"]);
export const autoSitemap = (p: Platform) => AUTO_SITEMAP.has(p);

type Tips = Partial<Record<NonNullable<Platform> | "hosted" | "cms" | "unknown", L>>;

const TIPS: Record<Topic, Tips> = {
  head: {
    WordPress: {
      pt: "No WordPress, use o campo de SEO do Yoast ou do Rank Math na edição de cada página.",
      en: "On WordPress, use the Yoast or Rank Math SEO field when editing each page.",
    },
    Shopify: {
      pt: 'Na Shopify, título e descrição ficam no fim da edição de cada produto, coleção ou página, em "Visualização da listagem em mecanismos de pesquisa" > Editar; os da página inicial ficam em Loja virtual > Preferências. Outras tags vão no código do tema (Loja virtual > Temas > Editar código > theme.liquid).',
      en: 'On Shopify, the title and description are at the bottom of each product, collection or page editor, under "Search engine listing" > Edit; the home page ones are in Online Store > Preferences. Other tags go in the theme code (Online Store > Themes > Edit code > theme.liquid).',
    },
    Wix: {
      pt: "No Wix, abra a página no editor > Configurações da página > SEO básico (título e descrição) ou SEO avançado (tags extras). Para o site todo, use as Configurações de SEO do painel.",
      en: "On Wix, open the page in the editor > Page settings > SEO basics (title and description) or Advanced SEO (extra tags). For the whole site, use SEO Settings in the dashboard.",
    },
    Squarespace: {
      pt: "Na Squarespace, abra Páginas > engrenagem da página > SEO; tags extras vão em Configurações > Avançado > Injeção de código.",
      en: "On Squarespace, open Pages > the page's gear icon > SEO; extra tags go in Settings > Advanced > Code Injection.",
    },
    Webflow: {
      pt: "No Webflow, abra Pages > engrenagem da página > SEO Settings; tags extras vão em Custom Code > Inside <head> tag.",
      en: "On Webflow, open Pages > the page's gear icon > SEO Settings; extra tags go in Custom Code > Inside <head> tag.",
    },
    "Next.js": {
      pt: "No Next.js, use export const metadata ou generateMetadata no page.tsx ou layout.tsx (App Router), ou o <Head> de next/head (Pages Router).",
      en: "On Next.js, use export const metadata or generateMetadata in page.tsx or layout.tsx (App Router), or <Head> from next/head (Pages Router).",
    },
    Nuxt: {
      pt: "No Nuxt, use useSeoMeta() ou useHead() na página (ou app.head no nuxt.config).",
      en: "On Nuxt, use useSeoMeta() or useHead() in the page (or app.head in nuxt.config).",
    },
    Gatsby: {
      pt: "No Gatsby, exporte a função Head da página (Gatsby Head API).",
      en: "On Gatsby, export the page's Head function (Gatsby Head API).",
    },
    hosted: {
      pt: 'Na plataforma {P}, título e descrição ficam nas configurações de SEO de cada página ou produto; outras tags costumam ir num campo de "código personalizado" ou "head" das configurações do site.',
      en: 'On {P}, the title and description are in each page\'s or product\'s SEO settings; other tags usually go in a "custom code" or "head" field in the site settings.',
    },
    cms: {
      pt: "No {P}, use os campos de SEO da página (ou a extensão de SEO que o site já usa).",
      en: "On {P}, use the page's SEO fields (or the SEO extension the site already uses).",
    },
    unknown: {
      pt: "Se o site é feito num painel (WordPress, Shopify, Wix etc.), use o campo de SEO da página em vez de editar o código.",
      en: "If the site is built with a dashboard (WordPress, Shopify, Wix, etc.), use the page's SEO field instead of editing the code.",
    },
  },
  social: {
    WordPress: {
      pt: 'No WordPress, o Yoast ou o Rank Math preenchem isso na aba "Social" de cada página.',
      en: 'On WordPress, Yoast or Rank Math fill this in on each page\'s "Social" tab.',
    },
    Shopify: {
      pt: "Na Shopify, o tema gera essas tags com o título, a descrição e a imagem de cada página; a imagem padrão fica em Loja virtual > Preferências (imagem de compartilhamento em redes sociais).",
      en: "On Shopify, the theme builds these tags from each page's title, description and image; the default image is in Online Store > Preferences (social sharing image).",
    },
    Wix: {
      pt: "No Wix, use Configurações da página > SEO > aba de compartilhamento em redes sociais.",
      en: "On Wix, use Page settings > SEO > the social share tab.",
    },
    Webflow: {
      pt: "No Webflow, use Pages > engrenagem da página > Open Graph Settings.",
      en: "On Webflow, use Pages > the page's gear icon > Open Graph Settings.",
    },
    "Next.js": {
      pt: "No Next.js, preencha openGraph e twitter dentro de metadata ou generateMetadata.",
      en: "On Next.js, fill in openGraph and twitter inside metadata or generateMetadata.",
    },
    Nuxt: {
      pt: "No Nuxt, use useSeoMeta() com ogTitle, ogImage e twitterCard.",
      en: "On Nuxt, use useSeoMeta() with ogTitle, ogImage and twitterCard.",
    },
  },
  h1: {
    WordPress: {
      pt: 'No WordPress, é o título do post ou um bloco "Título" nível H1.',
      en: 'On WordPress, it is the post title or a "Heading" block set to H1.',
    },
    Shopify: {
      pt: "Na Shopify, o H1 vem do tema (título do produto, da coleção ou da página): confira no editor de tema se a seção principal mostra o título.",
      en: "On Shopify, the H1 comes from the theme (product, collection or page title): check in the theme editor that the main section shows the title.",
    },
    Wix: {
      pt: "No Wix, selecione o texto do título e, nas configurações de texto, defina a tag como H1.",
      en: "On Wix, select the heading text and, in the text settings, set its tag to H1.",
    },
    "Next.js": {
      pt: "No código, coloque um <h1> no componente da página.",
      en: "In the code, put an <h1> in the page component.",
    },
    Nuxt: {
      pt: "No código, coloque um <h1> no componente da página.",
      en: "In the code, put an <h1> in the page component.",
    },
    Gatsby: {
      pt: "No código, coloque um <h1> no componente da página.",
      en: "In the code, put an <h1> in the page component.",
    },
    hosted: {
      pt: 'No editor da plataforma {P}, marque o título principal como "Título 1" (H1).',
      en: 'In the {P} editor, set the main heading to "Heading 1" (H1).',
    },
  },
  robots: {
    WordPress: {
      pt: "No WordPress, edite pelo Yoast (SEO > Ferramentas > Editor de arquivos) ou pelo Rank Math (Configurações gerais > Editar robots.txt).",
      en: "On WordPress, edit it through Yoast (SEO > Tools > File editor) or Rank Math (General Settings > Edit robots.txt).",
    },
    Shopify: {
      pt: "Na Shopify, o robots.txt só muda pelo modelo robots.txt.liquid do tema (Loja virtual > Temas > Editar código > Adicionar um novo modelo > robots). Ele já vem com as regras padrão da Shopify: acrescente as linhas novas sem apagar as que existem.",
      en: "On Shopify, robots.txt can only be changed through the theme's robots.txt.liquid template (Online Store > Themes > Edit code > Add a new template > robots). It already contains Shopify's default rules: add the new lines without deleting the existing ones.",
    },
    Wix: {
      pt: "No Wix, edite em Configurações de SEO > Editor de robots.txt.",
      en: "On Wix, edit it in SEO Settings > Robots.txt Editor.",
    },
    Webflow: {
      pt: "No Webflow, edite em Site settings > SEO > Indexing.",
      en: "On Webflow, edit it in Site settings > SEO > Indexing.",
    },
    "Next.js": {
      pt: "No Next.js, edite app/robots.ts (ou public/robots.txt).",
      en: "On Next.js, edit app/robots.ts (or public/robots.txt).",
    },
    Nuxt: {
      pt: "No Nuxt, edite public/robots.txt (ou a configuração do módulo de robots).",
      en: "On Nuxt, edit public/robots.txt (or the robots module configuration).",
    },
    Gatsby: {
      pt: "No Gatsby, edite static/robots.txt (ou a configuração do gatsby-plugin-robots-txt).",
      en: "On Gatsby, edit static/robots.txt (or the gatsby-plugin-robots-txt configuration).",
    },
    hosted: {
      pt: "Na plataforma {P}, o robots.txt é gerado pela própria plataforma: procure um editor de robots.txt nas configurações de SEO ou peça ao suporte.",
      en: "On {P}, robots.txt is generated by the platform itself: look for a robots.txt editor in the SEO settings or ask support.",
    },
    unknown: {
      pt: "O robots.txt fica na raiz do site (a mesma pasta do index).",
      en: "robots.txt lives in the site root (the same folder as the index file).",
    },
  },
  sitemap: {
    WordPress: {
      pt: "No WordPress, o Yoast ou o Rank Math geram e atualizam o sitemap sozinhos (o próprio WordPress também gera um em /wp-sitemap.xml).",
      en: "On WordPress, Yoast or Rank Math generate and update the sitemap automatically (WordPress itself also builds one at /wp-sitemap.xml).",
    },
    Shopify: {
      pt: "A Shopify gera o sitemap sozinha em /sitemap.xml, com tudo o que está publicado.",
      en: "Shopify generates the sitemap automatically at /sitemap.xml, with everything that is published.",
    },
    Wix: {
      pt: "O Wix gera o sitemap sozinho em /sitemap.xml, com as páginas visíveis para buscadores.",
      en: "Wix generates the sitemap automatically at /sitemap.xml, with the pages that are visible to search engines.",
    },
    Squarespace: {
      pt: "A Squarespace gera o sitemap sozinha em /sitemap.xml.",
      en: "Squarespace generates the sitemap automatically at /sitemap.xml.",
    },
    Webflow: {
      pt: "No Webflow, ative Site settings > SEO > Auto-generate sitemap.",
      en: "On Webflow, turn on Site settings > SEO > Auto-generate sitemap.",
    },
    "Next.js": {
      pt: "No Next.js, crie app/sitemap.ts gerando a lista a partir das rotas e do seu conteúdo.",
      en: "On Next.js, create app/sitemap.ts that builds the list from your routes and content.",
    },
    Nuxt: {
      pt: "No Nuxt, use o módulo @nuxtjs/sitemap.",
      en: "On Nuxt, use the @nuxtjs/sitemap module.",
    },
    Gatsby: {
      pt: "No Gatsby, use o gatsby-plugin-sitemap.",
      en: "On Gatsby, use gatsby-plugin-sitemap.",
    },
    hosted: {
      pt: "A plataforma {P} costuma gerar o sitemap sozinha: confira em /sitemap.xml ou nas configurações de SEO.",
      en: "{P} usually generates the sitemap automatically: check /sitemap.xml or the SEO settings.",
    },
    unknown: {
      pt: "Se o site usa um CMS ou construtor, prefira o gerador de sitemap dele: ele se atualiza sozinho.",
      en: "If the site uses a CMS or site builder, prefer its own sitemap generator: it updates itself.",
    },
  },
  // sitemap que já existe: onde a lista nasce (para corrigir na origem, não no arquivo)
  sitemapEdit: {
    WordPress: {
      pt: "No WordPress, o sitemap vem do Yoast ou do Rank Math: o ajuste é feito na própria página (ex.: marcar para não indexar) ou nas configurações de sitemap do plugin.",
      en: "On WordPress, the sitemap comes from Yoast or Rank Math: adjust it on the page itself (e.g. set it not to be indexed) or in the plugin's sitemap settings.",
    },
    Shopify: {
      pt: "Na Shopify, o sitemap é automático e não dá para editar à mão: ele mostra o que está publicado na loja virtual.",
      en: "On Shopify, the sitemap is automatic and can't be edited by hand: it reflects what is published on the online store.",
    },
    Wix: {
      pt: "No Wix, o sitemap é automático: ele inclui as páginas que estão liberadas para buscadores (Configurações da página > SEO básico).",
      en: "On Wix, the sitemap is automatic: it includes the pages that are open to search engines (Page settings > SEO basics).",
    },
    "Next.js": {
      pt: "No Next.js, a lista costuma sair do app/sitemap.ts (ou de um pacote como next-sitemap): corrija ali.",
      en: "On Next.js, the list usually comes from app/sitemap.ts (or a package like next-sitemap): fix it there.",
    },
    Nuxt: {
      pt: "No Nuxt, a lista costuma sair do módulo de sitemap: ajuste a configuração dele.",
      en: "On Nuxt, the list usually comes from the sitemap module: adjust its configuration.",
    },
    Gatsby: {
      pt: "No Gatsby, a lista sai do gatsby-plugin-sitemap: ajuste a configuração dele.",
      en: "On Gatsby, the list comes from gatsby-plugin-sitemap: adjust its configuration.",
    },
    hosted: {
      pt: "Na plataforma {P}, o sitemap costuma ser automático: ajuste a página (publicação ou visibilidade para buscadores) e ele se atualiza.",
      en: "On {P}, the sitemap is usually automatic: adjust the page (publishing or search engine visibility) and it updates itself.",
    },
  },
  noindex: {
    WordPress: {
      pt: 'No WordPress, confira Configurações > Leitura (desmarque "Evitar que mecanismos de busca indexem este site") e o campo de SEO do Yoast ou do Rank Math na página.',
      en: 'On WordPress, check Settings > Reading (uncheck "Discourage search engines from indexing this site") and the Yoast or Rank Math SEO field on the page.',
    },
    Shopify: {
      pt: "Na Shopify, o noindex costuma vir de um app de SEO ou de uma edição no theme.liquid: confira os dois.",
      en: "On Shopify, noindex usually comes from an SEO app or an edit in theme.liquid: check both.",
    },
    Wix: {
      pt: "No Wix, abra Configurações da página > SEO básico e ligue a opção que deixa buscadores indexarem a página.",
      en: "On Wix, open Page settings > SEO basics and turn on the option that lets search engines index the page.",
    },
    "Next.js": {
      pt: "No Next.js, procure robots: { index: false } em metadata ou generateMetadata.",
      en: "On Next.js, look for robots: { index: false } in metadata or generateMetadata.",
    },
    hosted: {
      pt: "Na plataforma {P}, procure a opção de esconder a página dos buscadores nas configurações de SEO da página.",
      en: "On {P}, look for the option that hides the page from search engines in the page's SEO settings.",
    },
  },
  theme: {
    WordPress: {
      pt: "No WordPress, isso fica no tema (geralmente no header.php); prefira um tema filho ou peça ao desenvolvedor.",
      en: "On WordPress, this lives in the theme (usually header.php); use a child theme or ask your developer.",
    },
    Shopify: {
      pt: "Na Shopify, isso fica no layout/theme.liquid (Loja virtual > Temas > Editar código).",
      en: "On Shopify, this lives in layout/theme.liquid (Online Store > Themes > Edit code).",
    },
    "Next.js": {
      pt: "No Next.js, isso fica no app/layout.tsx (ou pages/_document.tsx).",
      en: "On Next.js, this lives in app/layout.tsx (or pages/_document.tsx).",
    },
    Nuxt: {
      pt: "No Nuxt, use app.head.htmlAttrs no nuxt.config.",
      en: "On Nuxt, use app.head.htmlAttrs in nuxt.config.",
    },
    Gatsby: {
      pt: "No Gatsby, use setHtmlAttributes no gatsby-ssr.js.",
      en: "On Gatsby, use setHtmlAttributes in gatsby-ssr.js.",
    },
    hosted: {
      pt: "Na plataforma {P}, esse código é gerado pela própria plataforma: ajuste o idioma e as opções do site nas configurações ou peça ao suporte.",
      en: "On {P}, this code is generated by the platform itself: adjust the site's language and options in the settings or ask support.",
    },
    unknown: {
      pt: "Isso fica no modelo base do site (o arquivo que monta o <head> de todas as páginas).",
      en: "This lives in the site's base template (the file that builds the <head> of every page).",
    },
  },
};

/** Frase com onde fazer a correção nesta plataforma ("" quando não há nada útil a dizer). */
export function platformTip(stack: Stack, topic: Topic, t: T): string {
  const tips = TIPS[topic];
  const p = stack.platform;
  const group = p === null ? "unknown" : isHosted(p) ? "hosted" : isFramework(p) ? null : "cms";
  const tip = (p ? tips[p] : undefined) ?? (group ? tips[group] : undefined);
  if (!tip) return "";
  return t(tip.pt, tip.en).replace(/\{P\}/g, p ? platformName(p, t) : "");
}

/** Abertura padrão das correções que vão no <head>, conforme a plataforma. */
export function pasteInHead(stack: Stack, t: T, topic: Topic = "head"): string {
  const p = stack.platform;
  const open =
    p && (isHosted(p) || p === "WordPress")
      ? t("Para cada página listada abaixo, aplique o trecho sugerido.", "For each page listed below, apply the suggested snippet.")
      : t("Abra cada página listada abaixo e cole o trecho dentro do <head>.", "Open each page listed below and paste the snippet inside the <head>.");
  // dica do assunto (ex.: redes sociais) quando existe; senão, a do <head>
  const tip = (topic !== "head" && platformTip(stack, topic, t)) || platformTip(stack, "head", t);
  return [open, tip, t("Se já existir uma linha igual, troque pela nova.", "If an identical line already exists, replace it with the new one.")]
    .filter(Boolean)
    .join(" ");
}

// ---------- redirecionamentos ----------

/** Caminho relativo quando o destino é do mesmo site (é o que painéis e configs esperam). */
function shortTarget(from: string, to: string): string {
  try {
    const a = new URL(from);
    const b = new URL(to, from);
    return a.origin === b.origin ? b.pathname + b.search : b.toString();
  } catch {
    return to;
  }
}

function pathFrom(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
}

/** Uma regra 301 no formato que a plataforma (ou a hospedagem) entende. */
export function redirectCode(from: string, to: string, stack: Stack, t: T): { kind: "server" | "text"; code: string } {
  const src = pathFrom(from);
  const dest = shortTarget(from, to);
  const p = stack.platform;
  if (p === "Next.js")
    return {
      kind: "server",
      code: `{ source: "${src}", destination: "${dest}", permanent: true },`,
    };
  if (p === "Nuxt")
    return {
      kind: "server",
      code: `"${src}": { redirect: { to: "${dest}", statusCode: 301 } },`,
    };
  if (p === "Squarespace") return { kind: "text", code: `${src} -> ${dest} 301` };
  if (p && isHosted(p))
    return {
      kind: "text",
      code: t(`De: ${src}\nPara: ${dest}`, `From: ${src}\nTo: ${dest}`),
    };
  if (stack.hosting === "Vercel")
    return {
      kind: "server",
      code: `{ "source": "${src}", "destination": "${dest}", "permanent": true },`,
    };
  if (stack.hosting === "Netlify") return { kind: "server", code: `${src}  ${dest}  301` };
  if (p === "Gatsby")
    return {
      kind: "server",
      code: `createRedirect({ fromPath: "${src}", toPath: "${dest}", isPermanent: true });`,
    };
  // Apache/.htaccess: o formato que a maioria das hospedagens comuns entende (e o plugin Redirection lê do mesmo jeito)
  return { kind: "server", code: `Redirect 301 ${src} ${to}` };
}

/** Onde cadastrar os redirecionamentos, conforme a plataforma. */
export function redirectWhere(stack: Stack, t: T): string {
  const p = stack.platform;
  if (p === "Next.js")
    return t(
      "No Next.js, coloque as regras dentro de async redirects() { return [ ... ] } no next.config.js (ou next.config.ts).",
      "On Next.js, put the rules inside async redirects() { return [ ... ] } in next.config.js (or next.config.ts).",
    );
  if (p === "Nuxt") return t("No Nuxt, coloque as regras em routeRules no nuxt.config.", "On Nuxt, put the rules in routeRules in nuxt.config.");
  if (p === "WordPress")
    return t(
      "No WordPress, cadastre cada uma no plugin Redirection (Ferramentas > Redirection): a origem é o primeiro endereço e o destino é o segundo. Quem tem acesso ao .htaccess pode colar as linhas direto nele.",
      "On WordPress, add each one in the Redirection plugin (Tools > Redirection): the source is the first address and the target is the second. If you have access to .htaccess, you can paste the lines there instead.",
    );
  if (p === "Shopify")
    return t(
      "Na Shopify, cadastre em Loja virtual > Navegação > Redirecionamentos de URL > Criar redirecionamento de URL (De / Para).",
      "On Shopify, add them in Online Store > Navigation > URL Redirects > Create URL redirect (From / To).",
    );
  if (p === "Wix")
    return t(
      "No Wix, cadastre no Gerenciador de redirecionamento de URL (nas Configurações de SEO).",
      "On Wix, add them in the URL Redirect Manager (in SEO Settings).",
    );
  if (p === "Squarespace")
    return t(
      "Na Squarespace, cole as linhas em Configurações > Avançado > Mapeamento de URL.",
      "On Squarespace, paste the lines in Settings > Advanced > URL Mappings.",
    );
  if (p === "Webflow")
    return t("No Webflow, cadastre em Site settings > Publishing > 301 redirects.", "On Webflow, add them in Site settings > Publishing > 301 redirects.");
  if (p && isHosted(p))
    return t(
      `Na plataforma ${platformName(p, t)}, procure "redirecionamento" ou "301" nas configurações; se não houver, peça ao suporte.`,
      `On ${platformName(p, t)}, look for "redirect" or "301" in the settings; if there is none, ask support.`,
    );
  if (stack.hosting === "Vercel")
    return t('Na Vercel, coloque as regras na lista "redirects" do vercel.json.', 'On Vercel, put the rules in the "redirects" list in vercel.json.');
  if (stack.hosting === "Netlify")
    return t(
      "Na Netlify, coloque as linhas no arquivo _redirects da pasta publicada.",
      "On Netlify, put the lines in the _redirects file in the published folder.",
    );
  if (p === "Gatsby") return t("No Gatsby, use createRedirect no gatsby-node.js.", "On Gatsby, use createRedirect in gatsby-node.js.");
  if (p)
    return t(
      `Use o gerenciador de redirecionamentos do ${p} ou cole as linhas no .htaccess (servidor Apache).`,
      `Use the ${p} redirect manager or paste the lines into .htaccess (Apache server).`,
    );
  return t(
    "Em servidor Apache ou hospedagem comum, cole as linhas no .htaccess da raiz. Em Nginx, Vercel, Netlify ou num construtor de sites, a regra é a mesma (de um endereço para o outro), mas vai na configuração ou no painel deles.",
    "On an Apache server or shared hosting, paste the lines into the .htaccess in the root. On Nginx, Vercel, Netlify or a site builder, the rule is the same (from one address to the other), but it goes in their configuration or dashboard.",
  );
}

// ---------- opções de servidor que valem para cada pilha ----------

type Tech = "server" | "php" | "vercel" | "cdn" | "wp" | "next" | null;

/** Tecnologia de um trecho, pelo começo do rótulo (igual nos dois idiomas). */
function techOf(item: FixItem): Tech {
  if (item.url) return null;
  const l = item.label;
  if (/^PHP\b/.test(l)) return "php";
  if (/^(Apache|Nginx|Hospedagem$|Hosting$)/.test(l)) return "server";
  if (/^(Vercel|Netlify)\b/.test(l)) return "vercel";
  if (/^Cloudflare\b/.test(l)) return "cdn";
  if (/^WordPress\b/.test(l)) return "wp";
  if (/^Next\.js\b/.test(l)) return "next";
  return null;
}

/**
 * Tira as opções que não existem nesta pilha: nada de .htaccess num site Wix, Shopify,
 * Vercel ou Netlify, nem dica de WordPress num site Next.js. Sem plataforma, mantém tudo.
 */
export function itemsForStack(items: FixItem[], stack: Stack, t: T): FixItem[] {
  const p = stack.platform;
  const drop = new Set<Tech>();
  if (p && isHosted(p)) ["server", "php", "vercel", "cdn", "wp", "next"].forEach((x) => drop.add(x as Tech));
  if (stack.hosting) ["server", "php", "wp"].forEach((x) => drop.add(x as Tech));
  if (p === "WordPress") ["vercel", "next"].forEach((x) => drop.add(x as Tech));
  if (p && isFramework(p)) ["php", "wp"].forEach((x) => drop.add(x as Tech));
  if (p && p !== "WordPress" && p !== "Next.js") drop.add("next");
  if (p && p !== "WordPress") drop.add("wp");
  if (p === "Joomla" || p === "Drupal" || p === "Magento" || p === "Ghost") drop.add("vercel");
  if (!drop.size) return items;
  const kept = items.filter((i) => !drop.has(techOf(i)));
  if (kept.length === items.length || !p || !isHosted(p)) return kept;
  const name = platformName(p, t);
  return [
    {
      label: name,
      kind: "text",
      code: t(
        `A plataforma ${name} cuida do servidor: não há arquivo de configuração para editar. Se o problema continuar, abra um chamado no suporte da ${name} com este relatório.`,
        `${name} manages the server: there is no configuration file for you to edit. If the problem persists, open a ticket with ${name} support and include this report.`,
      ),
    },
    ...kept,
  ];
}

// ---------- código que a plataforma gera ----------

/** Correções que pedem para mexer no HTML, CSS ou JS que o site entrega. */
const CODE_FIXES = new Set([
  "large-inline-code",
  "large-dom",
  "large-js-file",
  "large-css-file",
  "img-legacy-format",
  "img-not-responsive",
  "img-lazy-missing",
  "img-no-dimensions",
  "img-first-lazy",
  "img-empty-src",
  "render-blocking-scripts",
  "too-many-scripts",
  "too-many-stylesheets",
  "too-many-requests",
  "a11y-duplicate-ids",
  "a11y-button-no-text",
  "a11y-input-no-label",
  "a11y-link-no-text",
  "a11y-no-main",
  "deprecated-html",
  "doctype-missing",
  "charset-missing",
  "unsafe-target-blank",
  "empty-headings",
  "heading-level-skip",
  "uncompressed-assets",
  "no-browser-cache",
  "broken-js-css",
]);

/**
 * Em plataforma fechada, boa parte do código vem dela: avisa o que está ao alcance do dono
 * em vez de deixar parecer que basta editar o HTML.
 */
export function generatedCodeNote(issueId: string, stack: Stack, t: T): string {
  const p = stack.platform;
  if (!p || !isHosted(p) || !CODE_FIXES.has(issueId)) return "";
  if (p === "Shopify")
    return t(
      " Na Shopify, esse código vem do tema e dos apps: dá para mudar no código do tema (Loja virtual > Temas > Editar código), trocar ou remover apps, ou pedir ao desenvolvedor do tema.",
      " On Shopify, this code comes from the theme and the apps: you can change it in the theme code (Online Store > Themes > Edit code), replace or remove apps, or ask the theme developer.",
    );
  const name = platformName(p, t);
  return t(
    ` Na plataforma ${name}, boa parte desse código é gerada pela própria plataforma e não pode ser editada: mude o que está nas suas mãos (conteúdo, imagens enviadas, apps e widgets) e, para o resto, fale com o suporte da ${name}.`,
    ` On ${name}, much of this code is generated by the platform and can't be edited: change what is in your hands (content, uploaded images, apps and widgets) and, for the rest, contact ${name} support.`,
  );
}

/** Só para WordPress: dicas de plugin não fazem sentido em outra plataforma. */
export function wpOnly(stack: Stack, text: string): string {
  return stack.platform === "WordPress" ? ` ${text}` : "";
}
