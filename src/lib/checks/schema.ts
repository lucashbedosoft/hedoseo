/**
 * Ampliação v2: validação de dados estruturados por tipo, com os campos que o Google
 * exige para mostrar o resultado enriquecido (estrelas, preço, data, FAQ, breadcrumbs...).
 * Fonte: developers.google.com/search/docs/appearance/structured-data/search-gallery.
 */
import type { PageData, SchemaNode } from "../crawler/types";
import { SCHEMA_EN } from "./en";
import { isIndexable, pagesWhere, v2, type Check, type CheckContext } from "./types";

type Rule = {
  id: string;
  label: string;
  types: RegExp;
  /** cada item é um campo obrigatório; "a|b" = basta um dos dois */
  required: string[];
  example: string;
};

/** Valor preenchido de verdade (não vazio, não objeto vazio). */
export function present(v: unknown): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v === "string") return v.trim().length > 0;
  if (Array.isArray(v)) return v.some(present);
  if (typeof v === "object") return Object.keys(v as object).some((k) => k !== "@type" && present((v as Record<string, unknown>)[k]));
  return true;
}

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

function ruleCheck(rule: Rule): Check {
  return v2({
    id: `schema-${rule.id}-incomplete`,
    category: "structured-data",
    severity: rule.id === "person" || rule.id === "organization" ? "notice" : "warning",
    title: `Schema ${rule.label} sem campos obrigatórios`,
    description: `O Google só mostra o resultado enriquecido de ${rule.label} com todos os campos obrigatórios (${rule.example}).`,
    recommendation: `Complete o JSON-LD com: ${rule.example}. Teste em search.google.com/test/rich-results.`,
    run: (ctx: CheckContext) => {
      const missing = new Set<string>();
      const missingEn = new Set<string>();
      const found = pagesWhere(ctx, (p) =>
        nodes(p).some((n) => {
          if (!rule.types.test(n.type)) return false;
          const m = missingProps(n, rule.required);
          m.forEach((x) => {
            missing.add(x.replace("|", " ou "));
            missingEn.add(x.replace("|", " or "));
          });
          return m.length > 0;
        }),
      );
      return {
        ...found,
        description: missing.size
          ? {
              pt: `Faltam no schema ${rule.label}: ${[...missing].join(", ")}. Sem eles, o Google não mostra o resultado enriquecido.`,
              en: `Missing from the ${SCHEMA_EN[rule.id]?.label ?? rule.label} schema: ${[...missingEn].join(", ")}. Without them, Google won't show the rich result.`,
            }
          : undefined,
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
    run: (ctx) =>
      pagesWhere(ctx, (p) =>
        nodes(p).some((n) => DATE_KEYS.some((k) => typeof n.props[k] === "string" && !ISO_DATE.test((n.props[k] as string).trim()))),
      ),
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
    description: "Páginas que parecem artigos de blog não têm o schema Article. Ele ajuda o Google e as IAs a entender autor, data e assunto.",
    recommendation: "Adicione JSON-LD BlogPosting com headline, image, datePublished e author.",
    run: (ctx) =>
      pagesWhere(
        ctx,
        (p) =>
          (!!p.publishedTime || /\/(blog|artigos?|posts?|noticias?)\/[^/]+/i.test(new URL(p.url).pathname)) &&
          !nodes(p).some((n) => /Article|BlogPosting/.test(n.type)),
      ),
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
    title: "Dados estruturados que o Google não mostra mais",
    description: "O Google parou de mostrar HowTo e passou a mostrar FAQ só para sites de governo e saúde. O código não atrapalha, mas não traz mais o resultado enriquecido.",
    recommendation: "Mantenha se quiser (as IAs ainda leem), mas não conte com o destaque visual no Google.",
    run: (ctx) => pagesWhere(ctx, (p) => nodes(p).some((n) => /^(HowTo|FAQPage)$/.test(n.type))),
  }),
  v2({
    id: "schema-org-no-sameas",
    category: "structured-data",
    severity: "notice",
    title: "Empresa sem links das redes sociais no schema (sameAs)",
    description: "O schema Organization não lista os perfis oficiais (Instagram, LinkedIn...). O Google e as IAs usam isso para confirmar quem é a empresa.",
    recommendation: "Adicione \"sameAs\": [\"https://instagram.com/...\", \"https://linkedin.com/company/...\"] no schema Organization.",
    run: (ctx) =>
      pagesWhere(ctx, (p) => p.depth === 0 && nodes(p).some((n) => /^(Organization|Corporation|LocalBusiness)$/.test(n.type) && !present(n.props.sameAs))),
  }),
  v2({
    id: "schema-org-no-logo",
    category: "structured-data",
    severity: "notice",
    title: "Empresa sem logo no schema",
    description: "Sem \"logo\" no schema Organization, o Google pode não mostrar o logo da marca no painel e nos resultados.",
    recommendation: "Adicione \"logo\": \"https://seusite.com/logo.png\" (mínimo 112x112 px).",
    run: (ctx) => pagesWhere(ctx, (p) => p.depth === 0 && nodes(p).some((n) => /^(Organization|Corporation)$/.test(n.type) && !present(n.props.logo))),
  }),
];
