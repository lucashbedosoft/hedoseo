/** Ampliação v2: conteúdo, títulos, duplicidade, HTML básico e sinais de confiança (E-E-A-T). */
import type { PageData } from "../crawler/types";
import { hamming, isAboutLink, isPrivacyLink } from "../crawler/parse";
import { isArticle, pageArticleNodes, present } from "./article";
import { homePage, isIndexable, pagesWhere, v2, type CheckContext } from "./types";

const norm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const h1Of = (p: PageData) => p.headings.find((h) => h.level === 1 && h.text.trim())?.text ?? null;

export { isArticle };

/** Algum link do site leva a uma página cujo endereço ou texto casa com o padrão. */
function siteLinksTo(ctx: CheckContext, re: RegExp, opts: { external?: boolean } = {}): boolean {
  return ctx.htmlPages.some((p) =>
    p.links.some((l) => {
      if (!l.internal && !opts.external) return false;
      let path = "";
      try {
        path = decodeURIComponent(new URL(l.url).pathname);
      } catch {
        path = l.url;
      }
      // para fora do site, só o texto do link ou um caminho bem claro contam (privacidade.globo.com, semrush.com/.../privacy-policy)
      return re.test(path) || re.test(l.text) || (!l.internal && re.test(new URL(l.url).hostname));
    }),
  );
}

/** A home depende de JavaScript para montar menu e rodapé: não dá para afirmar que um link não existe. */
const homeIsJsApp = (ctx: CheckContext) => !!homePage(ctx)?.jsShell;

/**
 * Checks retirados na etapa 1 porque o Google desmentiu publicamente que importem:
 * - low-text-ratio: John Mueller (r/SEO, 2023) mandou ignorar relatórios de razão texto/HTML.
 * - title-same-as-h1: título igual ao H1 é normal e não atrapalha nada.
 * Relatórios antigos ainda podem trazer esses ids.
 */
export const RETIRED_CONTENT_CHECKS = ["low-text-ratio", "title-same-as-h1"];

export const contentChecks = [
  v2({
    id: "description-same-as-title",
    category: "onpage",
    severity: "notice",
    title: "Meta description igual ao título",
    description: "A descrição repete o título. No Google aparecem dois textos iguais, o que desperdiça o espaço que convence a clicar.",
    recommendation: "Escreva uma descrição que complemente o título: benefício, prova e chamada para ação.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.title && norm(p.title) === norm(p.metaDescription)),
  }),
  v2({
    id: "title-keyword-stuffing",
    category: "onpage",
    severity: "notice",
    title: "Palavra repetida demais no título",
    description: "Uma mesma palavra aparece 3 vezes ou mais no título. O Google pode reescrever o título e o visitante acha estranho.",
    recommendation: "Use a palavra principal uma vez e complete com benefícios ou a marca.",
    run: (ctx) =>
      pagesWhere(ctx, (p) => {
        const words = norm(p.title).split(/[^a-zà-ú0-9]+/).filter((w) => w.length > 3);
        const c = new Map<string, number>();
        words.forEach((w) => c.set(w, (c.get(w) ?? 0) + 1));
        return [...c.values()].some((n) => n >= 3);
      }),
  }),
  v2({
    id: "h1-too-long",
    category: "onpage",
    severity: "notice",
    advisory: true,
    title: "H1 longo (> 70 caracteres)",
    description: "O título principal da página passa de 70 caracteres. Não há limite de tamanho para H1 no Google; é só uma dica de leitura, principalmente no celular.",
    recommendation: "Se ficar confuso de ler, resuma o H1 com a ideia principal da página. Se estiver claro, pode deixar como está.",
    run: (ctx) => pagesWhere(ctx, (p) => (h1Of(p)?.length ?? 0) > 70),
  }),
  v2({
    id: "h1-duplicate",
    category: "onpage",
    severity: "notice",
    title: "H1 repetido em várias páginas",
    description: "Páginas diferentes usam exatamente o mesmo H1. O Google pode achar que elas falam da mesma coisa.",
    recommendation: "Dê a cada página um H1 que descreva o assunto específico dela.",
    run: (ctx) => {
      const g = new Map<string, string[]>();
      for (const p of ctx.htmlPages) {
        if (!isIndexable(p)) continue;
        const h = norm(h1Of(p));
        if (h) g.set(h, [...(g.get(h) ?? []), p.url]);
      }
      return { affectedUrls: [...g.values()].map((x) => [...new Set(x)]).filter((x) => x.length > 1).flat() };
    },
  }),
  v2({
    id: "empty-headings",
    category: "onpage",
    severity: "notice",
    title: "Subtítulos (H1-H6) vazios",
    description: "A página tem tags de título sem texto, geralmente usadas só para espaçamento. Confunde leitores de tela e a estrutura da página.",
    recommendation: "Remova os headings vazios e use CSS para o espaçamento.",
    run: (ctx) => pagesWhere(ctx, (p) => p.headings.some((h) => !h.text.trim())),
  }),
  v2({
    id: "h2-missing",
    category: "onpage",
    severity: "notice",
    advisory: true,
    title: "Texto longo sem nenhum subtítulo H2",
    description: "A página tem mais de 300 palavras e nenhum H2. Não é regra do Google, mas subtítulos ajudam o leitor e as IAs a achar cada parte do conteúdo.",
    recommendation: "Divida o texto em seções com H2 que digam do que cada parte trata.",
    run: (ctx) => pagesWhere(ctx, (p) => p.wordCount > 300 && !p.headings.some((h) => h.level === 2)),
  }),
  v2({
    id: "duplicate-content",
    category: "onpage",
    severity: "warning",
    title: "Conteúdo duplicado entre páginas",
    description: "Estas páginas têm exatamente o mesmo texto. O Google escolhe uma e esconde as outras.",
    recommendation: "Reescreva o texto de cada página, junte as cópias numa só (com 301) ou use canonical para a principal.",
    run: (ctx) => {
      const g = new Map<string, string[]>();
      for (const p of ctx.htmlPages) if (p.textHash && isIndexable(p)) g.set(p.textHash, [...(g.get(p.textHash) ?? []), p.url]);
      return { affectedUrls: [...g.values()].map((x) => [...new Set(x)]).filter((x) => x.length > 1).flat() };
    },
  }),
  v2({
    id: "near-duplicate-content",
    category: "onpage",
    severity: "notice",
    title: "Páginas quase iguais",
    description: "O conteúdo principal destas páginas (sem contar menu, cabeçalho e rodapé) tem mais de 90% do texto em comum: muda pouco além do nome do produto ou da cidade. O Google tende a mostrar só uma.",
    recommendation: "Acrescente conteúdo próprio em cada página (detalhes, fotos, perguntas frequentes) ou junte as páginas.",
    run: (ctx) => {
      // Só o conteúdo principal conta: menus grandes (megamenu de portal) deixam páginas
      // diferentes parecidas se o texto do site inteiro entrar na conta. E só com 150+ palavras
      // principais, para não comparar páginas quase vazias.
      const pages = ctx.htmlPages.filter((p) => p.mainSimhash && isIndexable(p)).slice(0, 1500);
      const hit = new Set<string>();
      for (let i = 0; i < pages.length; i++) {
        for (let j = i + 1; j < pages.length; j++) {
          if (pages[i].textHash && pages[i].textHash === pages[j].textHash) continue; // já é duplicado exato
          if (hamming(pages[i].mainSimhash!, pages[j].mainSimhash!) <= 3) {
            hit.add(pages[i].url);
            hit.add(pages[j].url);
          }
        }
      }
      return { affectedUrls: [...hit] };
    },
  }),
  v2({
    id: "lorem-ipsum",
    category: "onpage",
    severity: "warning",
    title: "Texto de exemplo (lorem ipsum) no ar",
    description: "O texto visível da página ainda tem o texto falso \"lorem ipsum\" do modelo do site (exemplos dentro de blocos de código não contam).",
    recommendation: "Troque o texto de exemplo pelo conteúdo real.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.loremIpsum),
  }),
  v2({
    id: "doctype-missing",
    category: "onpage",
    severity: "notice",
    title: "Página sem <!DOCTYPE html>",
    description: "Sem o doctype, o navegador entra em \"modo de compatibilidade\" e a página pode aparecer quebrada.",
    recommendation: "Coloque <!DOCTYPE html> na primeira linha do HTML.",
    run: (ctx) => pagesWhere(ctx, (p) => p.hasDoctype === false),
  }),
  v2({
    id: "charset-missing",
    category: "onpage",
    severity: "notice",
    title: "Codificação de caracteres não declarada",
    description: "Sem <meta charset=\"utf-8\">, acentos e ç podem aparecer como símbolos estranhos (Ã§, Ã£).",
    recommendation: "Coloque <meta charset=\"utf-8\"> logo no começo do <head>.",
    run: (ctx) => pagesWhere(ctx, (p) => p.charset === null),
  }),
  v2({
    id: "deprecated-html",
    category: "onpage",
    severity: "notice",
    title: "Tags HTML obsoletas",
    description: "A página usa tags que não existem mais no HTML atual (<font>, <center>, <marquee>...).",
    recommendation: "Substitua por HTML moderno e CSS.",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => (p.deprecatedTags ?? []).length > 0);
      const tags = [...new Set(pages.flatMap((p) => p.deprecatedTags ?? []))];
      return {
        affectedUrls: pages.map((p) => p.url),
        description: tags.length
          ? {
              pt: `Tags obsoletas encontradas: ${tags.map((t) => `<${t}>`).join(", ")}. Elas não existem mais no HTML atual.`,
              en: `Obsolete tags found: ${tags.map((t) => `<${t}>`).join(", ")}. They are no longer part of modern HTML.`,
            }
          : undefined,
      };
    },
  }),

  // ---------- confiança (E-E-A-T) ----------
  v2({
    id: "article-no-author",
    category: "onpage",
    severity: "notice",
    title: "Artigos sem autor identificado",
    description: "Estes artigos não dizem quem escreveu: não achamos autor no schema (JSON-LD ou microdata), em meta name=\"author\", em link de autor nem em linha de assinatura (\"Por Fulano\"). O Google recomenda deixar claro quem fez o conteúdo.",
    recommendation: "Mostre o nome do autor com link para uma página sobre ele e declare \"author\" no schema Article.",
    run: (ctx) =>
      pagesWhere(
        ctx,
        (p) =>
          isArticle(p) &&
          !p.author &&
          !p.authorSignal &&
          !pageArticleNodes(p).some((s) => present(s.props.author) || present(s.props.creator)),
      ),
  }),
  v2({
    id: "article-no-date",
    category: "onpage",
    severity: "notice",
    title: "Artigos sem data de publicação",
    description: "Não achamos data nestes artigos: nem no schema (datePublished ou dateModified), nem em article:published_time, nem numa tag <time> ou num \"Publicado em\" no texto. Sem data, o leitor não sabe se a informação está atualizada.",
    recommendation: "Mostre a data de publicação (e de atualização) e declare datePublished no schema Article.",
    run: (ctx) =>
      pagesWhere(
        ctx,
        (p) =>
          isArticle(p) &&
          !p.publishedTime &&
          !p.modifiedTime &&
          !p.dateSignal &&
          !(p.schema ?? []).some((s) => present(s.props.datePublished) || present(s.props.dateModified) || present(s.props.dateCreated)),
      ),
  }),
  v2({
    id: "no-about-page",
    category: "onpage",
    severity: "notice",
    advisory: true,
    title: "Sem página \"Sobre\" ou \"Quem somos\" linkada",
    description: "Não achamos, nas páginas analisadas, link para uma página que conte quem está por trás do site. Não é fator de ranqueamento, mas é um sinal de confiança para o visitante (e o Google pede que os avaliadores olhem isso).",
    recommendation: "Crie uma página Sobre (história, equipe, endereço, CNPJ) e linke no menu ou no rodapé.",
    run: (ctx) => {
      const home = homePage(ctx);
      if (!home || homeIsJsApp(ctx)) return { affectedUrls: [] };
      const about = /sobre|quem[- ]somos|about|empresa|institucional|nossa[- ]hist|hist[oó]ria|a[- ]marca|nossa[- ]marca|conhe[cç]a|manifesto|nosso[- ]time|equipe/i;
      const found = siteLinksTo(ctx, about) || ctx.htmlPages.some((p) => p.links.some(isAboutLink));
      return { affectedUrls: found ? [] : [home.url] };
    },
  }),
  v2({
    id: "no-contact-page",
    category: "onpage",
    severity: "notice",
    advisory: true,
    title: "Sem página de contato linkada",
    description: "Não achamos, nas páginas analisadas, link para contato (página, e-mail, telefone ou WhatsApp). Sem forma clara de contato, o visitante confia menos no site.",
    recommendation: "Crie uma página de contato (telefone, WhatsApp, e-mail, endereço) e linke no menu ou no rodapé.",
    run: (ctx) => {
      const home = homePage(ctx);
      if (!home || homeIsJsApp(ctx)) return { affectedUrls: [] };
      const hasMailOrTel = ctx.htmlPages.some((p) => /href=["'](mailto:|tel:|https:\/\/(wa\.me|api\.whatsapp))/i.test(p.fetch.body));
      return { affectedUrls: !hasMailOrTel && !siteLinksTo(ctx, /contato|fale[- ]conosco|contact|atendimento/i) ? [home.url] : [] };
    },
  }),
  v2({
    id: "no-privacy-policy",
    category: "onpage",
    severity: "notice",
    title: "Sem política de privacidade linkada",
    description: "Não achamos, nas páginas analisadas, link para uma política de privacidade (nem no próprio site, nem em outro domínio da empresa). A LGPD exige informar como os dados dos visitantes são usados.",
    recommendation: "Publique uma Política de Privacidade e linke no rodapé de todas as páginas.",
    run: (ctx) => {
      const home = homePage(ctx);
      if (!home || homeIsJsApp(ctx)) return { affectedUrls: [] };
      // vale link para outro domínio (privacidade.globo.com, a política da empresa-mãe)
      const found =
        siteLinksTo(ctx, /privacidade|privacy|lgpd|prote[cç][aã]o[- ]de[- ]dados/i, { external: true }) || ctx.htmlPages.some((p) => p.links.some(isPrivacyLink));
      return { affectedUrls: found ? [] : [home.url] };
    },
  }),
];
