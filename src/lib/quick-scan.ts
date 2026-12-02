/**
 * Análise grátis da home: rápida (poucos segundos) e sem custo de IA.
 * Usa o mesmo crawler e os mesmos checks da auditoria completa, com limites curtos
 * (poucas páginas, sem PageSpeed), e monta um checklist explícito da página inicial.
 */
import { buildReport, runChecks } from "./audit";
import { ALL_CHECKS } from "./checks";
import { AI_SEARCH_BOTS, AI_TRAINING_BOTS } from "./checks/ai-search";
import type { Lang } from "./lang";
import { isNoindexPage } from "./checks/types";
import { crawlSite } from "./crawler/crawler";
import { hasOwnGroup, isAllowedByRobots, rulesFor } from "./crawler/robots";
import type { CrawlOptions, CrawlResult, PageData } from "./crawler/types";
import { toFreePreview } from "./free-preview";
import type { ChecklistItem, ChecklistStatus, FreeAuditPreview } from "./report-types";

/** Limites da análise grátis: cabe em ~5 a 12 s na maioria dos sites. */
export const QUICK_CRAWL: Partial<CrawlOptions> = {
  maxPages: 6,
  maxDepth: 1,
  concurrency: 6,
  timeoutMs: 6_000,
  budgetMs: 12_000,
  maxLinkChecks: 15,
  maxResourceChecks: 12,
  maxSitemaps: 2,
  pageSpeed: false,
  probes: true,
};

/** Tipos de schema.org que dizem às IAs quem é o site (entidade). */
const ENTITY_TYPES = /^(Organization|LocalBusiness|Corporation|Store|OnlineStore|WebSite|Person|ProfessionalService|.*Business|Restaurant|MedicalOrganization|EducationalOrganization)$/;

const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;
const quote = (s: string, max = 90) => `"${s.length > max ? `${s.slice(0, max - 1)}…` : s}"`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function item(
  id: string,
  group: ChecklistItem["group"],
  label: string,
  status: ChecklistStatus,
  found: string,
  impact: string,
): ChecklistItem {
  return { id, group, label, status, found, impact };
}

function headingSkip(headings: PageData["headings"]): string | null {
  let prev = 0;
  for (const h of headings) {
    if (prev && h.level > prev + 1) return `H${prev} → H${h.level}`;
    prev = h.level;
  }
  return null;
}

function blocked(crawl: CrawlResult, bots: string[]): string[] {
  const { robots, origin } = crawl;
  return bots.filter((b) => hasOwnGroup(robots, b) && !isAllowedByRobots(robots, `${origin}/`, rulesFor(robots, b)));
}

/** Checklist da página inicial. Pura: só lê o crawl. */
export function buildChecklist(crawl: CrawlResult, lang: Lang = "pt"): ChecklistItem[] {
  const home = crawl.pages.find((p) => p.depth === 0) ?? crawl.pages[0];
  if (!home) return [];
  const out: ChecklistItem[] = [];
  const en = lang === "en";
  /** texto em português ou inglês */
  const x = (pt: string, eng: string) => (en ? eng : pt);

  // ---------- Busca (Google, Bing) ----------
  const t = home.title?.trim() ?? "";
  const titleLabel = x("Título da página (title)", "Page title (title)");
  out.push(
    !t
      ? item("title", "search", titleLabel, "fail", x("Sem <title>.", "No <title>."), x("O Google inventa um título a partir do conteúdo, quase sempre pior, e o clique cai.", "Google makes up a title from the content, almost always a worse one, and clicks drop."))
      : t.length < 30 || t.length > 60
        ? item("title", "search", titleLabel, "warn", x(`${quote(t)} (${t.length} caracteres; o ideal é 30 a 60)`, `${quote(t)} (${t.length} characters; 30 to 60 is ideal)`), t.length > 60 ? x("Acima de ~60 caracteres o Google corta o título no resultado.", "Past ~60 characters Google cuts the title off in the results.") : x("Título curto desperdiça espaço para a palavra-chave e o diferencial.", "A short title wastes room for the keyword and what sets you apart."))
        : item("title", "search", titleLabel, "pass", x(`${quote(t)} (${t.length} caracteres)`, `${quote(t)} (${t.length} characters)`), x("Título é o fator on-page mais forte e é o que aparece no resultado.", "The title is the strongest on-page factor and it's what shows up in the results.")),
  );
  if (home.titleCount > 1) out[out.length - 1] = { ...out[out.length - 1], status: "warn", found: x(`${home.titleCount} tags <title> na página. ${out[out.length - 1].found}`, `${home.titleCount} <title> tags on the page. ${out[out.length - 1].found}`) };

  const d = home.metaDescription?.trim() ?? "";
  out.push(
    !d
      ? item("meta-description", "search", "Meta description", "fail", x("Sem meta description.", "No meta description."), x("O Google monta o resumo com trechos soltos da página, e a taxa de clique cai.", "Google builds the snippet from random bits of the page, and the click-through rate drops."))
      : d.length < 70 || d.length > 160
        ? item("meta-description", "search", "Meta description", "warn", x(`${d.length} caracteres (o ideal é 70 a 160): ${quote(d, 70)}`, `${d.length} characters (70 to 160 is ideal): ${quote(d, 70)}`), d.length > 160 ? x("O excesso é cortado no resultado da busca.", "The extra text gets cut off in the search results.") : x("Descrição curta convence pouco a clicar.", "A short description doesn't give people much reason to click."))
        : item("meta-description", "search", "Meta description", "pass", x(`${d.length} caracteres: ${quote(d, 70)}`, `${d.length} characters: ${quote(d, 70)}`), x("É o texto de venda do site no resultado da busca.", "It's your site's sales pitch in the search results.")),
  );

  const h1s = home.headings.filter((h) => h.level === 1);
  const h2 = home.headings.filter((h) => h.level === 2).length;
  const h3 = home.headings.filter((h) => h.level === 3).length;
  const h1Label = x("Título principal (H1)", "Main heading (H1)");
  out.push(
    h1s.length === 0
      ? item("h1", "search", h1Label, "fail", x("Nenhum H1 na página.", "No H1 on the page."), x("Sem H1, o Google e as IAs têm menos certeza sobre o assunto principal da página.", "Without an H1, Google and AI tools are less sure what the page is mainly about."))
      : h1s.length > 1
        ? item("h1", "search", h1Label, "warn", x(`${h1s.length} H1 na página: `, `${h1s.length} H1s on the page: `) + h1s.slice(0, 3).map((h) => quote(h.text, 40)).join(", "), x("Vários H1 diluem o assunto principal.", "Multiple H1s water down the main topic."))
        : item("h1", "search", h1Label, "pass", quote(h1s[0].text), x("Um H1 claro diz do que a página trata.", "A clear H1 says what the page is about.")),
  );
  const skip = headingSkip(home.headings);
  const counts = `${plural(h1s.length, "H1", "H1")} · ${plural(h2, "H2", "H2")} · ${plural(h3, "H3", "H3")}`;
  const hLabel = x("Hierarquia de subtítulos (H1 a H3)", "Heading structure (H1 to H3)");
  out.push(
    home.headings.length === 0
      ? item("headings", "search", hLabel, "warn", x("Nenhum H1, H2 ou H3 na página.", "No H1, H2 or H3 on the page."), x("Sem subtítulos, Google e IAs não enxergam a estrutura do conteúdo.", "Without headings, Google and AI tools can't see how the content is organized."))
      : skip
      ? item("headings", "search", hLabel, "warn", x(`${counts}. Pula nível: ${skip}.`, `${counts}. Skips a level: ${skip}.`), x("Subtítulos fora de ordem confundem a leitura da estrutura pelo Google e pelas IAs.", "Out-of-order headings confuse how Google and AI tools read the structure."))
      : h2 === 0 && home.wordCount > 300
        ? item("headings", "search", hLabel, "warn", x(`${counts}. Texto longo sem H2.`, `${counts}. Long text with no H2.`), x("Blocos de texto sem subtítulo são difíceis de citar por IAs e de escanear por pessoas.", "Blocks of text with no headings are hard for AI tools to quote and for people to skim."))
        : item("headings", "search", hLabel, "pass", counts, x("Estrutura em blocos facilita que IAs extraiam e citem trechos.", "A clear block structure makes it easy for AI tools to pull out and quote passages.")),
  );

  const canon = home.canonical;
  const sameOrigin = (u: string) => {
    try {
      return new URL(u).host.replace(/^www\./, "") === new URL(home.url).host.replace(/^www\./, "");
    } catch {
      return false;
    }
  };
  const canonLabel = x("Tag canonical", "Canonical tag");
  out.push(
    home.canonicalCount > 1
      ? item("canonical", "search", canonLabel, "fail", x(`${home.canonicalCount} canonicals diferentes na página.`, `${home.canonicalCount} different canonicals on the page.`), x("Com canonicals conflitantes o Google ignora todas e escolhe sozinho.", "With conflicting canonicals, Google ignores them all and picks on its own."))
      : !canon
        ? item("canonical", "search", canonLabel, "warn", x("Sem <link rel=\"canonical\">.", "No <link rel=\"canonical\">."), x("Sem canonical, versões com parâmetros (?utm=...) podem competir entre si no Google.", "Without a canonical, versions with parameters (?utm=...) can compete with each other on Google."))
        : !sameOrigin(canon)
          ? item("canonical", "search", canonLabel, "fail", x(`Aponta para outro domínio: ${canon}`, `Points to another domain: ${canon}`), x("Você está pedindo ao Google para indexar outro site no lugar deste.", "You're asking Google to index another site instead of this one."))
          : canon !== home.url
            ? item("canonical", "search", canonLabel, "warn", x(`Aponta para outra URL: ${canon}`, `Points to another URL: ${canon}`), x("A página inicial pede para ser trocada por outra no índice. Confira se é intencional.", "The homepage is asking to be replaced by another page in the index. Check that this is intentional."))
            : item("canonical", "search", canonLabel, "pass", canon, x("Diz ao Google qual é a versão oficial da página.", "Tells Google which version of the page is the official one.")),
  );

  const noindex = isNoindexPage(home);
  const idxLabel = x("Liberada para o Google (noindex)", "Open to Google (noindex)");
  out.push(
    noindex
      ? item("indexable", "search", idxLabel, "fail", x(`noindex em ${home.metaRobots ? "meta robots" : "X-Robots-Tag"}: ${home.metaRobots ?? home.xRobotsTag}`, `noindex in ${home.metaRobots ? "meta robots" : "X-Robots-Tag"}: ${home.metaRobots ?? home.xRobotsTag}`), x("A página inicial está pedindo para NÃO aparecer no Google.", "The homepage is asking NOT to show up on Google."))
      : item("indexable", "search", idxLabel, "pass", x("Sem noindex.", "No noindex."), x("A página pode ser indexada.", "The page can be indexed.")),
  );

  const s = home.social ?? {};
  const og = ["og:title", "og:description", "og:image"].filter((k) => s[k]);
  const ogLabel = x("OpenGraph (compartilhamento)", "OpenGraph (sharing)");
  out.push(
    og.length === 3
      ? item("open-graph", "search", ogLabel, "pass", x(`og:title, og:description e og:image presentes.`, "og:title, og:description and og:image are present."), x("Links compartilhados no WhatsApp, LinkedIn e redes saem com imagem e texto.", "Links shared on WhatsApp, LinkedIn and social media show up with an image and text."))
      : item("open-graph", "search", ogLabel, og.length === 0 ? "fail" : "warn", og.length === 0 ? x("Nenhuma tag og:*.", "No og:* tags.") : x(`Faltam: `, `Missing: `) + `${["og:title", "og:description", "og:image"].filter((k) => !s[k]).join(", ")}.`, x("Sem OpenGraph o link sai sem imagem ou com texto aleatório quando alguém compartilha.", "Without OpenGraph, the link shows up with no image or with random text when someone shares it.")),
  );

  const r = crawl.robots;
  const blocksAll = r.exists && !isAllowedByRobots(r, `${crawl.origin}/`);
  out.push(
    !r.exists
      ? item("robots", "search", "robots.txt", "warn", r.status ? x(`Não encontrado (HTTP ${r.status}).`, `Not found (HTTP ${r.status}).`) : x("Não encontrado.", "Not found."), x("Sem robots.txt os robôs não sabem onde está o sitemap nem o que evitar.", "Without robots.txt, crawlers don't know where the sitemap is or what to skip."))
      : blocksAll
        ? item("robots", "search", "robots.txt", "fail", x("Bloqueia o site inteiro (Disallow: /).", "Blocks the whole site (Disallow: /)."), x("O Google para de rastrear o site. É o erro mais grave possível de SEO técnico.", "Google stops crawling the site. It's the most serious technical SEO mistake there is."))
        : item("robots", "search", "robots.txt", "pass", r.sitemaps.length ? x(`Encontrado, declara ${plural(r.sitemaps.length, "sitemap", "sitemaps")}.`, `Found, lists ${plural(r.sitemaps.length, "sitemap", "sitemaps")}.`) : x("Encontrado (sem linha Sitemap:).", "Found (no Sitemap: line)."), x("Orienta Google e IAs sobre o que rastrear.", "Tells Google and AI tools what to crawl.")),
  );

  const sm = crawl.sitemap;
  const okSitemap = sm.sources.find((x) => x.status >= 200 && x.status < 300 && x.urlCount > 0) ?? (sm.urls.length ? sm.sources[0] : undefined);
  out.push(
    okSitemap || sm.urls.length
      ? item("sitemap", "search", "sitemap.xml", "pass", `${plural(sm.urls.length, "URL", "URLs")}${sm.truncated ? "+" : ""}${x(" em ", " in ")}${okSitemap?.url ?? "sitemap"}`, x("Ajuda o Google a achar todas as páginas, inclusive as novas.", "Helps Google find every page, including new ones."))
      : item("sitemap", "search", "sitemap.xml", "fail", sm.sources.length ? `${x("Não encontrado ou inválido em ", "Not found or invalid at ")}${sm.sources[0].url}${sm.sources[0].status ? ` (HTTP ${sm.sources[0].status})` : ""}.` : x("Não encontrado.", "Not found."), x("Sem sitemap, páginas novas ou pouco linkadas demoram a aparecer no Google.", "Without a sitemap, new or poorly linked pages take longer to show up on Google.")),
  );

  const ttfb = home.fetch.ttfbMs;
  out.push(
    item(
      "response-time",
      "search",
      x("Tempo de resposta do servidor", "Server response time"),
      ttfb <= 600 ? "pass" : ttfb <= 1500 ? "warn" : "fail",
      x(`${ttfb} ms até o primeiro byte · HTML de ${kb(home.fetch.bytes)}`, `${ttfb} ms to first byte · ${kb(home.fetch.bytes)} of HTML`),
      ttfb <= 600 ? x("Servidor responde rápido.", "The server responds quickly.") : x("Servidor lento atrasa tudo (LCP), reduz o rastreio do Google e faz robôs de IA desistirem.", "A slow server delays everything (LCP), cuts down Google's crawling and makes AI crawlers give up."),
    ),
  );

  const https = home.fetch.finalUrl.startsWith("https://");
  out.push(
    https
      ? item("https", "search", "HTTPS", "pass", x("Página servida em HTTPS.", "Page served over HTTPS."), x("HTTPS é requisito do Google e evita o alerta de \"não seguro\".", "Google requires HTTPS, and it avoids the \"not secure\" warning."))
      : item("https", "search", "HTTPS", "fail", x("Página servida em http://, sem criptografia.", "Page served over http://, with no encryption."), x("Navegadores marcam como \"não seguro\" e o Google rebaixa.", "Browsers flag it as \"not secure\" and Google ranks it lower.")),
  );

  // ---------- IA (GEO): ChatGPT, Perplexity, Gemini, Claude ----------
  const blocks = home.jsonLd;
  const invalid = blocks.filter((b) => !b.valid).length;
  const types = [...new Set(blocks.flatMap((b) => b.types))];
  const entity = types.some((x) => ENTITY_TYPES.test(x));
  const ldLabel = x("Dados estruturados (Schema JSON-LD)", "Structured data (Schema JSON-LD)");
  out.push(
    blocks.length === 0
      ? item("json-ld", "ai", ldLabel, home.hasMicrodata ? "warn" : "fail", home.hasMicrodata ? x("Só microdata, sem JSON-LD.", "Only microdata, no JSON-LD.") : x("Nenhum bloco JSON-LD.", "No JSON-LD blocks."), x("Sem schema, as IAs e o Google precisam adivinhar quem é a empresa, o que vende e onde atua. Reduz a chance de citação e de resultado rico.", "Without schema, AI tools and Google have to guess who the business is, what it sells and where it operates. That lowers the odds of being cited and of getting rich results."))
      : invalid
        ? item("json-ld", "ai", ldLabel, "fail", x(`${plural(invalid, "bloco inválido", "blocos inválidos")} de ${blocks.length}. Tipos: ${types.join(", ") || "nenhum"}.`, `${plural(invalid, "invalid block", "invalid blocks")} out of ${blocks.length}. Types: ${types.join(", ") || "none"}.`), x("JSON com erro é ignorado por inteiro pelo Google e pelas IAs.", "JSON with errors is ignored entirely by Google and AI tools."))
        : !entity
          ? item("json-ld", "ai", ldLabel, "warn", x(`Tipos: ${types.join(", ") || "sem @type"}. Falta Organization ou WebSite.`, `Types: ${types.join(", ") || "no @type"}. Organization or WebSite is missing.`), x("Sem Organization/WebSite, as IAs não ligam o site à marca, ao logo e às redes sociais.", "Without Organization/WebSite, AI tools don't connect the site to the brand, the logo and the social profiles."))
          : item("json-ld", "ai", ldLabel, "pass", x(`Tipos: ${types.join(", ")}.`, `Types: ${types.join(", ")}.`), x("Schema da entidade ajuda IAs a identificar e citar a marca.", "Entity schema helps AI tools identify and cite the brand.")),
  );

  const searchBlocked = blocked(crawl, AI_SEARCH_BOTS);
  const trainBlocked = blocked(crawl, AI_TRAINING_BOTS);
  const botsLabel = x("Acesso dos robôs de IA", "AI crawler access");
  out.push(
    searchBlocked.length
      ? item("ai-bots", "ai", botsLabel, "fail", x(`robots.txt bloqueia: ${searchBlocked.join(", ")}.`, `robots.txt blocks: ${searchBlocked.join(", ")}.`), x("Esses robôs buscam páginas para o ChatGPT, Perplexity e Claude citarem. Bloqueados, o site some das respostas.", "These crawlers fetch pages for ChatGPT, Perplexity and Claude to cite. If they're blocked, the site disappears from the answers."))
      : trainBlocked.length
        ? item("ai-bots", "ai", botsLabel, "warn", x(`Robôs de busca liberados; de treino bloqueados: ${trainBlocked.join(", ")}.`, `Search crawlers allowed; training crawlers blocked: ${trainBlocked.join(", ")}.`), x("Escolha válida, mas reduz o quanto os modelos conhecem a marca.", "A valid choice, but it limits how well the models know the brand."))
        : item("ai-bots", "ai", botsLabel, "pass", x("Nenhum robô de IA bloqueado no robots.txt.", "No AI crawlers blocked in robots.txt."), x("ChatGPT, Perplexity, Gemini e Claude podem ler o site.", "ChatGPT, Perplexity, Gemini and Claude can read the site.")),
  );

  const nojsLabel = x("Conteúdo legível sem JavaScript", "Content readable without JavaScript");
  out.push(
    home.jsShell
      ? item("no-js", "ai", nojsLabel, "fail", x(`Só ${home.wordCount} palavras no HTML: o conteúdo é montado por JavaScript.`, `Only ${home.wordCount} words in the HTML: the content is built by JavaScript.`), x("A maioria dos robôs de IA não roda JavaScript: para eles a página está vazia. Use renderização no servidor (SSR/SSG).", "Most AI crawlers don't run JavaScript, so to them the page is empty. Use server-side rendering (SSR/SSG)."))
      : home.wordCount < 150
        ? item("no-js", "ai", nojsLabel, "warn", x(`${home.wordCount} palavras de texto no HTML.`, `${home.wordCount} words of text in the HTML.`), x("Pouco texto dá às IAs pouco o que citar.", "Little text gives AI tools little to quote."))
        : item("no-js", "ai", nojsLabel, "pass", x(`${home.wordCount} palavras legíveis direto no HTML.`, `${home.wordCount} words readable straight from the HTML.`), x("Robôs de IA leem o conteúdo sem precisar rodar JavaScript.", "AI crawlers can read the content without running JavaScript.")),
  );

  if (home.nosnippet) {
    out.push(item("nosnippet", "ai", x("Permite trechos (snippet)", "Allows snippets"), "fail", `meta robots: ${home.metaRobots}`, x("nosnippet tira o site dos resumos do Google e das respostas de IA.", "nosnippet keeps the site out of Google's summaries and out of AI answers.")));
  }

  const llms = crawl.probes?.llmsTxt;
  const hasLlms = !!llms && llms.status >= 200 && llms.status < 300 && !!llms.body && !/<html/i.test(llms.body.slice(0, 500));
  if (llms) {
    out.push(
      hasLlms
        ? item("llms-txt", "ai", "llms.txt", "pass", x(`Encontrado em ${llms.url}.`, `Found at ${llms.url}.`), x("Resumo do site feito para IAs lerem.", "A summary of the site written for AI tools to read."))
        : item("llms-txt", "ai", "llms.txt", "warn", x("Não encontrado.", "Not found."), x("Opcional e ainda novo, mas é um atalho barato para orientar as IAs sobre as páginas mais importantes.", "Optional and still new, but it's a cheap shortcut to point AI tools to your most important pages.")),
    );
  }

  return out;
}

/** Roda a análise rápida e devolve a prévia grátis com o checklist. */
export async function quickAudit(url: string, options: Partial<CrawlOptions> = {}, lang: Lang = "pt"): Promise<FreeAuditPreview> {
  const started = Date.now();
  const crawl = await crawlSite(url, { ...QUICK_CRAWL, pageSpeedLocale: lang === "en" ? "en" : "pt_BR", ...options });
  const report = buildReport(crawl, await runChecks(crawl, ALL_CHECKS, lang), {}, lang);
  return { ...toFreePreview(report), checklist: buildChecklist(crawl, lang), durationMs: Date.now() - started, lang };
}
