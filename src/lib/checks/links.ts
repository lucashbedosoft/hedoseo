import { isPrivatePath, isSameSite } from "../crawler/url";
import type { L } from "../lang";
import { examples, isBrokenLink, isLinked } from "./crawl-helpers";
import { defineCheck, type CheckContext } from "./types";

/**
 * Links quebrados: conferidos com GET (o HEAD sozinho erra), só os que alguma página rastreada
 * linka de fato. Páginas rastreadas com erro ficam com page-4xx/page-5xx (não sai em dobro).
 */
function brokenTargets(ctx: CheckContext, internal: boolean) {
  const out: string[] = [];
  for (const [url, s] of ctx.crawl.linkStatus) {
    // endereço do site que redireciona para outro domínio: o destino é de fora, conta como externo
    const isInternal = isSameSite(url, ctx.crawl.origin) && !s.offsite;
    if (s.crawled || isInternal !== internal) continue;
    if (!isLinked(ctx.crawl, url) || isPrivatePath(url)) continue;
    if (isBrokenLink(s)) out.push(url);
  }
  return out;
}

function describe(ctx: CheckContext, targets: string[], base: L): L {
  const ex = examples(
    ctx.crawl,
    targets.map((url) => {
      const s = ctx.crawl.linkStatus.get(url);
      // quando houve redirecionamento, mostra onde o link foi parar
      const shown = s?.redirects && s.finalUrl && s.finalUrl !== url ? `${url} → ${s.finalUrl}` : url;
      return { url, shown, status: s?.status ?? 0 };
    }),
    { pt: "sem resposta", en: "no response" },
  );
  return { pt: `${base.pt} Link (status) ← onde está: ${ex.pt}`, en: `${base.en} Link (status) ← where it is: ${ex.en}` };
}

export const linkChecks = [
  defineCheck({
    id: "broken-internal-links",
    category: "links",
    severity: "warning",
    title: "Links internos quebrados",
    description: "Links dentro do site levam a páginas que não existem ou falham.",
    recommendation: "Corrija o href para a URL correta ou remova o link. Se a página mudou de endereço, crie um 301.",
    run: (ctx) => {
      const t = brokenTargets(ctx, true);
      return { affectedUrls: t, description: t.length ? describe(ctx, t, { pt: "Links dentro do site levam a páginas que não existem ou falham (conferido com GET).", en: "Links within the site lead to pages that don't exist or fail (confirmed with GET)." }) : undefined };
    },
  }),
  defineCheck({
    id: "broken-external-links",
    category: "links",
    severity: "warning",
    title: "Links externos quebrados",
    description: "Links para outros sites retornam erro ou não respondem.",
    recommendation: "Atualize para uma fonte que funcione ou remova o link.",
    // 401/403/429/999 e desafio anti-robô (LinkedIn, Cloudflare) não contam: o link pode estar ótimo
    run: (ctx) => {
      const t = brokenTargets(ctx, false);
      return { affectedUrls: t, description: t.length ? describe(ctx, t, { pt: "Links para outros sites retornam 404, 410 ou erro de servidor, ou o endereço não existe mais.", en: "Links to other sites return 404, 410 or a server error, or the address no longer exists." }) : undefined };
    },
  }),
  defineCheck({
    id: "nofollow-internal-links",
    category: "links",
    severity: "notice",
    title: "Links internos com nofollow",
    description: "Páginas usam rel=\"nofollow\" em links para o próprio site, o que impede a passagem de relevância interna.",
    recommendation: "Remova o nofollow de links internos; para esconder páginas do Google use noindex nelas.",
    run: (ctx) => ({ affectedUrls: ctx.htmlPages.filter((p) => p.links.some((l) => l.internal && l.nofollow)).map((p) => p.url) }),
  }),
  defineCheck({
    id: "no-internal-links",
    category: "links",
    severity: "warning",
    title: "Páginas sem links internos",
    description: "Estas páginas não linkam para nenhuma outra página do site (beco sem saída para usuários e robôs).",
    recommendation: "Adicione navegação, breadcrumbs ou links relacionados.",
    // página montada por JavaScript (quase sem HTML): os links só aparecem depois do JS, e o Google
    // os vê ao renderizar. O problema de verdade já sai em ai-js-dependent.
    run: (ctx) => ({ affectedUrls: ctx.htmlPages.filter((p) => !p.jsShell && !p.links.some((l) => l.internal)).map((p) => p.url) }),
  }),
];
