/**
 * Análise grátis da home: rápida (poucos segundos) e sem custo de IA.
 * Usa o mesmo crawler e os mesmos checks da auditoria completa, com limites curtos
 * (poucas páginas, sem PageSpeed), e monta um checklist explícito da página inicial.
 */
import { buildReport, runChecks } from "./audit";
import { AI_SEARCH_BOTS, AI_TRAINING_BOTS } from "./checks/ai-search";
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
export function buildChecklist(crawl: CrawlResult): ChecklistItem[] {
  const home = crawl.pages.find((p) => p.depth === 0) ?? crawl.pages[0];
  if (!home) return [];
  const out: ChecklistItem[] = [];

  // ---------- Busca (Google, Bing) ----------
  const t = home.title?.trim() ?? "";
  out.push(
    !t
      ? item("title", "search", "Título da página (title)", "fail", "Sem <title>.", "O Google inventa um título a partir do conteúdo, quase sempre pior, e o clique cai.")
      : t.length < 30 || t.length > 60
        ? item("title", "search", "Título da página (title)", "warn", `${quote(t)} (${t.length} caracteres; o ideal é 30 a 60)`, t.length > 60 ? "Acima de ~60 caracteres o Google corta o título no resultado." : "Título curto desperdiça espaço para a palavra-chave e o diferencial.")
        : item("title", "search", "Título da página (title)", "pass", `${quote(t)} (${t.length} caracteres)`, "Título é o fator on-page mais forte e é o que aparece no resultado."),
  );
  if (home.titleCount > 1) out[out.length - 1] = { ...out[out.length - 1], status: "warn", found: `${home.titleCount} tags <title> na página. ${out[out.length - 1].found}` };

  const d = home.metaDescription?.trim() ?? "";
  out.push(
    !d
      ? item("meta-description", "search", "Meta description", "fail", "Sem meta description.", "O Google monta o resumo com trechos soltos da página, e a taxa de clique cai.")
      : d.length < 70 || d.length > 160
        ? item("meta-description", "search", "Meta description", "warn", `${d.length} caracteres (o ideal é 70 a 160): ${quote(d, 70)}`, d.length > 160 ? "O excesso é cortado no resultado da busca." : "Descrição curta convence pouco a clicar.")
        : item("meta-description", "search", "Meta description", "pass", `${d.length} caracteres: ${quote(d, 70)}`, "É o texto de venda do site no resultado da busca."),
  );

  const h1s = home.headings.filter((h) => h.level === 1);
  const h2 = home.headings.filter((h) => h.level === 2).length;
  const h3 = home.headings.filter((h) => h.level === 3).length;
  out.push(
    h1s.length === 0
      ? item("h1", "search", "Título principal (H1)", "fail", "Nenhum H1 na página.", "Sem H1, o Google e as IAs têm menos certeza sobre o assunto principal da página.")
      : h1s.length > 1
        ? item("h1", "search", "Título principal (H1)", "warn", `${h1s.length} H1 na página: ${h1s.slice(0, 3).map((h) => quote(h.text, 40)).join(", ")}`, "Vários H1 diluem o assunto principal.")
        : item("h1", "search", "Título principal (H1)", "pass", quote(h1s[0].text), "Um H1 claro diz do que a página trata."),
  );
  const skip = headingSkip(home.headings);
  const counts = `${plural(h1s.length, "H1", "H1")} · ${plural(h2, "H2", "H2")} · ${plural(h3, "H3", "H3")}`;
  out.push(
    home.headings.length === 0
      ? item("headings", "search", "Hierarquia de subtítulos (H1 a H3)", "warn", "Nenhum H1, H2 ou H3 na página.", "Sem subtítulos, Google e IAs não enxergam a estrutura do conteúdo.")
      : skip
      ? item("headings", "search", "Hierarquia de subtítulos (H1 a H3)", "warn", `${counts}. Pula nível: ${skip}.`, "Subtítulos fora de ordem confundem a leitura da estrutura pelo Google e pelas IAs.")
      : h2 === 0 && home.wordCount > 300
        ? item("headings", "search", "Hierarquia de subtítulos (H1 a H3)", "warn", `${counts}. Texto longo sem H2.`, "Blocos de texto sem subtítulo são difíceis de citar por IAs e de escanear por pessoas.")
        : item("headings", "search", "Hierarquia de subtítulos (H1 a H3)", "pass", counts, "Estrutura em blocos facilita que IAs extraiam e citem trechos."),
  );

  const canon = home.canonical;
  const sameOrigin = (u: string) => {
    try {
      return new URL(u).host.replace(/^www\./, "") === new URL(home.url).host.replace(/^www\./, "");
    } catch {
      return false;
    }
  };
  out.push(
    home.canonicalCount > 1
      ? item("canonical", "search", "Tag canonical", "fail", `${home.canonicalCount} canonicals diferentes na página.`, "Com canonicals conflitantes o Google ignora todas e escolhe sozinho.")
      : !canon
        ? item("canonical", "search", "Tag canonical", "warn", "Sem <link rel=\"canonical\">.", "Sem canonical, versões com parâmetros (?utm=...) podem competir entre si no Google.")
        : !sameOrigin(canon)
          ? item("canonical", "search", "Tag canonical", "fail", `Aponta para outro domínio: ${canon}`, "Você está pedindo ao Google para indexar outro site no lugar deste.")
          : canon !== home.url
            ? item("canonical", "search", "Tag canonical", "warn", `Aponta para outra URL: ${canon}`, "A página inicial pede para ser trocada por outra no índice. Confira se é intencional.")
            : item("canonical", "search", "Tag canonical", "pass", canon, "Diz ao Google qual é a versão oficial da página."),
  );

  const noindex = isNoindexPage(home);
  out.push(
    noindex
      ? item("indexable", "search", "Liberada para o Google (noindex)", "fail", `noindex em ${home.metaRobots ? "meta robots" : "X-Robots-Tag"}: ${home.metaRobots ?? home.xRobotsTag}`, "A página inicial está pedindo para NÃO aparecer no Google.")
      : item("indexable", "search", "Liberada para o Google (noindex)", "pass", "Sem noindex.", "A página pode ser indexada."),
  );

  const s = home.social ?? {};
  const og = ["og:title", "og:description", "og:image"].filter((k) => s[k]);
  out.push(
    og.length === 3
      ? item("open-graph", "search", "OpenGraph (compartilhamento)", "pass", `og:title, og:description e og:image presentes.`, "Links compartilhados no WhatsApp, LinkedIn e redes saem com imagem e texto.")
      : item("open-graph", "search", "OpenGraph (compartilhamento)", og.length === 0 ? "fail" : "warn", og.length === 0 ? "Nenhuma tag og:*." : `Faltam: ${["og:title", "og:description", "og:image"].filter((k) => !s[k]).join(", ")}.`, "Sem OpenGraph o link sai sem imagem ou com texto aleatório quando alguém compartilha."),
  );

  const r = crawl.robots;
  const blocksAll = r.exists && !isAllowedByRobots(r, `${crawl.origin}/`);
  out.push(
    !r.exists
      ? item("robots", "search", "robots.txt", "warn", r.status ? `Não encontrado (HTTP ${r.status}).` : "Não encontrado.", "Sem robots.txt os robôs não sabem onde está o sitemap nem o que evitar.")
      : blocksAll
        ? item("robots", "search", "robots.txt", "fail", "Bloqueia o site inteiro (Disallow: /).", "O Google para de rastrear o site. É o erro mais grave possível de SEO técnico.")
        : item("robots", "search", "robots.txt", "pass", r.sitemaps.length ? `Encontrado, declara ${plural(r.sitemaps.length, "sitemap", "sitemaps")}.` : "Encontrado (sem linha Sitemap:).", "Orienta Google e IAs sobre o que rastrear."),
  );

  const sm = crawl.sitemap;
  const okSitemap = sm.sources.find((x) => x.status >= 200 && x.status < 300 && x.urlCount > 0) ?? (sm.urls.length ? sm.sources[0] : undefined);
  out.push(
    okSitemap || sm.urls.length
      ? item("sitemap", "search", "sitemap.xml", "pass", `${plural(sm.urls.length, "URL", "URLs")}${sm.truncated ? "+" : ""} em ${okSitemap?.url ?? "sitemap"}`, "Ajuda o Google a achar todas as páginas, inclusive as novas.")
      : item("sitemap", "search", "sitemap.xml", "fail", sm.sources.length ? `Não encontrado ou inválido em ${sm.sources[0].url}${sm.sources[0].status ? ` (HTTP ${sm.sources[0].status})` : ""}.` : "Não encontrado.", "Sem sitemap, páginas novas ou pouco linkadas demoram a aparecer no Google."),
  );

  const ttfb = home.fetch.ttfbMs;
  out.push(
    item(
      "response-time",
      "search",
      "Tempo de resposta do servidor",
      ttfb <= 600 ? "pass" : ttfb <= 1500 ? "warn" : "fail",
      `${ttfb} ms até o primeiro byte · HTML de ${kb(home.fetch.bytes)}`,
      ttfb <= 600 ? "Servidor responde rápido." : "Servidor lento atrasa tudo (LCP), reduz o rastreio do Google e faz robôs de IA desistirem.",
    ),
  );

  const https = home.fetch.finalUrl.startsWith("https://");
  out.push(
    https
      ? item("https", "search", "HTTPS", "pass", "Página servida em HTTPS.", "HTTPS é requisito do Google e evita o alerta de \"não seguro\".")
      : item("https", "search", "HTTPS", "fail", "Página servida em http://, sem criptografia.", "Navegadores marcam como \"não seguro\" e o Google rebaixa."),
  );

  // ---------- IA (GEO): ChatGPT, Perplexity, Gemini, Claude ----------
  const blocks = home.jsonLd;
  const invalid = blocks.filter((b) => !b.valid).length;
  const types = [...new Set(blocks.flatMap((b) => b.types))];
  const entity = types.some((x) => ENTITY_TYPES.test(x));
  out.push(
    blocks.length === 0
      ? item("json-ld", "ai", "Dados estruturados (Schema JSON-LD)", home.hasMicrodata ? "warn" : "fail", home.hasMicrodata ? "Só microdata, sem JSON-LD." : "Nenhum bloco JSON-LD.", "Sem schema, as IAs e o Google precisam adivinhar quem é a empresa, o que vende e onde atua. Reduz a chance de citação e de resultado rico.")
      : invalid
        ? item("json-ld", "ai", "Dados estruturados (Schema JSON-LD)", "fail", `${plural(invalid, "bloco inválido", "blocos inválidos")} de ${blocks.length}. Tipos: ${types.join(", ") || "nenhum"}.`, "JSON com erro é ignorado por inteiro pelo Google e pelas IAs.")
        : !entity
          ? item("json-ld", "ai", "Dados estruturados (Schema JSON-LD)", "warn", `Tipos: ${types.join(", ") || "sem @type"}. Falta Organization ou WebSite.`, "Sem Organization/WebSite, as IAs não ligam o site à marca, ao logo e às redes sociais.")
          : item("json-ld", "ai", "Dados estruturados (Schema JSON-LD)", "pass", `Tipos: ${types.join(", ")}.`, "Schema da entidade ajuda IAs a identificar e citar a marca."),
  );

  const searchBlocked = blocked(crawl, AI_SEARCH_BOTS);
  const trainBlocked = blocked(crawl, AI_TRAINING_BOTS);
  out.push(
    searchBlocked.length
      ? item("ai-bots", "ai", "Acesso dos robôs de IA", "fail", `robots.txt bloqueia: ${searchBlocked.join(", ")}.`, "Esses robôs buscam páginas para o ChatGPT, Perplexity e Claude citarem. Bloqueados, o site some das respostas.")
      : trainBlocked.length
        ? item("ai-bots", "ai", "Acesso dos robôs de IA", "warn", `Robôs de busca liberados; de treino bloqueados: ${trainBlocked.join(", ")}.`, "Escolha válida, mas reduz o quanto os modelos conhecem a marca.")
        : item("ai-bots", "ai", "Acesso dos robôs de IA", "pass", "Nenhum robô de IA bloqueado no robots.txt.", "ChatGPT, Perplexity, Gemini e Claude podem ler o site."),
  );

  out.push(
    home.jsShell
      ? item("no-js", "ai", "Conteúdo legível sem JavaScript", "fail", `Só ${home.wordCount} palavras no HTML: o conteúdo é montado por JavaScript.`, "A maioria dos robôs de IA não roda JavaScript: para eles a página está vazia. Use renderização no servidor (SSR/SSG).")
      : home.wordCount < 150
        ? item("no-js", "ai", "Conteúdo legível sem JavaScript", "warn", `${home.wordCount} palavras de texto no HTML.`, "Pouco texto dá às IAs pouco o que citar.")
        : item("no-js", "ai", "Conteúdo legível sem JavaScript", "pass", `${home.wordCount} palavras legíveis direto no HTML.`, "Robôs de IA leem o conteúdo sem precisar rodar JavaScript."),
  );

  if (home.nosnippet) {
    out.push(item("nosnippet", "ai", "Permite trechos (snippet)", "fail", `meta robots: ${home.metaRobots}`, "nosnippet tira o site dos resumos do Google e das respostas de IA."));
  }

  const llms = crawl.probes?.llmsTxt;
  const hasLlms = !!llms && llms.status >= 200 && llms.status < 300 && !!llms.body && !/<html/i.test(llms.body.slice(0, 500));
  if (llms) {
    out.push(
      hasLlms
        ? item("llms-txt", "ai", "llms.txt", "pass", `Encontrado em ${llms.url}.`, "Resumo do site feito para IAs lerem.")
        : item("llms-txt", "ai", "llms.txt", "warn", "Não encontrado.", "Opcional e ainda novo, mas é um atalho barato para orientar as IAs sobre as páginas mais importantes."),
    );
  }

  return out;
}

/** Roda a análise rápida e devolve a prévia grátis com o checklist. */
export async function quickAudit(url: string, options: Partial<CrawlOptions> = {}): Promise<FreeAuditPreview> {
  const started = Date.now();
  const crawl = await crawlSite(url, { ...QUICK_CRAWL, ...options });
  const report = buildReport(crawl, await runChecks(crawl));
  return { ...toFreePreview(report), checklist: buildChecklist(crawl), durationMs: Date.now() - started };
}
