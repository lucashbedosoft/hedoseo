/**
 * Ampliação v2: validação de dados estruturados por tipo, com os campos que o Google
 * exige para mostrar o resultado enriquecido (estrelas, preço, data, FAQ, breadcrumbs...).
 * Fonte: developers.google.com/search/docs/appearance/structured-data/search-gallery.
 */
import type { PageData, SchemaNode } from "../crawler/types";
import { ARTICLE_TYPES, headlineOf, isArticle, pageArticleNodes, present } from "./article";
import { SCHEMA_EN } from "./en";
import { homePage, isIndexable, pagesWhere, v2, type Check, type CheckContext } from "./types";

export { present };

type Rule = {
  id: string;
  label: string;
  types: RegExp;
  /** cada item é um campo obrigatório; "a|b" = basta um dos dois */
  required: string[];
  example: string;
};

/**
 * Propriedades que só citam outra coisa (quem vende, quem publica, a marca, o produto de uma
 * oferta). O nó lá dentro é referência, não o item principal da página: não vale cobrar dele os
 * campos de resultado enriquecido. Ex.: OfferCatalog > Offer > itemOffered: Product.
 */
const REFERENCE_KEYS = new Set([
  "itemOffered",
  "provider",
  "publisher",
  "brand",
  "manufacturer",
  "seller",
  "creator",
  "parentOrganization",
  "subOrganization",
  "isPartOf",
  "about",
  "mentions",
  "sourceOrganization",
  "worksFor",
  "memberOf",
  "affiliation",
  "alumniOf",
  "funder",
  "sponsor",
  "copyrightHolder",
  "isRelatedTo",
  "isSimilarTo",
]);

/** Nó que é só um apontamento ({"@type": "Organization", "@id": "..."}), sem dados próprios. */
const onlyReference = (n: SchemaNode) => Object.keys(n.props).every((k) => /^@?(type|id|context)$/.test(k));

/** Nós que fazem sentido validar como item principal (não citados dentro de outro nem só referência). */
const validatable = (n: SchemaNode) => !REFERENCE_KEYS.has(n.parentKey ?? "") && !onlyReference(n);

/** Empresa (Organization e subtipos, inclusive negócio local). */
const ORG_TYPES =
  /^(Organization|Corporation|NewsMediaOrganization|OnlineBusiness|OnlineStore|EducationalOrganization|NGO|GovernmentOrganization|MedicalOrganization|SportsOrganization|Airline|LocalBusiness|Store|Restaurant|Dentist|MedicalClinic|AutoRepair|BeautySalon|HealthAndBeautyBusiness|ProfessionalService|LegalService|RealEstateAgent|HomeAndConstructionBusiness|FoodEstablishment|Hotel|LodgingBusiness)$/;

export function missingProps(node: SchemaNode, required: string[]): string[] {
  return required.filter((r) => !r.split("|").some((k) => present(node.props[k])));
}

export const SCHEMA_RULES: Rule[] = [
  { id: "article", label: "Article (artigo/post)", types: /^(Article|BlogPosting|NewsArticle|TechArticle)$/, required: ["headline", "image", "datePublished", "author"], example: "headline, image, datePublished, author" },
  { id: "product", label: "Product (produto)", types: /^Product$/, required: ["name", "offers|review|aggregateRating"], example: "name e offers (preço) ou avaliações" },
  { id: "offer", label: "Offer (preço do produto)", types: /^(Offer|AggregateOffer)$/, required: ["price|lowPrice", "priceCurrency"], example: "price e priceCurrency (BRL)" },
  { id: "breadcrumb", label: "BreadcrumbList (trilha de navegação)", types: /^BreadcrumbList$/, required: ["itemListElement"], example: "itemListElement com position, name e item" },
  { id: "faq", label: "FAQPage (perguntas frequentes)", types: /^FAQPage$/, required: ["mainEntity"], example: "mainEntity com Question e acceptedAnswer" },
  { id: "question", label: "Question (pergunta do FAQ)", types: /^Question$/, required: ["name", "acceptedAnswer|suggestedAnswer"], example: "name e acceptedAnswer.text" },
  { id: "localbusiness", label: "LocalBusiness (negócio local)", types: /^(LocalBusiness|Store|Restaurant|Dentist|MedicalClinic|AutoRepair|BeautySalon|HealthAndBeautyBusiness|ProfessionalService|LegalService|RealEstateAgent|HomeAndConstructionBusiness|FoodEstablishment|Hotel|LodgingBusiness)$/, required: ["name", "address"], example: "name, address (rua, cidade, CEP) e telephone" },
  { id: "organization", label: "Organization (empresa)", types: /^(Organization|Corporation)$/, required: ["name"], example: "name (e url e logo)" },
  { id: "event", label: "Event (evento)", types: /^(Event|MusicEvent|BusinessEvent|EducationEvent|SportsEvent)$/, required: ["name", "startDate", "location"], example: "name, startDate e location" },
  { id: "recipe", label: "Recipe (receita)", types: /^Recipe$/, required: ["name", "image"], example: "name e image" },
  { id: "rating", label: "AggregateRating (nota média)", types: /^AggregateRating$/, required: ["ratingValue", "ratingCount|reviewCount"], example: "ratingValue e ratingCount" },
  { id: "review", label: "Review (avaliação)", types: /^Review$/, required: ["author", "reviewRating"], example: "author e reviewRating.ratingValue" },
  { id: "video", label: "VideoObject (vídeo)", types: /^VideoObject$/, required: ["name", "thumbnailUrl", "uploadDate"], example: "name, thumbnailUrl e uploadDate" },
  { id: "jobposting", label: "JobPosting (vaga)", types: /^JobPosting$/, required: ["title", "description", "datePosted", "hiringOrganization"], example: "title, description, datePosted e hiringOrganization" },
  { id: "course", label: "Course (curso)", types: /^Course$/, required: ["name", "description", "provider"], example: "name, description e provider" },
  { id: "software", label: "SoftwareApplication (app)", types: /^(SoftwareApplication|MobileApplication|WebApplication)$/, required: ["name", "offers|aggregateRating"], example: "name e offers ou aggregateRating" },
  { id: "person", label: "Person (pessoa/autor)", types: /^Person$/, required: ["name"], example: "name (e url/sameAs)" },
];

const DATE_KEYS = ["datePublished", "dateModified", "startDate", "endDate", "uploadDate", "datePosted", "validThrough", "priceValidUntil"];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

const nodes = (p: PageData) => p.schema ?? [];

const STRUCTURE_TEXT = {
  "graph-with-type": {
    pt: "\"@type\" e \"@graph\" no mesmo objeto de topo (o tipo fica solto e os itens do @graph podem ser ignorados)",
    en: "\"@type\" and \"@graph\" in the same top-level object (the type is left dangling and the @graph items may be ignored)",
  },
  "itemlist-empty": { pt: "ItemList sem \"itemListElement\" (lista sem itens)", en: "ItemList without \"itemListElement\" (a list with no items)" },
} as const;

/** Erros de forma no JSON-LD da página, sem precisar de um mapa de propriedades do schema.org. */
export function structureProblems(p: PageData): (keyof typeof STRUCTURE_TEXT)[] {
  const out: (keyof typeof STRUCTURE_TEXT)[] = [];
  const tops = p.jsonLd.filter((j) => j.valid).flatMap((j) => {
    try {
      const d: unknown = JSON.parse(j.raw);
      return Array.isArray(d) ? d : [d];
    } catch {
      return [];
    }
  });
  if (tops.some((o) => !!o && typeof o === "object" && "@type" in o && Array.isArray((o as Record<string, unknown>)["@graph"]))) out.push("graph-with-type");
  if (nodes(p).some((n) => n.type === "ItemList" && validatable(n) && !present(n.props.itemListElement))) out.push("itemlist-empty");
  return out;
}

/** Alguma oferta da página aponta para este produto pelo @id (padrão @graph: Offer.itemOffered = {"@id": ...}). */
function offeredById(p: PageData, n: SchemaNode): boolean {
  const id = n.props["@id"];
  if (typeof id !== "string") return false;
  const refersTo = (v: unknown): boolean =>
    Array.isArray(v) ? v.some(refersTo) : !!v && typeof v === "object" && (v as Record<string, unknown>)["@id"] === id;
  return nodes(p).some((o) => /^(Offer|AggregateOffer)$/.test(o.type) && refersTo(o.props.itemOffered));
}

/**
 * Article não tem campo obrigatório no Google (só recomendados): por isso o texto e a gravidade
 * são diferentes dos outros tipos, que perdem o resultado enriquecido sem os campos.
 */
export const ARTICLE_RULE_TEXT = {
  title: "Schema Article sem campos recomendados",
  description: (example: string) =>
    `O Google não tem campo obrigatório para Article, mas recomenda ${example}: são eles que aparecem no resultado (título, imagem, data e autor).`,
};

function ruleCheck(rule: Rule): Check {
  const article = rule.id === "article";
  return v2({
    id: `schema-${rule.id}-incomplete`,
    category: "structured-data",
    severity: article || rule.id === "person" || rule.id === "organization" ? "notice" : "warning",
    title: article ? ARTICLE_RULE_TEXT.title : `Schema ${rule.label} sem campos obrigatórios`,
    description: article
      ? ARTICLE_RULE_TEXT.description(rule.example)
      : `O Google só mostra o resultado enriquecido de ${rule.label} com todos os campos obrigatórios (${rule.example}).`,
    recommendation: `Complete o JSON-LD com: ${rule.example}. Teste em search.google.com/test/rich-results.`,
    run: (ctx: CheckContext) => {
      const missing = new Set<string>();
      const missingEn = new Set<string>();
      const found = pagesWhere(ctx, (p) => {
        // Article só é cobrado em página que é artigo: em home, listagem ou página de seção não faz
        // sentido pedir data e autor (o Article vazio nelas sai em schema-article-wrong-type)
        if (article && !isArticle(p)) return false;
        const own = article ? new Set(pageArticleNodes(p)) : null;
        return nodes(p).some((n) => {
          if (!rule.types.test(n.type) || !validatable(n)) return false;
          if (own && !own.has(n)) return false; // post citado numa listagem não é o artigo da página
          let m = missingProps(n, rule.required);
          if (rule.id === "product" && m.length && offeredById(p, n)) m = m.filter((x) => !x.startsWith("offers"));
          m.forEach((x) => {
            missing.add(x.replace("|", " ou "));
            missingEn.add(x.replace("|", " or "));
          });
          return m.length > 0;
        });
      });
      const label = SCHEMA_EN[rule.id]?.label ?? rule.label;
      return {
        ...found,
        description: !missing.size
          ? undefined
          : article
            ? {
                pt: `Campos recomendados que faltam no schema Article: ${[...missing].join(", ")}. O Google não exige nenhum campo para Article, mas usa estes para mostrar título, imagem, data e autor.`,
                en: `Recommended fields missing from the Article schema: ${[...missingEn].join(", ")}. Google doesn't require any field for Article, but uses these to show the title, image, date and author.`,
              }
            : {
                pt: `Faltam no schema ${rule.label}: ${[...missing].join(", ")}. Sem eles, o Google não mostra o resultado enriquecido.`,
                en: `Missing from the ${label} schema: ${[...missingEn].join(", ")}. Without them, Google won't show the rich result.`,
              },
      };
    },
  });
}

export const schemaChecks: Check[] = [
  v2({
    id: "schema-no-context",
    category: "structured-data",
    severity: "warning",
    title: "JSON-LD sem @context do schema.org",
    description: "O bloco de dados estruturados não declara \"@context\": \"https://schema.org\". Sem isso o Google não reconhece os tipos.",
    recommendation: "Comece cada bloco JSON-LD com \"@context\": \"https://schema.org\".",
    run: (ctx) => pagesWhere(ctx, (p) => nodes(p).some((n) => !n.hasContext)),
  }),
  ...SCHEMA_RULES.map(ruleCheck),
  v2({
    id: "schema-invalid-date",
    category: "structured-data",
    severity: "warning",
    title: "Datas em formato inválido nos dados estruturados",
    description: "Datas como \"10/05/2024\" não são entendidas. O schema exige o formato ISO (2024-05-10).",
    recommendation: "Use datas no formato AAAA-MM-DD (ou AAAA-MM-DDTHH:MM:SS-03:00).",
    run: (ctx) => {
      // campo vazio ("dateModified": "") não é data em formato errado: o Google só ignora o campo
      const bad = (p: PageData) =>
        nodes(p).flatMap((n) =>
          DATE_KEYS.filter((k) => typeof n.props[k] === "string" && (n.props[k] as string).trim() !== "" && !ISO_DATE.test((n.props[k] as string).trim())).map(
            (k) => `${k}: "${String(n.props[k]).trim().slice(0, 40)}"`,
          ),
        );
      const pages = ctx.htmlPages.filter((p) => bad(p).length > 0);
      if (!pages.length) return { affectedUrls: [] };
      const ex = [...new Set(pages.flatMap(bad))].slice(0, 3).join(", ");
      return {
        affectedUrls: pages.map((p) => p.url),
        description: {
          pt: `Datas fora do formato ISO (AAAA-MM-DD) nos dados estruturados: ${ex}. O Google não entende essas datas e ignora o campo.`,
          en: `Dates outside the ISO format (YYYY-MM-DD) in structured data: ${ex}. Google doesn't understand these dates and ignores the field.`,
        },
      };
    },
  }),
  v2({
    id: "schema-rating-out-of-range",
    category: "structured-data",
    severity: "warning",
    title: "Nota fora da escala nos dados estruturados",
    description: "A nota (ratingValue) é maior que a nota máxima (bestRating, padrão 5) ou menor que a mínima. O Google ignora as estrelas.",
    recommendation: "Confira ratingValue, bestRating e worstRating.",
    run: (ctx) =>
      pagesWhere(ctx, (p) =>
        nodes(p).some((n) => {
          if (!/^(AggregateRating|Rating)$/.test(n.type)) return false;
          const v = Number(n.props.ratingValue);
          const best = Number(n.props.bestRating ?? 5);
          const worst = Number(n.props.worstRating ?? 1);
          return Number.isFinite(v) && (v > best || v < Math.min(worst, 0));
        }),
      ),
  }),
  v2({
    id: "schema-breadcrumbs-missing",
    category: "structured-data",
    severity: "notice",
    advisory: true,
    title: "Páginas internas sem breadcrumbs",
    description: "Páginas a 2 ou mais cliques da home sem BreadcrumbList. Com breadcrumbs, o Google mostra o caminho (Início > Categoria > Página) no resultado.",
    recommendation: "Adicione um JSON-LD BreadcrumbList com o caminho da página.",
    run: (ctx) => pagesWhere(ctx, (p) => p.depth >= 2 && isIndexable(p) && !nodes(p).some((n) => n.type === "BreadcrumbList") && !/breadcrumb/i.test(p.fetch.body.slice(0, 200_000))),
  }),
  v2({
    id: "schema-article-missing",
    category: "structured-data",
    severity: "notice",
    title: "Posts sem schema Article",
    description: "Estas páginas são artigos (og:type=article, post de blog ou data de publicação no código), mas não têm o schema Article em JSON-LD nem em microdata. Ele ajuda o Google e as IAs a entender autor, data e assunto.",
    recommendation: "Adicione JSON-LD BlogPosting com headline, image, datePublished e author.",
    // listagens (categoria, CollectionPage), home e páginas institucionais não são artigo: ver isArticle
    run: (ctx) => pagesWhere(ctx, (p) => isArticle(p) && !nodes(p).some((n) => ARTICLE_TYPES.test(n.type))),
  }),
  v2({
    id: "schema-product-missing",
    category: "structured-data",
    severity: "notice",
    title: "Páginas de produto sem schema Product",
    description: "Páginas que parecem de produto não têm o schema Product. Sem ele, não aparecem preço, estoque e estrelas no Google.",
    recommendation: "Adicione JSON-LD Product com name, image, offers (price, priceCurrency, availability).",
    run: (ctx) =>
      pagesWhere(
        ctx,
        (p) =>
          ((/\/(produto|produtos|product|products|p)\/[^/]+/i.test(new URL(p.url).pathname) &&
            /adicionar ao carrinho|comprar agora|add to cart|R\$\s?\d/i.test(p.fetch.body)) ||
            p.social?.["og:type"] === "product") &&
          !nodes(p).some((n) => n.type === "Product"),
      ),
  }),
  v2({
    id: "schema-deprecated",
    category: "structured-data",
    severity: "notice",
    advisory: true,
    title: "Dados estruturados que o Google não mostra mais em destaque",
    description:
      "Desde 2023 o Google mostra o destaque de FAQ só para sites de governo e de saúde, e deixou de mostrar HowTo. A marcação não faz mal e continua válida; só não traz mais o destaque visual no Google.",
    recommendation: "Pode manter (outros buscadores e as IAs ainda leem). Só não conte com o destaque de perguntas ou de passo a passo no Google.",
    run: (ctx) => pagesWhere(ctx, (p) => nodes(p).some((n) => /^(HowTo|FAQPage)$/.test(n.type))),
  }),
  v2({
    id: "schema-org-no-sameas",
    category: "structured-data",
    severity: "notice",
    advisory: true,
    title: "Empresa sem links das redes sociais no schema (sameAs)",
    description:
      "Nenhum schema de empresa (Organization ou parecido) da página inicial lista os perfis oficiais (Instagram, LinkedIn...). É opcional; ajuda o Google e as IAs a ligar o site às redes da marca.",
    recommendation: "Adicione \"sameAs\": [\"https://instagram.com/...\", \"https://linkedin.com/company/...\"] no schema Organization.",
    run: (ctx) => {
      // basta um nó de empresa com sameAs (em qualquer bloco, @graph ou subtipo); citações aninhadas não contam
      const home = homePage(ctx);
      if (!home || home.depth !== 0) return { affectedUrls: [] };
      const orgs = nodes(home).filter((n) => ORG_TYPES.test(n.type) && validatable(n));
      return { affectedUrls: orgs.length && !orgs.some((n) => present(n.props.sameAs)) ? [home.url] : [] };
    },
  }),
  v2({
    id: "schema-org-no-logo",
    category: "structured-data",
    severity: "notice",
    title: "Empresa sem logo no schema",
    description: "Nenhum schema Organization da página inicial tem \"logo\". Sem ele, o Google pode não mostrar o logo da marca nos resultados.",
    recommendation: "Adicione \"logo\": \"https://seusite.com/logo.png\" (mínimo 112x112 px).",
    run: (ctx) => {
      const home = homePage(ctx);
      if (!home || home.depth !== 0) return { affectedUrls: [] };
      // negócio local usa "image"; o logo é cobrado só de Organization (e de quem não tem nenhum com logo)
      const orgs = nodes(home).filter((n) => /^(Organization|Corporation|NewsMediaOrganization|OnlineBusiness|OnlineStore)$/.test(n.type) && validatable(n));
      return { affectedUrls: orgs.length && !orgs.some((n) => present(n.props.logo)) ? [home.url] : [] };
    },
  }),
  {
    id: "schema-article-wrong-type",
    category: "structured-data",
    severity: "notice",
    since: 3,
    title: "Schema Article vazio em página que não é artigo",
    description:
      "A página declara um schema Article sem título (headline vazio), mas não é um artigo (é a home, uma listagem ou uma página de seção). O tipo não combina com a página, e um Article sem título não serve para nenhum resultado no Google.",
    recommendation: "Troque o Article pelo tipo certo (WebPage, CollectionPage ou WebSite) ou remova o bloco nessas páginas.",
    run: (ctx) =>
      pagesWhere(ctx, (p) => !isArticle(p) && pageArticleNodes(p).some((n) => !n.parentKey && !headlineOf(n))),
  },
  {
    id: "schema-type-missing",
    category: "structured-data",
    severity: "warning",
    since: 3,
    title: "JSON-LD com \"type\" sem o contexto do schema.org",
    description:
      "Um bloco JSON-LD usa \"type\" no lugar de \"@type\" e não declara \"@context\": \"https://schema.org\". Sem o contexto, \"type\" é só um campo qualquer: o Google não reconhece o tipo e ignora o bloco.",
    recommendation: "Troque \"type\" por \"@type\" e comece o bloco com \"@context\": \"https://schema.org\".",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => (p.jsonLdUntyped ?? []).length > 0);
      const types = [...new Set(pages.flatMap((p) => p.jsonLdUntyped ?? []))].slice(0, 5);
      return {
        affectedUrls: pages.map((p) => p.url),
        description: types.length
          ? {
              pt: `Blocos JSON-LD com "type" (${types.map((t) => `"${t}"`).join(", ")}) e sem "@context" do schema.org. Sem o contexto, "type" é só um campo qualquer: o Google não reconhece o tipo e ignora o bloco.`,
              en: `JSON-LD blocks with "type" (${types.map((t) => `"${t}"`).join(", ")}) and no schema.org "@context". Without the context, "type" is just an ordinary field: Google doesn't recognize the type and ignores the block.`,
            }
          : undefined,
      };
    },
  },
  {
    id: "schema-faq-not-visible",
    category: "structured-data",
    severity: "notice",
    since: 4,
    title: "Perguntas do FAQ no schema que não aparecem na página",
    description:
      "O JSON-LD FAQPage (ou QAPage) traz perguntas que não estão no texto da página. A regra do Google é que todo conteúdo marcado precisa estar visível para o visitante; marcação de conteúdo escondido pode tirar o site dos resultados enriquecidos.",
    recommendation: "Mostre na página as mesmas perguntas e respostas do JSON-LD (pode ser em acordeão), ou tire do schema as que não estão na página.",
    run: (ctx) => {
      // "a maioria" das perguntas some do texto: uma ou outra com redação diferente não conta
      const bad = (p: PageData) => !!p.faqVisibility && p.faqVisibility.missing.length * 2 > p.faqVisibility.total;
      const pages = ctx.htmlPages.filter(bad);
      const ex = pages[0]?.faqVisibility;
      return {
        affectedUrls: pages.map((p) => p.url),
        description: ex
          ? {
              pt: `${ex.missing.length} de ${ex.total} perguntas do FAQ no JSON-LD não aparecem no texto de ${pages[0].url} (ex.: "${ex.missing[0].slice(0, 80)}"). O Google exige que o conteúdo marcado esteja visível na página; marcação de conteúdo escondido pode tirar o site dos resultados enriquecidos.`,
              en: `${ex.missing.length} of ${ex.total} FAQ questions in the JSON-LD don't appear in the text of ${pages[0].url} (e.g. "${ex.missing[0].slice(0, 80)}"). Google requires marked-up content to be visible on the page; marking up hidden content can remove the site from rich results.`,
            }
          : undefined,
      };
    },
  },
  {
    id: "schema-structure-invalid",
    category: "structured-data",
    severity: "notice",
    since: 4,
    title: "JSON-LD com estrutura errada",
    description:
      "Um bloco JSON-LD está montado de um jeito que o Google não lê como esperado: \"@type\" e \"@graph\" no mesmo objeto de topo (o tipo fica solto e os itens do @graph podem ser ignorados), ou ItemList sem \"itemListElement\" (lista sem itens).",
    recommendation: "Use \"@graph\" só com \"@context\" no objeto de topo e ponha cada tipo como um item dentro dele. Em ItemList, liste os itens em \"itemListElement\" (ListItem com position e url).",
    run: (ctx) => {
      const pages = ctx.htmlPages.filter((p) => structureProblems(p).length > 0);
      const probs = [...new Set(pages.flatMap(structureProblems))];
      return {
        affectedUrls: pages.map((p) => p.url),
        description: probs.length
          ? {
              pt: `Problemas de estrutura no JSON-LD: ${probs.map((x) => STRUCTURE_TEXT[x].pt).join("; ")}.`,
              en: `Structure problems in the JSON-LD: ${probs.map((x) => STRUCTURE_TEXT[x].en).join("; ")}.`,
            }
          : undefined,
      };
    },
  },
];
