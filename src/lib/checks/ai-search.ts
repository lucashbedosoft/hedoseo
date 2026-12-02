/**
 * Ampliação v2: preparo para busca com IA (ChatGPT, Perplexity, Gemini, AI Overviews, Claude).
 * Robôs de IA em geral não rodam JavaScript, respeitam robots.txt e preferem conteúdo
 * bem dividido, com autor, data e fonte clara.
 */
import { hasOwnGroup, isAllowedByRobots, rulesFor } from "../crawler/robots";
import { isArticle } from "./content";
import { homeIf, isIndexable, pagesWhere, v2, type CheckContext } from "./types";

/** Robôs que buscam páginas para responder perguntas em tempo real (tirar o site daqui = sumir das respostas). */
export const AI_SEARCH_BOTS = ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "Claude-User", "Applebot", "DuckAssistBot"];
/** Robôs que coletam conteúdo para treinar modelos (bloquear é uma escolha legítima). */
export const AI_TRAINING_BOTS = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "meta-externalagent", "Bytespider"];

function blockedBots(ctx: CheckContext, bots: string[]): string[] {
  const { robots, origin } = ctx.crawl;
  return bots.filter((b) => {
    const own = hasOwnGroup(robots, b);
    // sem grupo próprio, só conta se o "*" bloqueia tudo (isso já é outro check, mais grave)
    return own && !isAllowedByRobots(robots, `${origin}/`, rulesFor(robots, b));
  });
}

const twoYearsAgo = () => Date.now() - 730 * 86_400_000;

export const aiSearchChecks = [
  v2({
    id: "ai-search-bots-blocked",
    category: "ai-search",
    severity: "warning",
    title: "robots.txt bloqueia robôs de busca com IA",
    description: "O robots.txt proíbe robôs que o ChatGPT, o Perplexity ou o Claude usam para buscar páginas na hora de responder. O site deixa de ser citado nessas respostas.",
    recommendation: "Libere estes robôs no robots.txt (você pode continuar bloqueando os robôs de treino, como GPTBot).",
    run: (ctx) => {
      const b = blockedBots(ctx, AI_SEARCH_BOTS);
      return {
        affectedUrls: b.length ? [ctx.crawl.robots.url] : [],
        description: b.length
          ? {
              pt: `O robots.txt bloqueia: ${b.join(", ")}. Esses robôs buscam páginas para o ChatGPT, Perplexity, Claude e Siri citarem nas respostas.`,
              en: `robots.txt blocks: ${b.join(", ")}. These bots fetch pages so ChatGPT, Perplexity, Claude and Siri can cite them in their answers.`,
            }
          : undefined,
      };
    },
  }),
  v2({
    id: "ai-training-bots-blocked",
    category: "ai-search",
    severity: "notice",
    title: "robots.txt bloqueia robôs de treino de IA",
    description: "O site bloqueia robôs que coletam conteúdo para treinar IAs. É uma escolha válida, mas reduz as chances de a marca ser conhecida pelos modelos.",
    recommendation: "Mantenha se for intencional. Se quiser que as IAs conheçam a sua marca, libere pelo menos GPTBot e Google-Extended.",
    run: (ctx) => {
      const b = blockedBots(ctx, AI_TRAINING_BOTS);
      return {
        affectedUrls: b.length ? [ctx.crawl.robots.url] : [],
        description: b.length ? { pt: `Robôs de treino bloqueados: ${b.join(", ")}.`, en: `Blocked training bots: ${b.join(", ")}.` } : undefined,
      };
    },
  }),
  v2({
    id: "llms-txt-missing",
    category: "ai-search",
    severity: "notice",
    title: "Sem /llms.txt",
    description: "O llms.txt é um resumo do site em texto simples, feito para IAs: quem você é, o que oferece e quais páginas importam. Ainda é recente, mas já é lido por várias ferramentas.",
    recommendation: "Crie /llms.txt com o nome da empresa, uma frase do que faz e a lista das páginas principais.",
    run: ({ crawl }) => {
      const l = crawl.probes?.llmsTxt;
      return { affectedUrls: l && (l.status === 404 || l.status === 410) ? [l.url] : [] };
    },
  }),
  v2({
    id: "llms-txt-invalid",
    category: "ai-search",
    severity: "notice",
    title: "/llms.txt fora do formato",
    description: "O arquivo existe, mas não segue o formato esperado (um título com \"# Nome\" na primeira linha e links em Markdown).",
    recommendation: "Comece com \"# Nome da empresa\", depois \"> resumo\" e uma lista de links \"- [Página](https://...)\".",
    run: ({ crawl }) => {
      const l = crawl.probes?.llmsTxt;
      if (!l || l.status !== 200) return { affectedUrls: [] };
      const body = (l.body ?? "").trim();
      const ok = /^#\s+\S/.test(body) && !/^<!doctype|^<html/i.test(body);
      return { affectedUrls: ok ? [] : [l.url] };
    },
  }),
  v2({
    id: "ai-nosnippet",
    category: "ai-search",
    severity: "warning",
    title: "Páginas proíbem trechos (nosnippet)",
    description: "Com nosnippet ou max-snippet:0, o Google não usa a página nos resumos de IA (AI Overviews) nem mostra o texto embaixo do link.",
    recommendation: "Remova nosnippet da meta robots. Para esconder só um pedaço, use data-nosnippet nesse trecho.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.nosnippet || /nosnippet|max-snippet\s*:\s*0\b/i.test(p.xRobotsTag ?? "")),
  }),
  v2({
    id: "ai-js-dependent",
    category: "ai-search",
    severity: "warning",
    title: "Conteúdo só aparece com JavaScript",
    description: "O HTML que o servidor entrega está quase vazio: o texto só aparece depois que o JavaScript roda. Robôs de IA (ChatGPT, Perplexity, Claude) não rodam JavaScript e veem a página em branco; o Google vê com atraso.",
    recommendation: "Ative renderização no servidor (SSR) ou geração estática (SSG) no framework do site, ou use um serviço de pré-renderização.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.jsShell && !p.hasNoscript),
  }),
  v2({
    id: "ai-long-blocks",
    category: "ai-search",
    severity: "notice",
    title: "Blocos de texto muito longos sem subtítulo",
    description: "Há trechos com mais de 400 palavras seguidas sem nenhum subtítulo. IAs e o Google preferem respostas curtas embaixo de um título claro (estilo pergunta e resposta).",
    recommendation: "Quebre o texto em seções com H2/H3 que façam uma pergunta e responda logo abaixo, em 2 a 4 frases.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.longestUnbrokenText ?? 0) > 400),
  }),
  v2({
    id: "ai-outdated-content",
    category: "ai-search",
    severity: "notice",
    title: "Conteúdo sem atualização há mais de 2 anos",
    description: "Pela data declarada, estes artigos não são atualizados há mais de 2 anos. IAs e o Google favorecem informação recente.",
    recommendation: "Revise os dados, atualize o texto e a data de modificação (dateModified).",
    run: (ctx) =>
      pagesWhere(ctx, (p) => {
        if (!isArticle(p)) return false;
        const d = Date.parse(p.modifiedTime ?? "") || Date.parse(String((p.schema ?? []).find((s) => s.props.dateModified)?.props.dateModified ?? "")) || Date.parse(p.publishedTime ?? "");
        return Number.isFinite(d) && d > 0 && d < twoYearsAgo();
      }),
  }),
  v2({
    id: "ai-no-entity-schema",
    category: "ai-search",
    severity: "notice",
    title: "Site não diz às IAs quem é a empresa",
    description: "Nenhuma página declara Organization ou LocalBusiness com nome e site. É assim que IAs ligam o site à marca quando alguém pergunta por ela.",
    recommendation: "Adicione JSON-LD Organization (ou LocalBusiness) na home, com name, url, logo e sameAs.",
    run: (ctx) =>
      homeIf(ctx, () => !ctx.htmlPages.some((p) => (p.schema ?? []).some((s) => /^(Organization|Corporation|LocalBusiness|Store|Restaurant|ProfessionalService)$/.test(s.type)))),
  }),
  v2({
    id: "ai-thin-indexable",
    category: "ai-search",
    severity: "notice",
    title: "Poucas páginas com conteúdo suficiente para ser citado",
    description: "Menos de um terço das páginas indexáveis tem 300 palavras ou mais. IAs citam páginas que respondem a pergunta por completo.",
    recommendation: "Crie páginas que respondam às perguntas dos seus clientes, com 300+ palavras e subtítulos claros.",
    run: (ctx) => {
      const idx = ctx.htmlPages.filter(isIndexable);
      if (idx.length < 3) return { affectedUrls: [] };
      const rich = idx.filter((p) => p.wordCount >= 300).length;
      const home = ctx.htmlPages.find((p) => p.depth === 0) ?? idx[0];
      return rich / idx.length < 1 / 3 ? { affectedUrls: [home.url] } : { affectedUrls: [] };
    },
  }),
];
