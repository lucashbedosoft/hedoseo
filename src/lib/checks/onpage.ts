import type { PageData } from "../crawler/types";
import { LIMITS } from "./limits";
import { defineCheck, isIndexable, pagesWhere, type CheckContext } from "./types";

export { LIMITS };

export const hasH1 = (p: PageData) => p.headings.some((h) => h.level === 1 && !!h.text);

/** Página montada por um framework de JavaScript ou quase vazia sem ele (o conteúdo vem depois). */
export const builtByJs = (p: PageData) => !!p.jsFramework || !!p.jsShell;

function duplicates(ctx: CheckContext, key: (p: PageData) => string | null) {
  const groups = new Map<string, string[]>();
  // Só páginas indexáveis: login com noindex ou ?filtro com canonical para a original não competem no Google.
  for (const p of ctx.htmlPages) {
    if (!isIndexable(p)) continue;
    const k = key(p)?.toLowerCase();
    if (!k) continue;
    groups.set(k, [...(groups.get(k) ?? []), p.url]);
  }
  // Set: duas URLs que redirecionam para a mesma página não são duplicadas entre si.
  return { affectedUrls: [...groups.values()].map((g) => [...new Set(g)]).filter((g) => g.length > 1).flat() };
}

export const onpageChecks = [
  defineCheck({
    id: "title-missing",
    category: "onpage",
    severity: "critical",
    title: "Páginas sem <title>",
    description: "O título é o principal texto do resultado no Google e um forte sinal de relevância.",
    recommendation: "Escreva um título único e descritivo, de 30 a 60 caracteres, com a palavra-chave principal no início.",
    run: (ctx) => pagesWhere(ctx, (p) => !p.title),
  }),
  defineCheck({
    id: "title-too-long",
    category: "onpage",
    severity: "notice",
    // Comprimento do título em caracteres é aproximação (o Google corta por pixels): vira dica, sem peso na nota.
    advisory: true,
    title: `Títulos longos (> ${LIMITS.titleMax} caracteres)`,
    description:
      "O Google corta o título no resultado pela largura (cerca de 600 pixels, uns 60 caracteres) e às vezes o reescreve. O que passar disso pode não aparecer. Não é erro: só garanta que o começo do título diga o essencial.",
    recommendation: `Deixe o mais importante nos primeiros ${LIMITS.titleMax} caracteres. Se o resto for só o nome do site, tudo bem.`,
    run: (ctx) => pagesWhere(ctx, (p) => !!p.title && p.title.length > LIMITS.titleMax),
  }),
  defineCheck({
    id: "title-too-short",
    category: "onpage",
    severity: "notice",
    // Comprimento do título em caracteres é aproximação (o Google corta por pixels): vira dica, sem peso na nota.
    advisory: true,
    title: `Títulos curtos demais (< ${LIMITS.titleMin} caracteres)`,
    description: "Títulos muito curtos desperdiçam espaço para descrever a página.",
    recommendation: "Inclua a palavra-chave principal e um diferencial (marca, local, benefício).",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.title && p.title.length < LIMITS.titleMin),
  }),
  defineCheck({
    id: "title-duplicate",
    category: "onpage",
    severity: "warning",
    title: "Títulos duplicados",
    description: "Várias páginas usam o mesmo título, o que confunde o Google sobre qual mostrar.",
    recommendation: "Dê a cada página um título único que descreva seu conteúdo específico.",
    run: (ctx) => duplicates(ctx, (p) => p.title),
  }),
  defineCheck({
    id: "title-multiple",
    category: "onpage",
    severity: "warning",
    title: "Mais de um <title> na página",
    description: "A página tem mais de uma tag <title>; só a primeira é considerada.",
    recommendation: "Deixe apenas uma tag <title> no <head>.",
    run: (ctx) => pagesWhere(ctx, (p) => p.titleCount > 1),
  }),
  defineCheck({
    id: "meta-description-missing",
    category: "onpage",
    severity: "warning",
    title: "Páginas sem meta description",
    description: "Sem meta description, o Google monta o trecho do resultado sozinho, geralmente com menos poder de clique.",
    recommendation: `Escreva uma descrição única de ${LIMITS.descMin} a ${LIMITS.descMax} caracteres com uma chamada para ação.`,
    run: (ctx) => pagesWhere(ctx, (p) => !p.metaDescription),
  }),
  defineCheck({
    id: "meta-description-length",
    category: "onpage",
    severity: "notice",
    title: "Meta description curta ou longa",
    description: `A descrição tem menos de ${LIMITS.descMin} ou mais de ${LIMITS.descMax} caracteres. O Google corta o trecho pela largura da tela e muitas vezes escreve o próprio a partir do texto da página; descrições curtas demais costumam ser trocadas.`,
    recommendation: `Se quiser controlar o trecho, escreva entre ${LIMITS.descMin} e ${LIMITS.descMax} caracteres com o essencial no começo.`,
    run: (ctx) =>
      pagesWhere(
        ctx,
        (p) => !!p.metaDescription && (p.metaDescription.length < LIMITS.descMin || p.metaDescription.length > LIMITS.descMax),
      ),
  }),
  defineCheck({
    id: "meta-description-duplicate",
    category: "onpage",
    severity: "notice",
    title: "Meta descriptions duplicadas",
    description: "Várias páginas compartilham a mesma meta description.",
    recommendation: "Escreva uma descrição específica para cada página.",
    run: (ctx) => duplicates(ctx, (p) => p.metaDescription),
  }),
  defineCheck({
    id: "h1-missing",
    category: "onpage",
    severity: "warning",
    title: "Páginas sem H1",
    description: "O H1 diz ao usuário e ao Google qual é o assunto principal da página.",
    recommendation: "Adicione um único H1 que resuma o conteúdo da página.",
    // páginas montadas por JavaScript (Next.js, Nuxt...) podem ter o H1 só depois que o JS roda:
    // essas saem em h1-js-only, com o texto certo, e não como "sem H1"
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => !hasH1(p) && !builtByJs(p));
      // H1 que existe mas não tem texto (só um ícone ou logo sem descrição) é diferente de não ter H1
      const empty = pages.filter((p) => p.headings.some((h) => h.level === 1)).length;
      return {
        affectedUrls: pages.map((p) => p.url),
        description: empty
          ? {
              pt: `O H1 diz ao usuário e ao Google qual é o assunto principal da página. Em ${empty === 1 ? "1 destas páginas" : `${empty} destas páginas`} a tag H1 existe, mas não tem texto (só um ícone ou um logo sem descrição).`,
              en: `The H1 tells visitors and Google what the page is mainly about. On ${empty === 1 ? "1 of these pages" : `${empty} of these pages`} the H1 tag exists but has no text (only an icon or a logo with no description).`,
            }
          : undefined,
      };
    },
  }),
  defineCheck({
    id: "h1-multiple",
    category: "onpage",
    severity: "notice",
    advisory: true,
    title: "Mais de um H1 na página",
    description: "A página tem mais de um H1. O Google já disse (John Mueller) que isso não é problema: ele entende páginas com vários H1. Fica só como dica de organização.",
    recommendation: "Se quiser, use um H1 para o assunto principal e H2/H3 para as seções. Não precisa mudar só por causa do Google.",
    run: (ctx) => pagesWhere(ctx, (p) => p.headings.filter((h) => h.level === 1).length > 1),
  }),
  defineCheck({
    id: "heading-level-skip",
    category: "onpage",
    severity: "notice",
    advisory: true,
    title: "Hierarquia de headings pula níveis",
    description: "A página pula níveis de heading (ex: H1 direto para H3). Não afeta o Google; é uma boa prática de acessibilidade, para quem navega com leitor de tela.",
    recommendation: "Siga a ordem H1 > H2 > H3 sem pular níveis.",
    run: (ctx) =>
      pagesWhere(ctx, (p) => p.headings.some((h, i) => i > 0 && h.level > p.headings[i - 1].level + 1)),
  }),
  defineCheck({
    id: "thin-content",
    category: "onpage",
    severity: "notice",
    advisory: true,
    title: `Pouco texto (< ${LIMITS.thinWords} palavras)`,
    description:
      "Estas páginas têm pouco texto no HTML. O Google diz que número de palavras não é fator de ranqueamento, então não é erro: vale conferir se a página responde o que o visitante procura. É normal em contato, login e galerias.",
    recommendation: "Nas páginas que deveriam aparecer no Google, confira se o texto explica bem o assunto (o que é, para quem, preço, dúvidas comuns).",
    // página montada por JavaScript (pouco texto no HTML, muito na tela) sai em ai-js-dependent, não aqui
    run: (ctx) => pagesWhere(ctx, (p) => isIndexable(p) && p.wordCount < LIMITS.thinWords && !p.jsShell),
  }),
  defineCheck({
    id: "img-missing-alt",
    category: "onpage",
    severity: "warning",
    title: "Imagens sem atributo alt",
    description: "Imagens sem alt são invisíveis para leitores de tela e para a busca de imagens do Google.",
    recommendation: "Adicione alt descritivo em imagens de conteúdo e alt=\"\" em imagens decorativas.",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => p.images.some((i) => i.alt === null && !i.decorative));
      const count = pages.reduce((n, p) => n + p.images.filter((i) => i.alt === null && !i.decorative).length, 0);
      return {
        affectedUrls: pages.map((p) => p.url),
        description: count
          ? {
              pt: `${count} imagem(ns) sem atributo alt. Imagens sem alt são invisíveis para leitores de tela e para a busca de imagens do Google.`,
              en: `${count} ${count === 1 ? "image" : "images"} without an alt attribute. Images without alt are invisible to screen readers and to Google Image search.`,
            }
          : undefined,
      };
    },
  }),
];
