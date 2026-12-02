/** Ampliação v2: conteúdo, títulos, duplicidade, HTML básico e sinais de confiança (E-E-A-T). */
import type { PageData } from "../crawler/types";
import { hamming } from "../crawler/parse";
import { homePage, isIndexable, pagesWhere, v2, type CheckContext } from "./types";

const norm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const h1Of = (p: PageData) => p.headings.find((h) => h.level === 1 && h.text.trim())?.text ?? null;

const ARTICLE_TYPES = /^(Article|BlogPosting|NewsArticle|TechArticle|Report|ScholarlyArticle|LiveBlogPosting)$/;
export const isArticle = (p: PageData) =>
  !!p.publishedTime ||
  (p.schema ?? []).some((s) => ARTICLE_TYPES.test(s.type)) ||
  /\/(blog|artigos?|noticias?|posts?|news)\/[^/]+/i.test(new URL(p.url).pathname);

/** Algum link do site leva a uma página cujo endereço ou texto casa com o padrão. */
function siteLinksTo(ctx: CheckContext, re: RegExp): boolean {
  return ctx.htmlPages.some((p) =>
    p.links.some((l) => l.internal && (re.test(decodeURIComponent(new URL(l.url).pathname)) || re.test(l.text))),
  );
}

export const contentChecks = [
  v2({
    id: "title-same-as-h1",
    category: "onpage",
    severity: "notice",
    title: "Título igual ao H1",
    description: "O <title> e o H1 são idênticos. É uma chance perdida de usar variações da palavra-chave (um para o Google, outro para quem já está na página).",
    recommendation: "Mantenha o mesmo assunto, mas escreva o título e o H1 de jeitos diferentes.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.title && norm(p.title) === norm(h1Of(p))),
  }),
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
    title: "H1 longo demais (> 70 caracteres)",
    description: "Títulos principais muito longos perdem força e ficam difíceis de ler, principalmente no celular.",
    recommendation: "Resuma o H1 em até 70 caracteres com a ideia principal da página.",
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
    title: "Texto longo sem nenhum subtítulo H2",
    description: "A página tem mais de 300 palavras e nenhum H2. Subtítulos ajudam o leitor, o Google e as IAs a achar cada parte do conteúdo.",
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
    description: "Estas páginas têm mais de 90% do texto em comum (muda pouco além do nome do produto ou da cidade). O Google tende a mostrar só uma.",
    recommendation: "Acrescente conteúdo próprio em cada página (detalhes, fotos, perguntas frequentes) ou junte as páginas.",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => p.simhash && isIndexable(p)).slice(0, 1500);
      const hit = new Set<string>();
      for (let i = 0; i < pages.length; i++) {
        for (let j = i + 1; j < pages.length; j++) {
          if (pages[i].textHash && pages[i].textHash === pages[j].textHash) continue; // já é duplicado exato
          if (hamming(pages[i].simhash!, pages[j].simhash!) <= 3) {
            hit.add(pages[i].url);
            hit.add(pages[j].url);
          }
        }
      }
      return { affectedUrls: [...hit] };
    },
  }),
  v2({
    id: "low-text-ratio",
    category: "onpage",
    severity: "notice",
    title: "Pouco texto em relação ao código (< 10%)",
    description: "Quase todo o peso da página é código, não conteúdo. Costuma indicar página pesada e pouco texto útil.",
    recommendation: "Remova código desnecessário e aumente o conteúdo útil da página.",
    run: (ctx) => pagesWhere(ctx, (p) => isIndexable(p) && p.textRatio !== undefined && p.fetch.bytes > 20_000 && p.textRatio < 0.1),
  }),
  v2({
    id: "lorem-ipsum",
    category: "onpage",
    severity: "warning",
    title: "Texto de exemplo (lorem ipsum) no ar",
    description: "A página publicada ainda tem o texto falso \"lorem ipsum\" do modelo do site.",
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
    description: "O Google e as IAs valorizam conteúdo com autor real (experiência e autoridade). Estes artigos não dizem quem escreveu.",
    recommendation: "Mostre o nome do autor com link para uma página sobre ele e declare \"author\" no schema Article.",
    run: (ctx) =>
      pagesWhere(
        ctx,
        (p) =>
          isArticle(p) &&
          !p.author &&
          !(p.schema ?? []).some((s) => ARTICLE_TYPES.test(s.type) && s.props.author) &&
          !p.links.some((l) => /\/(autor|author|equipe)\//i.test(l.url)),
      ),
  }),
  v2({
    id: "article-no-date",
    category: "onpage",
    severity: "notice",
    title: "Artigos sem data de publicação",
    description: "Sem data, o leitor e o Google não sabem se a informação está atualizada.",
    recommendation: "Mostre a data de publicação (e de atualização) e declare datePublished no schema Article.",
    run: (ctx) =>
      pagesWhere(
        ctx,
        (p) => isArticle(p) && !p.publishedTime && !(p.schema ?? []).some((s) => s.props.datePublished) && !/<time[\s>]/i.test(p.fetch.body),
      ),
  }),
  v2({
    id: "no-about-page",
    category: "onpage",
    severity: "notice",
    title: "Sem página \"Sobre\" ou \"Quem somos\" linkada",
    description: "Não achamos link para uma página que conte quem está por trás do site. É um dos sinais de confiança que o Google pede aos avaliadores.",
    recommendation: "Crie uma página Sobre (história, equipe, endereço, CNPJ) e linke no menu ou no rodapé.",
    run: (ctx) => {
      const home = homePage(ctx);
      return { affectedUrls: home && !siteLinksTo(ctx, /sobre|quem[- ]somos|about|empresa|institucional|nossa[- ]hist/i) ? [home.url] : [] };
    },
  }),
  v2({
    id: "no-contact-page",
    category: "onpage",
    severity: "notice",
    title: "Sem página de contato linkada",
    description: "Não achamos link para contato. Sites sem forma clara de contato passam menos confiança para o visitante e para o Google.",
    recommendation: "Crie uma página de contato (telefone, WhatsApp, e-mail, endereço) e linke no menu ou no rodapé.",
    run: (ctx) => {
      const home = homePage(ctx);
      const hasMailOrTel = ctx.htmlPages.some((p) => /href=["'](mailto:|tel:|https:\/\/(wa\.me|api\.whatsapp))/i.test(p.fetch.body));
      return { affectedUrls: home && !hasMailOrTel && !siteLinksTo(ctx, /contato|fale[- ]conosco|contact|atendimento/i) ? [home.url] : [] };
    },
  }),
  v2({
    id: "no-privacy-policy",
    category: "onpage",
    severity: "notice",
    title: "Sem política de privacidade linkada",
    description: "A LGPD exige informar como os dados são usados, e a falta da política reduz a confiança do Google e do visitante.",
    recommendation: "Publique uma Política de Privacidade e linke no rodapé de todas as páginas.",
    run: (ctx) => {
      const home = homePage(ctx);
      return { affectedUrls: home && !siteLinksTo(ctx, /privacidade|privacy|lgpd|prote[cç][aã]o[- ]de[- ]dados/i) ? [home.url] : [] };
    },
  }),
];
