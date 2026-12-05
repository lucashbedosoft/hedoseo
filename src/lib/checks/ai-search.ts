/**
 * Ampliação v2: preparo para busca com IA (ChatGPT, Perplexity, Gemini, AI Overviews, Claude).
 * Robôs de IA em geral não rodam JavaScript, respeitam robots.txt e preferem conteúdo
 * bem dividido, com autor, data e fonte clara.
 */
import { hasOwnGroup, isAllowedByRobots, rulesFor } from "../crawler/robots";
import { isArticle } from "./article";
import { ANSWER_MIN_WORDS, LLMS_TXT_MAX_LINKS } from "./limits";
import { hasH1 } from "./onpage";
import { defineCheck, homeIf, isIndexable, pagesWhere, v2, type CheckContext } from "./types";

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
    // bloquear treino é escolha legítima e não tira o site das respostas com busca: não pesa na nota
    advisory: true,
    title: "robots.txt bloqueia robôs de treino de IA",
    description: "O site bloqueia robôs que coletam conteúdo para treinar IAs. É uma escolha válida e não tira o site das respostas com busca.",
    recommendation: "Mantenha se for intencional: bloquear esses robôs não tira o site das respostas com busca nem da Busca do Google. Se preferir permitir o treino, libere GPTBot, ClaudeBot e o controle Google-Extended.",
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
    advisory: true,
    title: "Sem /llms.txt (opcional)",
    description:
      "O llms.txt é uma proposta de resumo do site em texto simples para IAs. Nenhuma das grandes (Google, OpenAI, Anthropic) confirmou que usa o arquivo para buscar ou citar sites, e o Google disse que não usa. É barato ter, mas não muda como o site aparece.",
    recommendation: "Se quiser, crie /llms.txt com o nome da empresa, uma frase do que faz e a lista das páginas principais. Não é prioridade.",
    run: ({ crawl }) => {
      const l = crawl.probes?.llmsTxt;
      return { affectedUrls: l && (l.status === 404 || l.status === 410) ? [l.url] : [] };
    },
  }),
  v2({
    id: "llms-txt-invalid",
    category: "ai-search",
    severity: "notice",
    advisory: true,
    title: "/llms.txt fora do formato",
    description: "O arquivo existe, mas não segue o formato da proposta (um título com \"# Nome\" na primeira linha e links em Markdown). Como o llms.txt é opcional, é só uma dica.",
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
    description:
      "O HTML que o servidor entrega tem pouco ou nenhum texto, e a página é montada por JavaScript (há um esqueleto vazio esperando o conteúdo). Robôs de IA (ChatGPT, Perplexity, Claude) em geral não rodam JavaScript e veem só esse pouco texto; o Google vê, mas com atraso.",
    recommendation: "Ative renderização no servidor (SSR) ou geração estática (SSG) no framework do site, ou use um serviço de pré-renderização.",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => !!p.jsShell && !p.hasNoscript);
      const ex = pages[0];
      return {
        affectedUrls: pages.map((p) => p.url),
        description: ex
          ? {
              pt: `O HTML que o servidor entrega tem pouco texto (${ex.wordCount} ${ex.wordCount === 1 ? "palavra" : "palavras"} em ${ex.url})${ex.jsFramework ? ` e a página é montada por JavaScript (${ex.jsFramework})` : ""}: o resto do conteúdo só aparece depois que o JavaScript roda. Robôs de IA (ChatGPT, Perplexity, Claude) em geral não rodam JavaScript e veem só esse pouco texto; o Google vê, mas com atraso.`,
              en: `The HTML the server sends has little text (${ex.wordCount} ${ex.wordCount === 1 ? "word" : "words"} on ${ex.url})${ex.jsFramework ? ` and the page is assembled by JavaScript (${ex.jsFramework})` : ""}: the rest of the content only shows up after JavaScript runs. AI crawlers (ChatGPT, Perplexity, Claude) generally don't run JavaScript and only see that little text; Google sees it, but later.`,
            }
          : undefined,
      };
    },
  }),
  defineCheck({
    id: "h1-js-only",
    category: "ai-search",
    severity: "notice",
    since: 3,
    title: "Título principal (H1) só aparece depois do JavaScript",
    description:
      "O HTML que o servidor entrega não tem H1, e a página é montada por JavaScript. Se o título principal aparece no navegador, ele só surge depois que o JavaScript roda: o Google costuma ver, mas robôs de IA que não rodam JavaScript não veem.",
    recommendation:
      "Abra a página no navegador e confira se há um título principal. Se houver, faça ele sair já no HTML do servidor (renderização no servidor). Se não houver, adicione um H1 que resuma a página.",
    // página quase vazia (esqueleto) já sai em ai-js-dependent, que cobre o H1 junto
    run: (ctx: CheckContext) => pagesWhere(ctx, (p) => !hasH1(p) && !!p.jsFramework && !p.jsShell),
  }),
  v2({
    id: "ai-long-blocks",
    category: "ai-search",
    severity: "notice",
    advisory: true,
    title: "Blocos de texto muito longos sem subtítulo",
    description: "Há trechos com mais de 400 palavras seguidas sem nenhum subtítulo. Não é regra do Google; é uma dica: textos divididos com subtítulos claros são mais fáceis de ler e de citar por IAs.",
    recommendation: "Quebre o texto em seções com H2/H3 que façam uma pergunta e responda logo abaixo, em 2 a 4 frases.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.longestUnbrokenText ?? 0) > 400),
  }),
  v2({
    id: "ai-outdated-content",
    category: "ai-search",
    severity: "notice",
    advisory: true,
    title: "Artigos sem atualização há mais de 2 anos",
    description:
      "Pela data declarada, estes artigos não são atualizados há mais de 2 anos. Conteúdo que não muda (história, conceitos) não precisa de data nova; em assuntos que mudam (preços, leis, tecnologia), informação antiga perde espaço para a recente.",
    recommendation: "Se o assunto mudou, revise os dados, atualize o texto e a data de modificação (dateModified). Não troque só a data.",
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
    // structured-data-no-organization já pesa na nota quando a home não diz quem é a empresa
    advisory: true,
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
    advisory: true,
    title: "Poucas páginas com texto longo",
    description: "Menos de um terço das páginas indexáveis analisadas tem 300 palavras ou mais. Tamanho não é regra; é uma dica: IAs tendem a citar páginas que respondem a pergunta por completo.",
    recommendation: "Crie páginas que respondam às perguntas dos seus clientes, com 300+ palavras e subtítulos claros.",
    run: (ctx) => {
      const idx = ctx.htmlPages.filter(isIndexable);
      if (idx.length < 3) return { affectedUrls: [] };
      const rich = idx.filter((p) => p.wordCount >= 300).length;
      const home = ctx.htmlPages.find((p) => p.depth === 0) ?? idx[0];
      return rich / idx.length < 1 / 3 ? { affectedUrls: [home.url] } : { affectedUrls: [] };
    },
  }),
  defineCheck({
    id: "llms-txt-broken-links",
    category: "ai-search",
    severity: "notice",
    since: 4,
    // llms.txt é opcional (ver llms-txt-missing): link quebrado nele é dica, sem peso na nota
    advisory: true,
    title: "/llms.txt aponta para páginas com erro ou noindex",
    description: `Testamos até ${LLMS_TXT_MAX_LINKS} links do próprio site listados no /llms.txt: alguns respondem com erro (4xx/5xx) ou têm noindex. Uma IA que siga o arquivo cai numa página que não existe ou que o site pediu para não indexar.`,
    recommendation: "Corrija ou tire do /llms.txt os links quebrados e os de páginas com noindex. Liste só páginas que estão no ar e que você quer ver citadas.",
    run: ({ crawl }) => {
      const bad = (crawl.probes?.llmsTxtLinks ?? []).filter((l) => l.status >= 400 || l.noindex);
      const ex = bad.slice(0, 3).map((l) => `${l.url} (${l.status >= 400 ? l.status : "noindex"})`).join(", ");
      return {
        affectedUrls: bad.map((l) => l.url),
        description: bad.length
          ? {
              pt: `Links do /llms.txt com erro ou noindex: ${ex}. Uma IA que siga o arquivo cai numa página que não existe ou que o site pediu para não indexar.`,
              en: `/llms.txt links with an error or noindex: ${ex}. An AI tool that follows the file lands on a page that doesn't exist or that the site asked not to index.`,
            }
          : undefined,
      };
    },
  }),
  defineCheck({
    id: "ai-question-unanswered",
    category: "ai-search",
    severity: "notice",
    since: 4,
    advisory: true,
    title: "Subtítulos em forma de pergunta sem resposta logo abaixo",
    description: `Há H2/H3 que fazem uma pergunta, mas o texto até o próximo subtítulo tem menos de ${ANSWER_MIN_WORDS} palavras. Não é regra do Google; é uma dica: IAs citam o trecho logo abaixo da pergunta, e sem uma resposta direta ali elas procuram em outro site.`,
    recommendation: "Logo abaixo de cada pergunta, responda direto em 2 a 4 frases (40 a 60 palavras) e só depois detalhe.",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => isIndexable(p) && (p.unansweredQuestions ?? []).length > 0);
      const ex = pages[0]?.unansweredQuestions?.[0];
      return {
        affectedUrls: pages.map((p) => p.url),
        description: ex
          ? {
              pt: `Há H2/H3 em forma de pergunta com menos de ${ANSWER_MIN_WORDS} palavras de resposta até o próximo subtítulo (ex.: "${ex}" em ${pages[0].url}). Não é regra do Google; é uma dica: IAs citam o trecho logo abaixo da pergunta.`,
              en: `There are question-style H2/H3s with fewer than ${ANSWER_MIN_WORDS} words of answer before the next subheading (e.g. "${ex}" on ${pages[0].url}). It isn't a Google rule; it's a tip: AI tools quote the passage right below the question.`,
            }
          : undefined,
      };
    },
  }),
];
