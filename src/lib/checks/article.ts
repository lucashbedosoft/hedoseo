/**
 * O que é artigo (post, matéria, notícia) e leitura de valores do schema. Fica num arquivo só
 * para content.ts, schema.ts e ai-search.ts usarem a mesma regra sem importar um ao outro.
 */
import type { PageData, SchemaNode } from "../crawler/types";

/** Valor preenchido de verdade (não vazio, não objeto vazio). */
export function present(v: unknown): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v === "string") return v.trim().length > 0;
  if (Array.isArray(v)) return v.some(present);
  if (typeof v === "object") return Object.keys(v as object).some((k) => k !== "@type" && present((v as Record<string, unknown>)[k]));
  return true;
}

export const ARTICLE_TYPES =
  /^(Article|BlogPosting|NewsArticle|TechArticle|Report|ScholarlyArticle|LiveBlogPosting|AnalysisNewsArticle|OpinionNewsArticle|ReportageNewsArticle|ReviewNewsArticle|BackgroundNewsArticle)$/;

/**
 * Propriedades em que um nó só é citado (item de lista, assunto, parte de outra coisa): um Article
 * dentro delas não é o artigo da página. Ex.: CollectionPage > itemListElement > BlogPosting.
 */
const CITED_IN = /^(itemListElement|item|hasPart|blogPost|blogPosts|about|mentions|isPartOf|citation|subjectOf|relatedLink|significantLink|workExample|itemOffered|review)$/;

/** Página que lista outras ou é institucional: não é artigo, mesmo com data no código. */
const NOT_ARTICLE_PATH =
  /\/(contato|contact|fale-conosco|sobre|about|quem-somos|politicas?-de-[\w-]+|privacidade|privacy[\w-]*|termos[\w-]*|terms[\w-]*|categoria|categorias|category|categories|tag|tags|autor|autores|author|authors|colunistas|page|pagina|archive|arquivo|post-type|busca|search)(\/|$)/i;

/** Tipos de página que não são artigo (listagem, perfil, contato). */
const NOT_ARTICLE_TYPES = /^(CollectionPage|ProfilePage|SearchResultsPage|ContactPage|AboutPage|CheckoutPage|ItemList)$/;

/** Campos que só um artigo de verdade costuma ter no schema. */
const ARTICLE_DATA = ["datePublished", "dateModified", "dateCreated", "author", "creator", "image", "articleBody", "publisher"];

/** Título do nó (headline ou name), vazio quando não tem. */
export const headlineOf = (s: SchemaNode) => String(s.props.headline ?? s.props.name ?? "").trim();

/** Nós Article/BlogPosting/NewsArticle que descrevem a própria página (não itens citados). */
export const pageArticleNodes = (p: PageData) =>
  (p.schema ?? []).filter((s) => ARTICLE_TYPES.test(s.type) && !CITED_IN.test(s.parentKey ?? ""));

/** Página em uma das raízes do site: "/", "/en", "/pt-br/". */
const isSiteRoot = (path: string) => /^\/([a-z]{2}([-_][a-z]{2,4})?\/?)?$/i.test(path);

/**
 * A página é um artigo (post, matéria, notícia)? Só com sinal claro: schema Article/BlogPosting/
 * NewsArticle (JSON-LD ou microdata) com título, og:type=article, post do WordPress ou
 * article:published_time. Listagens (CollectionPage, categoria, vários posts), a home e páginas
 * institucionais (contato, sobre, termos) ficam de fora, mesmo que o plugin de SEO ponha data nelas.
 */
export function isArticle(p: PageData): boolean {
  const path = new URL(p.url).pathname;
  if (isSiteRoot(path)) return false;
  if (p.wpTemplate === "page" || p.wpTemplate === "listing") return false;
  const nodes = p.schema ?? [];
  if (nodes.some((n) => !n.parentKey && NOT_ARTICLE_TYPES.test(n.type))) return false;
  const titled = pageArticleNodes(p).filter((s) => headlineOf(s));
  // vários artigos diferentes descritos na mesma página = listagem
  if (new Set(titled.map(headlineOf)).size > 1) return false;
  // Article com título e mais algum dado de artigo (data, autor, imagem) é o sinal mais forte: vale
  // mesmo em caminhos como /politica/. Só o título não basta: há CMS (o do web.dev) que põe
  // {"@type": "Article", "headline": "JavaScript"} em páginas de seção.
  if (titled.some((s) => ARTICLE_DATA.some((k) => present(s.props[k])))) return true;
  if (NOT_ARTICLE_PATH.test(path)) return false;
  if (p.social?.["og:type"] === "article" || p.wpTemplate === "post") return true;
  // só a data no código (article:published_time) é sinal fraco: não vale se a página lista vários <article>
  return !!p.publishedTime && (p.articleElements ?? 0) < 3;
}
