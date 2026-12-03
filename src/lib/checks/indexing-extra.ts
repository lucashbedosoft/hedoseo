/** Ampliação v2: canonical, diretivas de robots e hreflang (sites em mais de um idioma ou país). */
import type { PageData } from "../crawler/types";
import { isAbVariant, isPrivatePath, isRoundTripRedirect, PRIVATE_PATH } from "../crawler/url";
import { defineCheck, isIndexable, isNoindexPage, pagesWhere, v2, type CheckContext } from "./types";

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

/**
 * Páginas com hreflang que contam: só as canônicas e indexáveis. Uma página com canonical para
 * outra (ex.: ?utm_source=...) não entra no grupo de idiomas, então o hreflang dela não vale nada.
 */
const withHreflang = (ctx: CheckContext) => ctx.htmlPages.filter((p) => p.hreflang.length > 0 && isIndexable(p));

/**
 * Alvo de hreflang quebrado de verdade: 404/410 ou erro do servidor (5xx). 403 é bloqueio para o
 * nosso robô (firewall, geobloqueio), não prova que a página não existe; status 0 é falha de rede.
 */
const brokenStatus = (s: number) => s === 404 || s === 410 || (s >= 500 && s <= 599);

/** Página rastreada que é o alvo, e se o próprio alvo redirecionou (não a URL que levou até ele). */
function hreflangTarget(m: Map<string, PageData>, target: string) {
  const t = m.get(target);
  if (!t) return undefined;
  // a página cuja URL FINAL é o alvo está ok; só conta redirecionamento se o alvo é a URL pedida que redirecionou
  const redirected = t.url !== target && t.fetch.url === target && t.fetch.redirectChain.length > 0;
  return { page: t, redirected };
}

/** Idioma válido para <html lang> (BCP 47): pt-BR, es-419, zh-Hant-TW, fr-x-mtfrom-en. */
export function validHtmlLang(code: string): boolean {
  if (/^br$/i.test(code)) return false; // bretão no papel, mas em site brasileiro é sempre engano no lugar de "pt-BR"
  let canonical: string;
  try {
    [canonical] = Intl.getCanonicalLocales(code);
  } catch {
    return false; // pt_BR, "portuguese brazil" e afins
  }
  const primary = canonical.split("-")[0].toLowerCase();
  // 2 letras: tem de existir na ISO 639-1; 3 letras (fil, yue, haw): a sintaxe já foi conferida
  return primary.length === 3 || (primary.length === 2 && ISO_LANGS.has(primary));
}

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
        // destino sorteado por teste A/B (ver isRoundTripRedirect): a página achada não é a canonical
        return !!t && !isRoundTripRedirect(t.fetch) && !isAbVariant(p.url, t.fetch) && isNoindexPage(t);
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
        return !!t?.canonical && !isRoundTripRedirect(t.fetch) && !isAbVariant(p.url, t.fetch) && t.canonical !== t.url && t.canonical !== p.url;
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
    advisory: true,
    title: "Páginas noindex muito linkadas pelo site",
    description:
      "Estas páginas pedem para ficar fora do Google, mas o site linka bastante para elas (5 ou mais páginas). Se forem páginas importantes, o noindex pode ser engano. Se o noindex for de propósito, está tudo certo.",
    recommendation: "Confirme se o noindex é intencional. Se não for, remova o noindex.",
    // login, carrinho e conta com noindex são o certo, mesmo linkados no menu de todas as páginas
    run: (ctx) =>
      pagesWhere(ctx, (p) => isNoindexPage(p) && !PRIVATE_PATH.test(new URL(p.url).pathname) && !isPrivatePath(p.url) && (ctx.crawl.inlinks.get(p.url)?.size ?? 0) >= 5),
  }),

  // ---------- hreflang ----------
  v2({
    id: "hreflang-invalid-code",
    category: "indexability",
    severity: "warning",
    title: "hreflang com código de idioma inválido",
    description: "O código de idioma/país do hreflang está errado (ex: \"br\" em vez de \"pt-BR\", ou \"en-UK\" em vez de \"en-GB\"). O Google ignora a tag.",
    recommendation: "Use idioma ISO 639-1 e, se quiser, país ISO 3166-1: pt-BR, en-US, es-ES, x-default.",
    run: (ctx) => {
      const bad = (p: PageData) => p.hreflang.filter((h) => !validHreflang(h.lang) || /-uk$/i.test(h.lang)).map((h) => h.lang);
      const pages = withHreflang(ctx).filter((p) => bad(p).length > 0);
      if (!pages.length) return { affectedUrls: [] };
      const codes = [...new Set(pages.flatMap(bad))].slice(0, 6).map((c) => `"${c}"`).join(", ");
      return {
        affectedUrls: pages.map((p) => p.url),
        description: {
          pt: `Códigos de idioma inválidos no hreflang: ${codes}. O formato aceito é idioma ISO 639-1 com país ISO 3166-1 opcional (pt-BR, en-US, x-default). O Google ignora essas tags.`,
          en: `Invalid language codes in hreflang: ${codes}. The accepted format is an ISO 639-1 language with an optional ISO 3166-1 country (pt-BR, en-US, x-default). Google ignores these tags.`,
        },
      };
    },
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
              // alvo com noindex ou canonical para outra página: o problema é outro (hreflang-to-noindex)
              return !!t && t.isHtml && t.fetch.status === 200 && isIndexable(t) && !t.hreflang.some((x) => abs(x.href, t.url) === p.url);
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
    description: "Alguma versão de idioma listada responde com erro (404, 410 ou 5xx) ou redireciona. O Google descarta esse par.",
    recommendation: "Aponte cada hreflang para a URL final, que responde 200.",
    run: (ctx) => {
      const m = byUrl(ctx);
      const pairs = new Map<string, { pt: string; en: string }>();
      const affected = withHreflang(ctx).filter((p) => {
        const bad = p.hreflang.filter((h) => {
          const target = abs(h.href, p.url);
          if (!target) return false;
          const xDefault = h.lang.toLowerCase() === "x-default";
          const t = hreflangTarget(m, target);
          const status = t ? t.page.fetch.status : ctx.crawl.linkStatus.get(target)?.status;
          const pair = `${h.lang} → ${target}`;
          if (status !== undefined && brokenStatus(status)) {
            pairs.set(pair, { pt: `${pair} (${status})`, en: `${pair} (${status})` });
            return true;
          }
          // x-default que redireciona para uma versão de idioma é o uso que o Google sugere para a
          // home que escolhe o idioma do visitante: não é erro
          if (t?.redirected && !xDefault) {
            pairs.set(pair, { pt: `${pair} (redireciona para ${t.page.url})`, en: `${pair} (redirects to ${t.page.url})` });
            return true;
          }
          return false;
        });
        return bad.length > 0;
      });
      const shown = [...pairs.values()].slice(0, 3);
      return {
        affectedUrls: affected.map((p) => p.url),
        description: shown.length
          ? {
              pt: `Versões de idioma com erro ou redirecionamento: ${shown.map((s) => s.pt).join("; ")}. O Google descarta esses pares.`,
              en: `Language versions with an error or redirect: ${shown.map((s) => s.en).join("; ")}. Google discards those pairs.`,
            }
          : undefined,
      };
    },
  }),
  defineCheck({
    id: "hreflang-to-noindex",
    category: "indexability",
    severity: "warning",
    since: 3,
    title: "hreflang aponta para página com noindex",
    description:
      "A página lista como versão de outro idioma uma página que pede para não ser indexada (noindex). O Google não mostra uma página noindex, então esse par de idiomas não funciona.",
    recommendation: "Aponte o hreflang só para versões indexáveis, ou tire o noindex da versão traduzida se ela deve aparecer no Google.",
    run: (ctx) => {
      const m = byUrl(ctx);
      const pairs: string[] = [];
      const affected = withHreflang(ctx).filter(
        (p) =>
          p.hreflang.filter((h) => {
            const target = abs(h.href, p.url);
            if (!target || target === p.url) return false;
            const t = m.get(target);
            if (!t || !t.isHtml || t.fetch.status !== 200 || !isNoindexPage(t)) return false;
            pairs.push(`${h.lang} → ${target}`);
            return true;
          }).length > 0,
      );
      const shown = [...new Set(pairs)].slice(0, 3);
      return {
        affectedUrls: affected.map((p) => p.url),
        description: shown.length
          ? {
              pt: `Versões de idioma com noindex: ${shown.join("; ")}. O Google não mostra página noindex, então esses pares de idiomas não funcionam.`,
              en: `Language versions marked noindex: ${shown.join("; ")}. Google doesn't show noindex pages, so these language pairs don't work.`,
            }
          : undefined,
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
    run: (ctx) => {
      const dupes = (p: PageData) => {
        const seen = new Map<string, string>();
        const out: string[] = [];
        for (const h of p.hreflang) {
          const k = h.lang.toLowerCase();
          const target = abs(h.href, p.url) ?? h.href;
          if (seen.has(k) && seen.get(k) !== target) out.push(`${h.lang}: ${seen.get(k)} / ${target}`);
          else seen.set(k, target);
        }
        return out;
      };
      const pages = withHreflang(ctx).filter((p) => dupes(p).length > 0);
      if (!pages.length) return { affectedUrls: [] };
      const ex = dupes(pages[0]).slice(0, 2).join("; ");
      return {
        affectedUrls: pages.map((p) => p.url),
        description: {
          pt: `O mesmo código de idioma aponta para dois endereços diferentes (ex.: ${ex}). O Google não sabe qual mostrar.`,
          en: `The same language code points to two different addresses (e.g. ${ex}). Google doesn't know which one to show.`,
        },
      };
    },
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
    description: "O <html lang> usa um código que não existe (ex: \"br\", \"pt_BR\", \"portuguese\"). Tradutores e leitores de tela erram o idioma.",
    recommendation: "Use \"pt-BR\" para português do Brasil (ou o código ISO correto).",
    // BCP 47 completo (pt-BR, es-419, zh-Hant-TW, fr-x-mtfrom-en), não a gramática mais curta do hreflang
    run: (ctx) => pagesWhere(ctx, (p) => !!p.lang && !validHtmlLang(p.lang)),
  }),
];
