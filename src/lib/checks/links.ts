import { isSameSite } from "../crawler/url";
import type { L } from "../lang";
import { defineCheck, type CheckContext } from "./types";

function brokenTargets(ctx: CheckContext, internal: boolean) {
  const out: string[] = [];
  for (const [url, s] of ctx.crawl.linkStatus) {
    if (isSameSite(url, ctx.crawl.origin) !== internal) continue;
    // 401/403/429 são comuns contra robôs e não indicam link quebrado
    if (s.status === 0 || s.status === 404 || s.status === 410 || s.status >= 500) out.push(url);
  }
  return out;
}

function describe(ctx: CheckContext, targets: string[], base: L): L {
  const sample = (noResponse: string) =>
    targets
      .slice(0, 5)
      .map((t) => {
        const from = [...(ctx.crawl.inlinks.get(t) ?? [])].slice(0, 2).join(", ");
        return `${t} (${ctx.crawl.linkStatus.get(t)?.status || noResponse})${from ? ` ← ${from}` : ""}`;
      })
      .join("; ");
  return { pt: `${base.pt} Exemplos: ${sample("sem resposta")}`, en: `${base.en} Examples: ${sample("no response")}` };
}

export const linkChecks = [
  defineCheck({
    id: "broken-internal-links",
    category: "links",
    severity: "critical",
    title: "Links internos quebrados",
    description: "Links dentro do site levam a páginas que não existem ou falham.",
    recommendation: "Corrija o href para a URL correta ou remova o link. Se a página mudou de endereço, crie um 301.",
    run: (ctx) => {
      const t = brokenTargets(ctx, true);
      return { affectedUrls: t, description: t.length ? describe(ctx, t, { pt: "Links dentro do site levam a páginas que não existem ou falham.", en: "Links within the site lead to pages that don't exist or fail." }) : undefined };
    },
  }),
  defineCheck({
    id: "broken-external-links",
    category: "links",
    severity: "warning",
    title: "Links externos quebrados",
    description: "Links para outros sites retornam erro ou não respondem.",
    recommendation: "Atualize para uma fonte que funcione ou remova o link.",
    run: (ctx) => {
      const t = brokenTargets(ctx, false);
      return { affectedUrls: t, description: t.length ? describe(ctx, t, { pt: "Links para outros sites retornam erro ou não respondem.", en: "Links to other sites return an error or don't respond." }) : undefined };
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
    run: (ctx) => ({ affectedUrls: ctx.htmlPages.filter((p) => !p.links.some((l) => l.internal)).map((p) => p.url) }),
  }),
];
