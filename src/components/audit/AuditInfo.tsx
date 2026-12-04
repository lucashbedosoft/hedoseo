import Link from "next/link";
import { PLANS, type PlanId } from "@/lib/billing/plans";
import { ALL_CHECKS, PAGESPEED_CHECK_IDS } from "@/lib/checks";
import { formatNumber, href, localeOf } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { categoryLabel } from "@/lib/report-meta";
import { CATEGORIES, type Category } from "@/lib/report-types";

/*
 * Conteúdo fixo abaixo do formulário de /auditoria e /en/audit (renderizado no servidor).
 * Os números saem do código (checks registrados e limites dos planos), para não ficarem velhos:
 * se um check entrar ou sair, a página muda sozinha no próximo build.
 */

/** Quantas verificações existem por área e quantas dependem do Google PageSpeed. */
export function checkStats() {
  const byCategory = new Map<Category, number>();
  for (const c of ALL_CHECKS) byCategory.set(c.category, (byCategory.get(c.category) ?? 0) + 1);
  const pageSpeed = ALL_CHECKS.filter((c) => PAGESPEED_CHECK_IDS.has(c.id)).length;
  return {
    total: ALL_CHECKS.length,
    pageSpeed,
    own: ALL_CHECKS.length - pageSpeed,
    byCategory: CATEGORIES.filter((c) => byCategory.has(c)).map((c) => ({ category: c, count: byCategory.get(c)! })),
  };
}

const AREA: Record<Lang, Record<Category, string>> = {
  pt: {
    crawlability: "se os robôs conseguem chegar às páginas: robots.txt, sitemap, status HTTP, redirecionamentos",
    indexability: "o que pode ou não entrar no Google: noindex, canonical, páginas duplicadas, hreflang",
    performance: "peso das páginas, tempo de resposta do servidor, imagens e scripts que atrasam",
    onpage: "título, meta description, headings e texto de cada página",
    links: "links internos, links quebrados e cadeias de redirecionamento",
    "structured-data": "dados estruturados (JSON-LD) válidos e completos para cada tipo",
    security: "HTTPS, certificado, conteúdo misto e cabeçalhos de segurança",
    mobile: "viewport, idioma declarado e conteúdo que não abre no celular",
    images: "texto alternativo, peso, formato e dimensões das imagens",
    social: "prévia ao compartilhar (Open Graph e Twitter Cards) e favicon",
    accessibility: "links e botões sem nome, campos sem rótulo, IDs repetidos e página sem <main>",
    "ai-search": "acesso técnico dos robôs de IA no robots.txt, conteúdo legível sem JavaScript e llms.txt",
  },
  en: {
    crawlability: "whether crawlers can reach the pages: robots.txt, sitemap, HTTP status, redirects",
    indexability: "what can and can't get into Google: noindex, canonical, duplicate pages, hreflang",
    performance: "page weight, server response time, images and scripts that slow things down",
    onpage: "title, meta description, headings and the text of each page",
    links: "internal links, broken links and redirect chains",
    "structured-data": "valid, complete structured data (JSON-LD) for each type",
    security: "HTTPS, certificate, mixed content and security headers",
    mobile: "viewport, declared language and content that won't open on phones",
    images: "alt text, weight, format and dimensions of images",
    social: "link previews when shared (Open Graph and Twitter Cards) and favicon",
    accessibility: "links and buttons without names, unlabeled fields, repeated IDs and pages without <main>",
    "ai-search": "AI crawlers' technical access in robots.txt, content readable without JavaScript and llms.txt",
  },
};

const PLAN_ROWS: { id: PlanId; pt: string; en: string }[] = [
  { id: "free", pt: "Grátis", en: "Free" },
  { id: "starter", pt: "Starter", en: "Starter" },
  { id: "pro", pt: "Pro", en: "Pro" },
  { id: "agency", pt: "Agência", en: "Agency" },
];

export function AuditInfo({ lang }: { lang: Lang }) {
  const s = checkStats();
  const loc = localeOf(lang);
  const n = (v: number) => formatNumber(v, loc);
  const free = PLANS.free.limits;
  const en = lang === "en";

  const faq = en
    ? [
        {
          q: "Is the audit really free?",
          a: `Yes. On the Free plan you can audit ${free.maxSitesPerMonth} site a month, up to ${free.auditsPerMonth} times, with no sign-up and no card.`,
        },
        {
          q: "Will Hedoseo get my site to the top of Google?",
          a: "No, and nobody can honestly promise that. The audit finds technical problems that get in the way of crawling and indexing. Ranking also depends on content, links and competition.",
        },
        {
          q: "How is this different from PageSpeed or Lighthouse?",
          a: "Lighthouse looks at one page at a time. Hedoseo crawls several pages and looks at the site as a whole: broken links, repeated titles, canonicals, sitemap and robots.txt. When Google's PageSpeed API responds, its speed data comes into the report too.",
        },
        {
          q: "What does the AI search (GEO) part check?",
          a: "Whether AI crawlers such as GPTBot and ClaudeBot are allowed in robots.txt, whether there is structured data and whether the content can be read without JavaScript. It doesn't query ChatGPT or any other AI, and it can't guarantee your site will show up in their answers.",
        },
        {
          q: "My site blocked the audit. What now?",
          a: "Firewalls such as Cloudflare sometimes block robots. The error screen explains how to allow Hedoseo-Bot. It's worth checking that the same rule isn't also blocking Googlebot.",
        },
        {
          q: "Do I need to install anything or give access to my site?",
          a: "No. The audit only reads public pages, like any visitor. We never ask for a password or admin access.",
        },
      ]
    : [
        {
          q: "A auditoria é grátis mesmo?",
          a: `Sim. No plano Grátis você analisa ${free.maxSitesPerMonth} site por mês, até ${free.auditsPerMonth} vezes, sem cadastro e sem cartão.`,
        },
        {
          q: "A Hedoseo garante que meu site vai subir no Google?",
          a: "Não, e ninguém pode prometer isso com honestidade. A auditoria acha problemas técnicos que atrapalham o rastreamento e a indexação. A posição também depende de conteúdo, links e concorrência.",
        },
        {
          q: "Qual a diferença para o PageSpeed ou o Lighthouse?",
          a: "O Lighthouse olha uma página por vez. A Hedoseo rastreia várias páginas e olha o site como um todo: links quebrados, títulos repetidos, canonical, sitemap e robots.txt. Quando a API do Google PageSpeed responde, os dados de velocidade dela também entram no relatório.",
        },
        {
          q: "O que a parte de busca com IA (GEO) verifica?",
          a: "Se os robôs das IAs, como GPTBot e ClaudeBot, têm acesso liberado no robots.txt, se há dados estruturados e se o conteúdo pode ser lido sem JavaScript. Ela não consulta o ChatGPT nem outras IAs e não garante que o site apareça nas respostas delas.",
        },
        {
          q: "O site bloqueou a análise. E agora?",
          a: "Firewalls como o Cloudflare às vezes barram robôs. A tela de erro explica como liberar o Hedoseo-Bot. Vale conferir se a mesma regra não barra também o Googlebot.",
        },
        {
          q: "Preciso instalar algo ou dar acesso ao site?",
          a: "Não. A auditoria lê só as páginas públicas, como qualquer visitante. Nunca pedimos senha nem acesso ao painel.",
        },
      ];

  return (
    <div className="aud-info">
      <div className="wrap">
        <section aria-labelledby="info-checks">
          <h2 id="info-checks" className="app-h2">
            {en ? "What the audit checks" : "O que a auditoria verifica"}
          </h2>
          <p>
            {en ? (
              <>
                Hedoseo opens the home page, reads robots.txt and the sitemap, follows the internal links and runs{" "}
                {n(s.total)} checks on the pages it downloads. {n(s.own)} are done by Hedoseo&apos;s own crawler.
                The other {n(s.pageSpeed)} come from Google PageSpeed (Lighthouse) and only count when Google&apos;s
                API responds. By area:
              </>
            ) : (
              <>
                A Hedoseo abre a página inicial, lê o robots.txt e o sitemap, segue os links internos e roda{" "}
                {n(s.total)} verificações nas páginas que baixa. {n(s.own)} são feitas pelo robô da própria Hedoseo.
                As outras {n(s.pageSpeed)} vêm do Google PageSpeed (Lighthouse) e só entram quando a API do Google
                responde. Por área:
              </>
            )}
          </p>
          <dl className="aud-areas">
            {s.byCategory.map(({ category, count }) => (
              <div key={category}>
                <dt>
                  {categoryLabel(category, lang)} <span>{n(count)}</span>
                </dt>
                <dd>{AREA[lang][category]}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="info-free">
          <h2 id="info-free" className="app-h2">
            {en ? "What the free audit shows" : "O que a auditoria grátis mostra"}
          </h2>
          <ul className="aud-list">
            {en ? (
              <>
                <li>The overall score from 0 to 100 and a score for each area.</li>
                <li>Every issue found, from most to least serious, with the affected pages and what to do.</li>
                <li>
                  The ready-made fix (code to paste and AI prompts) for one simple improvement, as a sample. The others
                  are in the <Link href={href(lang, "pricing")}>paid plans</Link>.
                </li>
                <li>No email and no sign-up to see the result.</li>
              </>
            ) : (
              <>
                <li>A nota geral de 0 a 100 e a nota de cada área.</li>
                <li>Todos os problemas encontrados, do mais grave ao mais leve, com as páginas afetadas e o que fazer.</li>
                <li>
                  A correção pronta (código para colar e prompts para IA) de uma melhoria simples, como amostra. As
                  outras ficam nos <Link href={href(lang, "pricing")}>planos pagos</Link>.
                </li>
                <li>Sem e-mail e sem cadastro para ver o resultado.</li>
              </>
            )}
          </ul>
        </section>

        <section aria-labelledby="info-time">
          <h2 id="info-time" className="app-h2">
            {en ? "How long it takes and how many pages" : "Quanto tempo leva e quantas páginas"}
          </h2>
          <p>
            {en
              ? "The crawler stops at whichever comes first: the plan's page limit or its time limit. After that come the checks and the report, which take a few more seconds. The score only covers the pages that were crawled."
              : "O robô para no que vier primeiro: o limite de páginas ou o tempo máximo do plano. Depois vêm as verificações e o relatório, que levam mais alguns segundos. A nota considera só as páginas rastreadas."}
          </p>
          <div className="aud-table" role="table" aria-label={en ? "Limits per plan" : "Limites por plano"}>
            <div role="row" className="aud-tr head">
              <span role="columnheader">{en ? "Plan" : "Plano"}</span>
              <span role="columnheader">{en ? "Pages per audit" : "Páginas por análise"}</span>
              <span role="columnheader">{en ? "Sites per month" : "Sites por mês"}</span>
              <span role="columnheader">{en ? "Crawl time limit" : "Tempo máximo de rastreamento"}</span>
            </div>
            {PLAN_ROWS.map((p) => {
              const l = PLANS[p.id].limits;
              const secs = Math.round(l.crawl.budgetMs / 1000);
              return (
                <div role="row" className="aud-tr" key={p.id}>
                  <span role="rowheader">{p[lang]}</span>
                  <span role="cell">{n(l.maxPagesPerAudit)}</span>
                  <span role="cell">{n(l.maxSitesPerMonth)}</span>
                  <span role="cell">{secs < 120 ? `${secs} s` : `${formatNumber(Math.round(secs / 6) / 10, loc, 1)} min`}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="info-privacy">
          <h2 id="info-privacy" className="app-h2">
            {en ? "Privacy" : "Privacidade"}
          </h2>
          {en ? (
            <>
              <p>
                Without an account, the report isn&apos;t stored on our servers: it&apos;s shown to you, and this
                browser tab keeps a copy until you close it. To enforce the free quota we record, per month, the domain
                audited and a code derived from your IP address (a hash, not the IP itself). With an account, each
                report goes into your history in the dashboard.
              </p>
              <p>
                The crawler identifies itself as Hedoseo-Bot. When the PageSpeed key is active, the site&apos;s address
                is also sent to Google PageSpeed to measure speed. Details in the{" "}
                <Link href={href(lang, "privacy")}>privacy policy</Link>.
              </p>
            </>
          ) : (
            <>
              <p>
                Sem conta, o relatório não fica guardado nos nossos servidores: ele aparece para você, e esta aba do
                navegador guarda uma cópia até ser fechada. Para controlar a cota grátis, registramos por mês o domínio
                analisado e um código derivado do seu IP (um hash, não o IP em si). Com conta, cada relatório vai para
                o seu histórico no painel.
              </p>
              <p>
                O robô se identifica como Hedoseo-Bot. Quando a chave do PageSpeed está ativa, o endereço do site
                também é enviado ao Google PageSpeed para medir a velocidade. Os detalhes estão na{" "}
                <Link href={href(lang, "privacy")}>política de privacidade</Link>.
              </p>
            </>
          )}
        </section>

        <section className="faq" aria-labelledby="info-faq">
          <h2 id="info-faq">{en ? "Frequently asked questions" : "Perguntas frequentes"}</h2>
          <dl>
            {faq.map((f) => (
              <div key={f.q}>
                <dt>{f.q}</dt>
                <dd>{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
