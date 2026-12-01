/** Ampliação v2: canonical, diretivas de robots e hreflang (sites em mais de um idioma ou país). */
import type { PageData } from "../crawler/types";
import { isNoindexPage, pagesWhere, v2, type CheckContext } from "./types";

/** Código de idioma válido para hreflang: pt, pt-BR, en-us, es-419, zh-Hant, x-default. */
const HREFLANG = /^(x-default|[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|\d{3}))?)$/i;
const ISO_LANGS = new Set(
  "aa ab af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu fil".split(
    " ",
  ),
);

export function validHreflang(code: string): boolean {
  if (!HREFLANG.test(code)) return false;
  // "br" é bretão, mas em site brasileiro é sempre engano no lugar de "pt-BR"
  if (/^br$/i.test(code)) return false;
  if (code.toLowerCase() === "x-default") return true;
  return ISO_LANGS.has(code.split("-")[0].toLowerCase());
}

function abs(href: string, base: string): string | null {
  try {
    const u = new URL(href, base);
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

function byUrl(ctx: CheckContext): Map<string, PageData> {
  const m = new Map<string, PageData>();
  for (const p of ctx.crawl.pages) {
    m.set(p.url, p);
    m.set(p.fetch.url, p);
  }
  return m;
}

const withHreflang = (ctx: CheckContext) => ctx.htmlPages.filter((p) => p.hreflang.length > 0);

export const indexingExtraChecks = [
  // ---------- canonical ----------
  v2({
    id: "canonical-relative",
    category: "indexability",
    severity: "notice",
    title: "Canonical com endereço relativo",
    description: "A canonical usa um caminho relativo (ex: /pagina). Funciona, mas qualquer erro de configuração vira uma canonical errada no site inteiro.",
    recommendation: "Use o endereço completo na canonical, com https:// e domínio.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.canonicalRaw && !/^https?:\/\//i.test(p.canonicalRaw)),
  }),
  v2({
    id: "canonical-http",
    category: "indexability",
    severity: "warning",
    title: "Canonical aponta para a versão http://",
    description: "A página é https, mas diz ao Google que a versão oficial é a http (insegura).",
    recommendation: "Troque http:// por https:// na canonical.",
    run: (ctx) => pagesWhere(ctx, (p) => p.url.startsWith("https:") && !!p.canonical?.startsWith("http:")),
  }),
  v2({
    id: "canonical-to-noindex",
    category: "indexability",
    severity: "warning",
    title: "Canonical aponta para página com noindex",
    description: "A canonical diz \"a versão oficial é aquela\", mas aquela página pede para não ser indexada. Resultado: nenhuma das duas aparece no Google.",
    recommendation: "Aponte a canonical para uma página indexável, ou tire o noindex da página de destino.",
    run: (ctx) => {
      const m = byUrl(ctx);
      return pagesWhere(ctx, (p) => {
        if (!p.canonical || p.canonical === p.url) return false;
        const t = m.get(p.canonical);
        return !!t && isNoindexPage(t);
      });
    },
  }),
  v2({
    id: "canonical-chain",
    category: "indexability",
    severity: "warning",
    title: "Canonical em cadeia",
    description: "A canonical aponta para uma página que, por sua vez, aponta a canonical para uma terceira. O Google pode ignorar todas.",
    recommendation: "Aponte a canonical direto para a versão final.",
    run: (ctx) => {
      const m = byUrl(ctx);
      return pagesWhere(ctx, (p) => {
        if (!p.canonical || p.canonical === p.url) return false;
        const t = m.get(p.canonical);
        return !!t?.canonical && t.canonical !== t.url && t.canonical !== p.url;
      });
    },
  }),
  v2({
    id: "canonical-in-body",
    category: "indexability",
    severity: "warning",
    title: "Canonical fora do <head>",
    description: "A tag canonical está no corpo da página. O Google só considera a canonical que está no <head>.",
    recommendation: "Mova a tag <link rel=\"canonical\"> para dentro do <head>.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.canonicalInBody),
  }),

  // ---------- diretivas ----------
  v2({
    id: "nofollow-page",
    category: "indexability",
    severity: "notice",
    title: "Páginas com meta robots nofollow",
    description: "A página pede para o Google não seguir nenhum dos links dela. As páginas linkadas perdem força.",
    recommendation: "Remova o nofollow da meta robots, a menos que seja intencional.",
    run: (ctx) =>
      pagesWhere(ctx, (p) => /(^|[\s,])nofollow/i.test(p.metaRobots ?? "") || /(^|[\s,])nofollow/i.test(p.xRobotsTag ?? "")),
  }),
  v2({
    id: "robots-directives-conflict",
    category: "indexability",
    severity: "warning",
    title: "Instruções de indexação contraditórias",
    description: "A página manda sinais opostos (ex: \"index\" e \"noindex\" ao mesmo tempo, na meta robots e no cabeçalho X-Robots-Tag). O Google fica com a mais restritiva.",
    recommendation: "Deixe uma única instrução clara por página.",
    run: (ctx) =>
      pagesWhere(ctx, (p) => {
        const all = `${p.metaRobots ?? ""},${p.xRobotsTag ?? ""}`.toLowerCase();
        return (/(^|[\s,])index([\s,]|$)/.test(all) && /noindex/.test(all)) || (/(^|[\s,])follow([\s,]|$)/.test(all) && /nofollow/.test(all));
      }),
  }),
  v2({
    id: "noindex-linked-internally",
    category: "indexability",
    severity: "notice",
    title: "Páginas noindex recebendo muitos links internos",
    description: "Estas páginas pedem para ficar fora do Google, mas o site linka bastante para elas. É força que poderia ir para páginas que ranqueiam.",
    recommendation: "Confirme se o noindex é intencional. Se for, reduza os links para elas; se não for, remova o noindex.",
    run: (ctx) => pagesWhere(ctx, (p) => isNoindexPage(p) && (ctx.crawl.inlinks.get(p.url)?.size ?? 0) >= 5),
  }),

  // ---------- hreflang ----------
  v2({
    id: "hreflang-invalid-code",
    category: "indexability",
    severity: "warning",
    title: "hreflang com código de idioma inválido",
    description: "O código de idioma/país do hreflang está errado (ex: \"br\" em vez de \"pt-BR\", ou \"en-UK\" em vez de \"en-GB\"). O Google ignora a tag.",
    recommendation: "Use idioma ISO 639-1 e, se quiser, país ISO 3166-1: pt-BR, en-US, es-ES, x-default.",
    run: (ctx) => ({
      affectedUrls: withHreflang(ctx)
        .filter((p) => p.hreflang.some((h) => !validHreflang(h.lang) || /-uk$/i.test(h.lang)))
        .map((p) => p.url),
    }),
  }),
  v2({
    id: "hreflang-no-self",
    category: "indexability",
    severity: "warning",
    title: "hreflang sem a própria página",
    description: "A lista de idiomas da página não inclui ela mesma. O Google pede que cada página se liste junto com as versões dos outros idiomas.",
    recommendation: "Inclua uma tag hreflang apontando para a própria página, com o idioma dela.",
    run: (ctx) => ({
      affectedUrls: withHreflang(ctx)
        .filter((p) => !p.hreflang.some((h) => abs(h.href, p.url) === p.url))
        .map((p) => p.url),
    }),
  }),
  v2({
    id: "hreflang-no-return",
    category: "indexability",
    severity: "warning",
    title: "hreflang sem link de volta",
    description: "A página A aponta para a versão em outro idioma B, mas B não aponta de volta para A. Sem a confirmação dos dois lados, o Google ignora o par.",
    recommendation: "Cada versão de idioma deve listar todas as outras, incluindo a de volta.",
    run: (ctx) => {
      const m = byUrl(ctx);
      return {
        affectedUrls: withHreflang(ctx)
          .filter((p) =>
            p.hreflang.some((h) => {
              const target = abs(h.href, p.url);
              if (!target || target === p.url) return false;
              const t = m.get(target);
              return !!t && t.isHtml && t.fetch.status === 200 && !t.hreflang.some((x) => abs(x.href, t.url) === p.url);
            }),
          )
          .map((p) => p.url),
      };
    },
  }),
  v2({
    id: "hreflang-no-x-default",
    category: "indexability",
    severity: "notice",
    title: "hreflang sem x-default",
    description: "Falta a versão padrão (x-default), usada para quem fala um idioma que o site não tem.",
    recommendation: "Adicione <link rel=\"alternate\" hreflang=\"x-default\" href=\"...\"> apontando para a versão principal.",
    run: (ctx) => ({
      affectedUrls: withHreflang(ctx)
        .filter((p) => !p.hreflang.some((h) => h.lang.toLowerCase() === "x-default"))
        .map((p) => p.url),
    }),
  }),
  v2({
    id: "hreflang-broken-target",
    category: "indexability",
    severity: "warning",
    title: "hreflang aponta para página com erro ou redirecionamento",
    description: "Alguma versão de idioma listada responde com erro ou redireciona. O Google descarta esse par.",
    recommendation: "Aponte cada hreflang para a URL final, que responde 200.",
    run: (ctx) => {
      const m = byUrl(ctx);
      return {
        affectedUrls: withHreflang(ctx)
          .filter((p) =>
            p.hreflang.some((h) => {
              const target = abs(h.href, p.url);
              const t = target ? m.get(target) : undefined;
              const s = target ? ctx.crawl.linkStatus.get(target)?.status : undefined;
              return (t && (t.fetch.status !== 200 || t.fetch.redirectChain.length > 0)) || (s !== undefined && s >= 400);
            }),
          )
          .map((p) => p.url),
      };
    },
  }),
  v2({
    id: "hreflang-relative",
    category: "indexability",
    severity: "notice",
    title: "hreflang com endereço relativo",
    description: "O Google exige o endereço completo (com https:// e domínio) nas tags hreflang.",
    recommendation: "Troque os caminhos relativos por URLs completas.",
    run: (ctx) => ({
      affectedUrls: withHreflang(ctx)
        .filter((p) => p.hreflang.some((h) => !/^https?:\/\//i.test(h.href)))
        .map((p) => p.url),
    }),
  }),
  v2({
    id: "hreflang-duplicate-lang",
    category: "indexability",
    severity: "warning",
    title: "hreflang repete o mesmo idioma para páginas diferentes",
    description: "O mesmo código de idioma aponta para dois endereços diferentes. O Google não sabe qual mostrar.",
    recommendation: "Deixe um único endereço por código de idioma.",
    run: (ctx) => ({
      affectedUrls: withHreflang(ctx)
        .filter((p) => {
          const seen = new Map<string, string>();
          return p.hreflang.some((h) => {
            const k = h.lang.toLowerCase();
            const target = abs(h.href, p.url) ?? h.href;
            if (seen.has(k) && seen.get(k) !== target) return true;
            seen.set(k, target);
            return false;
          });
        })
        .map((p) => p.url),
    }),
  }),
  v2({
    id: "hreflang-lang-mismatch",
    category: "indexability",
    severity: "notice",
    title: "Idioma do hreflang diferente do idioma da página",
    description: "A página se declara num idioma no hreflang e em outro no <html lang>.",
    recommendation: "Use o mesmo idioma nos dois lugares.",
    run: (ctx) => ({
      affectedUrls: withHreflang(ctx)
        .filter((p) => {
          const self = p.hreflang.find((h) => abs(h.href, p.url) === p.url && h.lang.toLowerCase() !== "x-default");
          if (!self || !p.lang) return false;
          return self.lang.split("-")[0].toLowerCase() !== p.lang.split("-")[0].toLowerCase();
        })
        .map((p) => p.url),
    }),
  }),
  v2({
    id: "html-lang-invalid",
    category: "indexability",
    severity: "notice",
    title: "Atributo lang com código inválido",
    description: "O <html lang> usa um código que não existe (ex: \"br\", \"portuguese\"). Tradutores e leitores de tela erram o idioma.",
    recommendation: "Use \"pt-BR\" para português do Brasil (ou o código ISO correto).",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.lang && !validHreflang(p.lang)),
  }),
];
