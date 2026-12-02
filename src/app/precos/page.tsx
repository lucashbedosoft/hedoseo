import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { annualDiscount, PIX_ANNUAL_PERIOD_DAYS, PIX_PERIOD_DAYS, PLANS, type PlanId } from "@/lib/billing/plans";
import { ALL_CHECKS } from "@/lib/checks";
import { getCurrentUser } from "@/lib/supabase/server";
import { CheckoutButtons } from "./CheckoutButtons";
import { CycleProvider, CycleToggle, PlanPrice } from "./Cycle";
import { PromptTabs, Reveal } from "@/components/hedo/client";
import { Arrow, Check, Constellation, Dash, JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Planos e preços da ferramenta de SEO",
  description:
    "Planos da Hedoseo: grátis para começar e Pro com correção pronta e prompts para IA em todos os erros de SEO. Cartão ou Pix.",
  alternates: { canonical: "/precos" },
};

const n = new Intl.NumberFormat("pt-BR");
const CHECKS = ALL_CHECKS.length;


/** Linhas do cartão de exemplo no topo: [o que vem, vem no Grátis para este problema?] */
const TICKET: [string, boolean][] = [
  ["O problema e as páginas", true],
  ["Quanto custa em R$", true],
  ["O código certo para colar", false],
  ["Prompts para IA", false],
];

const sites = (k: number) => (k === 1 ? "1 site" : `${n.format(k)} sites`);

/** Cada valor da tabela: true = incluso, false = não, texto = detalhe. */
type Cell = boolean | string;
const ORDER: PlanId[] = ["free", "pro", "agency"];
const { free, pro, agency } = PLANS;

const secs = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${n.format(Math.round(ms / 6_000) / 10)} min`);
const per = (pick: (id: PlanId) => string): [Cell, Cell, Cell] => [pick("free"), pick("pro"), pick("agency")];
const L = (id: PlanId) => PLANS[id].limits;

/** Tabela em grupos. Tudo que é número vem de PLANS e de ALL_CHECKS, então muda sozinho com o código. */
const GROUPS: { title: string; rows: { label: string; hint?: string; values: [Cell, Cell, Cell] }[] }[] = [
  {
    title: "Análise",
    rows: [
      { label: "Verificações de SEO", hint: "Indexação, títulos, links, velocidade, segurança, celular, dados estruturados", values: per(() => `${CHECKS}`) },
      { label: "Páginas por auditoria", values: per((id) => n.format(L(id).maxPagesPerAudit)) },
      { label: "Profundidade", hint: "Níveis de links seguidos a partir da página inicial", values: per((id) => `${L(id).crawl.maxDepth} níveis`) },
      { label: "Links checados", hint: "Links testados para achar os quebrados", values: per((id) => `até ${n.format(L(id).crawl.maxLinkChecks)}`) },
      { label: "Tempo de rastreamento", hint: "Quanto tempo a auditoria pode passar lendo o site", values: per((id) => `até ${secs(L(id).crawl.budgetMs)}`) },
    ],
  },
  {
    title: "Resultado",
    rows: [
      { label: "Nota de 0 a 100 e notas por área", values: [true, true, true] },
      { label: "Perda estimada em R$", hint: "Total e por problema", values: [true, true, true] },
      { label: "Correção pronta para colar", hint: "O código certo de cada página afetada", values: ["Só o problema mais importante", "Todos os problemas", "Todos os problemas"] },
      { label: "Prompts para IA", hint: "Editor de código, ChatGPT ou Gemini, servidor e textos", values: ["Só o problema mais importante", "Todos os problemas", "Todos os problemas"] },
    ],
  },
  {
    title: "Acompanhamento",
    rows: [
      { label: "Histórico e gráfico da nota", values: [true, true, true] },
      { label: "Monitoramento semanal", hint: "Reauditoria toda semana, com alerta por e‑mail se uma atualização quebrar o SEO ou a leitura por IAs", values: [false, true, true] },
      { label: "O que é novo, piorou ou foi resolvido", hint: "Comparação entre as duas últimas auditorias", values: [true, true, true] },
    ],
  },
  {
    title: "Volume por mês",
    rows: [
      { label: "Auditorias", values: per((id) => n.format(L(id).auditsPerMonth)) },
      { label: "Sites diferentes", values: per((id) => sites(L(id).maxSitesPerMonth)) },
      { label: "Relatórios com a sua marca", values: [false, false, "Em breve"] },
    ],
  },
];

/** Os quatro ganhos do Pro, com os números tirados dos limites dos planos. */
const GAINS = [
  {
    stat: "Todos",
    statLabel: "os problemas com código",
    title: "Correção pronta em cada problema",
    text: "No Grátis, só o problema mais importante vem com o código. No Pro, cada problema traz o trecho certo para colar em cada página afetada.",
  },
  {
    stat: "4",
    statLabel: "versões de prompt",
    title: "Prompts para a ferramenta que você usa",
    text: "Editor de código com IA, ChatGPT ou Gemini, servidor e hospedagem, e textos. Cada prompt já vem com o endereço, o código atual e o que mudar.",
  },
  {
    stat: n.format(pro.limits.maxPagesPerAudit),
    statLabel: "páginas por auditoria",
    title: "Auditoria mais funda",
    text: `${pro.limits.crawl.maxDepth} níveis de links e até ${n.format(pro.limits.crawl.maxLinkChecks)} links checados, contra ${free.limits.maxPagesPerAudit} páginas, ${free.limits.crawl.maxDepth} níveis e ${free.limits.crawl.maxLinkChecks} links no Grátis. Em site grande, isso acha problemas que a análise rápida não alcança.`,
  },
  {
    stat: n.format(pro.limits.auditsPerMonth),
    statLabel: "auditorias por mês",
    title: "Espaço para corrigir e conferir",
    text: `Corrija, audite de novo e veja a nota subir, em até ${sites(pro.limits.maxSitesPerMonth)} por mês.`,
  },
];

/** Para quem cada plano faz sentido. */
const FIT: { plan: PlanId; title: string; items: string[] }[] = [
  {
    plan: "free",
    title: "Para conhecer",
    items: [
      `Seu site tem até ${free.limits.maxPagesPerAudit} páginas`,
      "Você quer saber a nota e o que está errado",
      "Você consegue corrigir a partir da explicação",
    ],
  },
  {
    plan: "pro",
    title: "Para corrigir de verdade",
    items: [
      `O site tem mais de ${free.limits.maxPagesPerAudit} páginas`,
      "Você quer o código pronto ou usa IA para mexer no site",
      "Você vai auditar de novo depois de corrigir",
    ],
  },
  {
    plan: "agency",
    title: "Para vários clientes",
    items: [
      `Você cuida de mais de ${pro.limits.maxSitesPerMonth} sites por mês`,
      `Os sites têm mais de ${n.format(pro.limits.maxPagesPerAudit)} páginas`,
      `Você precisa de mais de ${pro.limits.auditsPerMonth} auditorias por mês`,
    ],
  },
];

function CellView({ v }: { v: Cell }) {
  if (v === true)
    return (
      <>
        <Check />
        <span className="sr-only">Incluso</span>
      </>
    );
  if (v === false) return <span aria-label="Não incluso">—</span>;
  return <>{v}</>;
}

export default async function Precos({ searchParams }: { searchParams: Promise<{ ciclo?: string }> }) {
  const { user } = await getCurrentUser();
  // anual por padrão; ?ciclo=mensal (ou monthly) abre no mensal
  const ciclo = (await searchParams).ciclo;
  const cycleParam = ciclo === "mensal" || ciclo === "monthly" ? "monthly" : "annual";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: `${SITE_URL}/precos`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: "Auditoria de SEO técnico com perda estimada em R$, correção pronta e prompts para IA.",
    offers: ORDER.map((id) => ({
      "@type": "Offer",
      name: `Plano ${PLANS[id].name}`,
      price: PLANS[id].priceBRL.toFixed(2),
      priceCurrency: "BRL",
      url: `${SITE_URL}/precos`,
      ...(PLANS[id].priceBRL > 0 && {
        priceSpecification: { "@type": "UnitPriceSpecification", price: PLANS[id].priceBRL.toFixed(2), priceCurrency: "BRL", unitText: "MONTH" },
      }),
    })),
  };

  return (
    <Reveal>
      <JsonLd data={jsonLd} />
      <div className="hero">
        <Constellation />
        <SiteTop active="planos" loggedIn={!!user} />

        <section className="wrap hero-in" aria-labelledby="precos-title">
          <div>
            <p className="eyebrow" data-fx>
              Planos e preços
            </p>
            <h1 id="precos-title" data-fx style={{ ["--d" as string]: 100 }}>
              Comece grátis. <em>Assine quando</em> quiser mais.
            </h1>
            <p className="sub" data-fx style={{ ["--d" as string]: 250 }}>
              Todos os planos encontram os erros do site e mostram quanto eles custam em R$. No Pro, cada problema também
              vem com o código certo para colar e prompts prontos para a IA que você já usa.
            </p>
            <div className="ctas" data-fx style={{ ["--d" as string]: 350 }}>
              <a className="btn btn-solid cut" href="#planos">
                Ver os planos <Arrow />
              </a>
              <a className="btn btn-line" href="#comparar">
                <span>Comparar tudo</span>
              </a>
            </div>
          </div>

          <div className="ticket-wrap" data-fx style={{ ["--d" as string]: 300 }} aria-hidden="true">
            <span className="float f1">
              <small>Pro</small>
              <i>Código e prompts</i>
            </span>
            <div className="ticket">
              <p className="vlabel">Um problema da auditoria · exemplo</p>
              <div className="t-head">
                <b>Títulos repetidos</b>
                <span>Importante</span>
              </div>
              <div className="t-meta">
                <p>
                  <small>Páginas afetadas</small>
                  <b>3</b>
                </p>
                <p>
                  <small>Perda estimada</small>
                  <b>
                    R$ 570<i>/mês</i>
                  </b>
                </p>
              </div>
              <div className="t-grid">
                <span />
                <span className="t-col">Grátis</span>
                <span className="t-col pro">Pro</span>
                {TICKET.map(([label, inFree]) => (
                  <Fragment key={label}>
                    <span className="t-label">{label}</span>
                    <span className={inFree ? "t-yes" : "t-no"}>{inFree ? <Check /> : <Dash />}</span>
                    <span className="t-yes pro">
                      <Check />
                    </span>
                  </Fragment>
                ))}
              </div>
              <p className="t-note">No Grátis, o código e os prompts vêm só no problema mais importante de cada auditoria.</p>
            </div>
          </div>
        </section>
      </div>

      <main id="conteudo">
        <section className="plans" id="planos" aria-label="Planos">
          <CycleProvider initial={cycleParam}>
          <div className="wrap cycle-wrap">
            <CycleToggle discountPct={Math.round(annualDiscount(pro) * 100)} />
          </div>
          <div className="wrap plan-grid">
            <article className="plan" data-fx aria-labelledby="p-free">
              <h2 id="p-free">{free.name}</h2>
              <p className="price">
                <b>R$ 0</b>
                <small>/mês</small>
              </p>
              <p className="for">Para conhecer a Hedoseo.</p>
              <ul>
                <li>
                  <Check />
                  {CHECKS} verificações de SEO em cada auditoria
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>{n.format(free.limits.auditsPerMonth)} auditorias</strong> por mês
                  </span>
                </li>
                <li>
                  <Check />
                  Até {n.format(free.limits.maxPagesPerAudit)} páginas por auditoria
                </li>
                <li>
                  <Check />
                  {free.limits.crawl.maxDepth} níveis de links e até {n.format(free.limits.crawl.maxLinkChecks)} links checados
                </li>
                <li>
                  <Check />
                  {sites(free.limits.maxSitesPerMonth)}
                </li>
                <li>
                  <Check />
                  Perda estimada em R$
                </li>
                <li>
                  <Check />
                  Correção pronta e prompts do problema mais importante
                </li>
                <li className="no">
                  <Dash />
                  Monitoramento semanal com alerta
                </li>
                <li className="no">
                  <Dash />
                  Correções e prompts dos outros problemas
                </li>
              </ul>
              <div className="actions">
                <Link className="btn btn-ghost" href={user ? "/auditoria" : "/entrar"}>
                  {user ? "Auditar um site" : "Criar conta grátis"}
                </Link>
              </div>
            </article>

            <article className="plan best" data-fx style={{ ["--d" as string]: 150 }} aria-labelledby="p-pro">
              <span className="badge">Com prompts</span>
              <h2 id="p-pro">{pro.name}</h2>
              <PlanPrice monthly={pro.priceBRL} annual={pro.annualPriceBRL} />
              <p className="for">Para quem cuida do próprio site.</p>
              <ul>
                <li className="key">
                  <Check />
                  <span>
                    <strong>Correção pronta em todos os problemas</strong>: o código certo para colar em cada página
                    afetada
                  </span>
                </li>
                <li className="key">
                  <Check />
                  <span>
                    <strong>Prompts para IA por ferramenta</strong>: editor de código, ChatGPT ou Gemini, servidor e
                    textos
                  </span>
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>{n.format(pro.limits.auditsPerMonth)} auditorias</strong> por mês
                  </span>
                </li>
                <li>
                  <Check />
                  Até {n.format(pro.limits.maxPagesPerAudit)} páginas por auditoria
                </li>
                <li>
                  <Check />
                  {pro.limits.crawl.maxDepth} níveis de links e até {n.format(pro.limits.crawl.maxLinkChecks)} links checados
                </li>
                <li>
                  <Check />
                  {sites(pro.limits.maxSitesPerMonth)}
                </li>
                <li>
                  <Check />
                  Perda estimada em R$
                </li>
                <li className="key">
                  <Check />
                  <span>
                    <strong>Monitoramento semanal de SEO e IAs</strong>: avisamos por e‑mail se uma atualização do site
                    quebrar o Google ou a citação no ChatGPT e no Perplexity
                  </span>
                </li>
              </ul>
              <CheckoutButtons plan="pro" planName={pro.name} loggedIn={!!user} primary />
            </article>

            <article className="plan" data-fx style={{ ["--d" as string]: 300 }} aria-labelledby="p-agency">
              <h2 id="p-agency">{agency.name}</h2>
              <PlanPrice monthly={agency.priceBRL} annual={agency.annualPriceBRL} />
              <p className="for">Para quem cuida de vários clientes.</p>
              <ul>
                <li>
                  <Check />
                  <span>
                    <strong>Tudo do Pro</strong>, com mais volume
                  </span>
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>{n.format(agency.limits.auditsPerMonth)} auditorias</strong> por mês
                  </span>
                </li>
                <li>
                  <Check />
                  Até {n.format(agency.limits.maxPagesPerAudit)} páginas por auditoria
                </li>
                <li>
                  <Check />
                  {agency.limits.crawl.maxDepth} níveis de links e até {n.format(agency.limits.crawl.maxLinkChecks)} links checados
                </li>
                <li>
                  <Check />
                  {sites(agency.limits.maxSitesPerMonth)}
                </li>
                <li>
                  <Check />
                  Correção pronta e prompts em todos os sites
                </li>
                <li>
                  <Check />
                  <span>
                    Relatórios com a sua marca <span className="soon">Em breve</span>
                  </span>
                </li>
              </ul>
              <CheckoutButtons plan="agency" planName={agency.name} loggedIn={!!user} primary={false} />
            </article>
          </div>
          </CycleProvider>
        </section>

        <section className="section" aria-labelledby="pro-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  O que o Pro muda
                </p>
                <h2 id="pro-title" data-fx style={{ ["--d" as string]: 100 }}>
                  Do diagnóstico <em>à correção</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                O Grátis mostra o que está errado e quanto custa. O Pro entrega o que fazer em cada problema e analisa o
                site com mais profundidade.
              </p>
            </div>
            <ol className="gains">
              {GAINS.map((g, i) => (
                <li key={g.title} className="gain" data-fx style={{ ["--d" as string]: i * 120 }}>
                  <span className="gain-n">0{i + 1}</span>
                  <p className="gain-stat">
                    <b>{g.stat}</b>
                    <span>{g.statLabel}</span>
                  </p>
                  <h3>{g.title}</h3>
                  <p>{g.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section" aria-labelledby="exemplo-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  Na prática
                </p>
                <h2 id="exemplo-title" data-fx style={{ ["--d" as string]: 100 }}>
                  O mesmo problema, <em>nos dois planos</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                No Grátis você sabe o que está errado. No Pro você recebe o texto pronto para colar no editor ou na IA, e
                ela faz a correção com você.
              </p>
            </div>

            <div className="unlock" data-fx>
              <div className="unlock-head">
                <p className="vlabel">Exemplo de auditoria</p>
                <h3>
                  Títulos duplicados <span>em 3 páginas de lojaexemplo.com.br</span>
                </h3>
              </div>
              <div className="unlock-grid">
                <div className="side free">
                  <p className="side-tag">Grátis</p>
                  <p className="side-txt">
                    Você vê o problema, as páginas afetadas e o que deve ser feito:{" "}
                    <q>Dê a cada página um título único que descreva seu conteúdo específico.</q>
                  </p>
                  <div className="locked">
                    <div className="locked-lines" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                    <p>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="5" y="11" width="14" height="10" />
                        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                      </svg>
                      A correção pronta deste problema, com o código para colar e os prompts para IA, está no plano Pro.
                    </p>
                  </div>
                  <p className="side-note">
                    No Grátis, só o problema mais importante de cada auditoria vem com a correção e os prompts.
                  </p>
                </div>
                <div className="side pro">
                  <p className="side-tag">Pro</p>
                  <PromptTabs />
                  <p className="side-note">
                    Este é o prompt que a Hedoseo gera, só com o site trocado por um exemplo. No seu, vêm o endereço, o
                    código e as páginas do seu site.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="fit-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  Qual escolher
                </p>
                <h2 id="fit-title" data-fx style={{ ["--d" as string]: 100 }}>
                  Assine só se <em>fizer sentido</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                Comece pelo Grátis. Se a primeira auditoria mostrar muitos problemas ou uma perda alta, o Pro costuma se
                pagar.
              </p>
            </div>
            <div className="fit">
              {FIT.map((f, i) => (
                <div key={f.plan} className={`fit-col${f.plan === "pro" ? " pro" : ""}`} data-fx style={{ ["--d" as string]: i * 120 }}>
                  <p className="side-tag">{PLANS[f.plan].name}</p>
                  <h3>{f.title}</h3>
                  <ul>
                    {f.items.map((t) => (
                      <li key={t}>
                        <Check />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="comparar" aria-labelledby="inclui-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  Comparação
                </p>
                <h2 id="inclui-title" data-fx style={{ ["--d" as string]: 100 }}>
                  O que cada plano <em>inclui</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                As auditorias e os sites contam por mês e voltam a zero no dia 1.
              </p>
            </div>

            <div className="cmp" role="table" aria-label="O que cada plano inclui" data-fx>
              <div className="cmp-row head" role="row">
                <span className="blank" role="columnheader">
                  <span className="sr-only">Recurso</span>
                </span>
                {ORDER.map((id) => (
                  <span key={id} role="columnheader" className={id === "pro" ? "pro" : undefined}>
                    {PLANS[id].name}
                  </span>
                ))}
              </div>
              {GROUPS.map((g) => (
                <Fragment key={g.title}>
                  <div className="cmp-row group" role="row">
                    <span role="rowheader">{g.title}</span>
                    <span className="g-fill" role="cell" />
                    <span className="g-fill pro" role="cell" />
                    <span className="g-fill" role="cell" />
                  </div>
                  {g.rows.map((r) => (
                    <div className="cmp-row" role="row" key={r.label}>
                      <div className="cmp-label" role="rowheader">
                        <b>{r.label}</b>
                        {r.hint && <small>{r.hint}</small>}
                      </div>
                      {r.values.map((v, i) => (
                        <div
                          key={ORDER[i]}
                          role="cell"
                          className={`cmp-val${ORDER[i] === "pro" ? " pro" : ""}${v === false ? " dim" : ""}`}
                        >
                          <CellView v={v} />
                        </div>
                      ))}
                    </div>
                  ))}
                </Fragment>
              ))}
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="pagar-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  Pagamento
                </p>
                <h2 id="pagar-title" data-fx style={{ ["--d" as string]: 100 }}>
                  Cartão ou <em>Pix</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                O pagamento é feito pelo Mercado Pago. Você precisa estar com a conta criada; se não estiver, a Hedoseo
                pede o login e volta para esta página.
              </p>
            </div>
            <div className="pay">
              <div className="pay-card" data-fx>
                <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" /><path d="M3 10h18M7 15h4" /></svg>
                <h3>Cartão</h3>
                <p>No anual, uma cobrança à vista por ano; no mensal, todo mês. Renova sozinho até você cancelar.</p>
              </div>
              <div className="pay-card" data-fx style={{ ["--d" as string]: 120 }}>
                <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 9-9 9-9-9z" /><path d="m8 12 4-4 4 4-4 4z" /></svg>
                <h3>Pix</h3>
                <p>
                  Cada pagamento libera {PIX_ANNUAL_PERIOD_DAYS} dias (anual) ou {PIX_PERIOD_DAYS} dias (mensal). Não
                  renova sozinho: quando acabar, você paga de novo se quiser continuar.
                </p>
              </div>
              <div className="pay-card" data-fx style={{ ["--d" as string]: 240 }}>
                <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>
                <h3>Liberação</h3>
                <p>O plano é liberado na sua conta assim que o Mercado Pago confirma o pagamento.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="end" aria-labelledby="fim-title">
          <div className="wrap">
            <h2 id="fim-title" data-fx>
              Veja primeiro o que <em>está errado</em> no seu site.
            </h2>
            <p data-fx style={{ ["--d" as string]: 120 }}>
              A auditoria grátis mostra os erros e a perda em R$. Depois você decide se o Pro vale para você.
            </p>
            <div data-fx style={{ ["--d" as string]: 220 }}>
              <Link className="btn btn-solid" href="/auditoria">
                Analisar meu site grátis <Arrow />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFoot />
    </Reveal>
  );
}
