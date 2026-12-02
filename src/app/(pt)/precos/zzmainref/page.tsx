import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import {
  annualSaving,
  PIX_PERIOD_DAYS,
  PIX_YEAR_DAYS,
  PLANS,
  UNLIMITED_AUDITS,
  type BillingInterval,
  type PaidPlanId,
  type PlanId,
} from "@/lib/billing/plans";
import { LOCKED_FIX_MESSAGE } from "@/lib/plan-features";
import { ALL_CHECKS } from "@/lib/checks";
import { getCurrentUser } from "@/lib/supabase/server";
import { CheckoutButtons } from "../CheckoutButtons";
import { PromptTabs, Reveal } from "@/components/hedo/client";
import { Arrow, Check, Constellation, Dash, JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Planos e preços da ferramenta de SEO",
  description:
    "Planos da Hedoseo: grátis para começar e, a partir de R$ 49 por mês, correção pronta e prompts para IA em todos os erros de SEO. Mensal ou anual, no cartão ou Pix.",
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
const ORDER: PlanId[] = ["free", "starter", "pro", "agency"];
const { free, starter, pro, agency } = PLANS;
/** Plano em destaque nos cartões e na tabela: a entrada paga. */
const FEATURED: PlanId = "starter";
const money = (v: number) => `R$\u00a0${v.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
const audits = (id: PlanId) => (PLANS[id].limits.auditsPerMonth >= UNLIMITED_AUDITS ? "Ilimitadas" : n.format(PLANS[id].limits.auditsPerMonth));

const secs = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${n.format(Math.round(ms / 6_000) / 10)} min`);
type Row = [Cell, Cell, Cell, Cell];
const per = (pick: (id: PlanId) => string): Row => [pick("free"), pick("starter"), pick("pro"), pick("agency")];
const L = (id: PlanId) => PLANS[id].limits;

/** Tabela em grupos. Tudo que é número vem de PLANS e de ALL_CHECKS, então muda sozinho com o código. */
const GROUPS: { title: string; rows: { label: string; hint?: string; values: Row }[] }[] = [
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
      { label: "Nota de 0 a 100 e notas por área", values: [true, true, true, true] },
      { label: "Perda estimada em R$", hint: "Total e por problema", values: [true, true, true, true] },
      { label: "GEO: pronto para as IAs", hint: "/llms.txt, Schema JSON-LD e robots.txt liberando GPTBot, ClaudeBot e Google-Extended", values: [true, true, true, true] },
      { label: "Correção pronta para colar", hint: "O código certo de cada página afetada", values: ["Só uma melhoria simples, como amostra", "Todos os problemas", "Todos os problemas", "Todos os problemas"] },
      { label: "Prompts para IA", hint: "Editor de código, ChatGPT ou Gemini, servidor e textos", values: ["Só uma melhoria simples, como amostra", "Todos os problemas", "Todos os problemas", "Todos os problemas"] },
    ],
  },
  {
    title: "Acompanhamento",
    rows: [
      { label: "Histórico e gráfico da nota", values: [true, true, true, true] },
      { label: "Reauditoria semanal", hint: "Com alerta por e‑mail quando a nota cai ou surge erro crítico", values: [false, true, true, true] },
      { label: "O que é novo, piorou ou foi resolvido", hint: "Comparação entre as duas últimas auditorias", values: [true, true, true, true] },
    ],
  },
  {
    title: "Volume por mês",
    rows: [
      { label: "Auditorias", values: per(audits) },
      { label: "Sites diferentes", values: per((id) => sites(L(id).maxSitesPerMonth)) },
      { label: "Relatórios com a sua marca", values: [false, false, false, "Em breve"] },
    ],
  },
];

/** Os quatro ganhos de assinar, com os números tirados dos limites dos planos. */
const GAINS = [
  {
    stat: "Todos",
    statLabel: "os problemas com código",
    title: "Correção pronta em cada problema",
    text: "No Grátis, só uma melhoria simples vem com o código, como amostra. Nos planos pagos, cada problema traz o trecho certo para colar em cada página afetada.",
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
    title: "Auditoria mais funda no Pro",
    text: `${pro.limits.crawl.maxDepth} níveis de links e até ${n.format(pro.limits.crawl.maxLinkChecks)} links checados, contra ${free.limits.maxPagesPerAudit} páginas, ${free.limits.crawl.maxDepth} níveis e ${free.limits.crawl.maxLinkChecks} links no Grátis. Em site grande, isso acha problemas que a análise rápida não alcança.`,
  },
  {
    stat: "Toda semana",
    statLabel: "reauditoria com alerta",
    title: "O site vigiado por você",
    text: `A Hedoseo audita o site de novo toda semana e avisa por e‑mail quando a nota cai ou surge um erro crítico. No Starter as auditorias são ilimitadas em ${sites(starter.limits.maxSitesPerMonth)}; no Pro, ${n.format(pro.limits.auditsPerMonth)} por mês em até ${sites(pro.limits.maxSitesPerMonth)}.`,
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
    plan: "starter",
    title: "Para corrigir o seu site",
    items: [
      "Você cuida de um site só",
      "Você quer o código pronto ou usa IA para mexer no site",
      "Você quer ser avisado quando algo quebrar",
    ],
  },
  {
    plan: "pro",
    title: "Para sites grandes ou vários sites",
    items: [
      `O site tem mais de ${n.format(starter.limits.maxPagesPerAudit)} páginas`,
      `Você cuida de até ${sites(pro.limits.maxSitesPerMonth)}`,
      "Você quer a auditoria mais funda",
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

/** Preço de um plano pago no ciclo escolhido. Plano sem ciclo anual continua mensal. */
function priceView(id: PaidPlanId, wanted: BillingInterval) {
  const plan = PLANS[id];
  const saving = annualSaving(id);
  if (wanted === "year" && plan.annualPriceBRL && saving) {
    return {
      interval: "year" as const,
      amount: plan.annualPriceBRL,
      unit: "/ano",
      note: `À vista. Equivale a ${money(Math.round((plan.annualPriceBRL / 12) * 100) / 100)}/mês: economia de ${money(saving.brl)} (${saving.percent}%) no ano.`,
    };
  }
  return {
    interval: "month" as const,
    amount: plan.priceBRL,
    unit: "/mês",
    note: plan.annualPriceBRL
      ? `Ou ${money(plan.annualPriceBRL)}/ano à vista (${saving!.percent}% a menos).`
      : wanted === "year"
        ? "Este plano é só mensal."
        : "Cobrança mensal.",
  };
}

function Price({ v }: { v: ReturnType<typeof priceView> }) {
  return (
    <>
      <p className="price">
        <b>{money(v.amount)}</b>
        <small>{v.unit}</small>
      </p>
      <p className="price-note">{v.note}</p>
    </>
  );
}

export default async function Precos({ searchParams }: { searchParams: Promise<{ ciclo?: string }> }) {
  const { user } = await getCurrentUser();
  const cycle: BillingInterval = (await searchParams).ciclo === "anual" ? "year" : "month";
  const pv = { starter: priceView("starter", cycle), pro: priceView("pro", cycle), agency: priceView("agency", cycle) };
  /** Menor desconto anual entre os planos, para o seletor não prometer mais do que entrega. */
  const minSaving = Math.min(...(["starter", "pro"] as const).map((id) => annualSaving(id)!.percent));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: `${SITE_URL}/precos`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: "Auditoria de SEO técnico com perda estimada em R$, correção pronta e prompts para IA.",
    offers: ORDER.flatMap((id) => {
      const { name, priceBRL, annualPriceBRL } = PLANS[id];
      const offer = (label: string, price: number, unit: "MONTH" | "ANN") => ({
        "@type": "Offer",
        name: label,
        price: price.toFixed(2),
        priceCurrency: "BRL",
        url: `${SITE_URL}/precos`,
        ...(price > 0 && {
          priceSpecification: { "@type": "UnitPriceSpecification", price: price.toFixed(2), priceCurrency: "BRL", unitText: unit },
        }),
      });
      return [offer(`Plano ${name}`, priceBRL, "MONTH"), ...(annualPriceBRL ? [offer(`Plano ${name} anual`, annualPriceBRL, "ANN")] : [])];
    }),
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
              Todos os planos encontram os erros do site e mostram quanto eles custam em R$. A partir de{" "}
              {money(starter.priceBRL)} por mês, cada problema também vem com o código certo para colar e prompts prontos
              para a IA que você já usa.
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
              <small>Desde {money(starter.priceBRL)}/mês</small>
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
                <span className="t-col pro">Pagos</span>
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
              <p className="t-note">No Grátis, o código e os prompts vêm só em uma melhoria simples, como amostra.</p>
            </div>
          </div>
        </section>
      </div>

      <main id="conteudo">
        <section className="plans" id="planos" aria-label="Planos">
          <div className="wrap">
            <nav className="cycle" aria-label="Ciclo de pagamento" data-fx>
              <Link href="/precos#planos" scroll={false} aria-current={cycle === "month" ? "true" : undefined}>
                Mensal
              </Link>
              <Link href="/precos?ciclo=anual#planos" scroll={false} aria-current={cycle === "year" ? "true" : undefined}>
                Anual <span>Economize {minSaving}%</span>
              </Link>
            </nav>
          </div>
          <div className="wrap plan-grid four">
            <article className="plan" data-fx aria-labelledby="p-free">
              <h2 id="p-free">{free.name}</h2>
              <p className="price">
                <b>{money(0)}</b>
                <small>/mês</small>
              </p>
              <p className="price-note">Sem cartão.</p>
              <p className="for">Para conhecer a Hedoseo.</p>
              <ul>
                <li>
                  <Check />
                  {CHECKS} verificações de SEO em cada auditoria
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>{audits("free")} auditorias</strong> por mês em {sites(free.limits.maxSitesPerMonth)}
                  </span>
                </li>
                <li>
                  <Check />
                  Até {n.format(free.limits.maxPagesPerAudit)} páginas por auditoria
                </li>
                <li>
                  <Check />
                  Nota, lista de problemas e perda estimada em R$
                </li>
                <li>
                  <Check />
                  Correção pronta de uma melhoria simples, como amostra
                </li>
                <li className="no">
                  <Dash />
                  Correções e prompts dos problemas críticos e importantes
                </li>
                <li className="no">
                  <Dash />
                  Reauditoria semanal com alerta por e‑mail
                </li>
              </ul>
              <div className="actions">
                <Link className="btn btn-ghost" href={user ? "/auditoria" : "/entrar"}>
                  {user ? "Auditar um site" : "Criar conta grátis"}
                </Link>
              </div>
            </article>

            <article className="plan best" data-fx style={{ ["--d" as string]: 120 }} aria-labelledby="p-starter">
              <span className="badge">Para começar</span>
              <h2 id="p-starter">{starter.name}</h2>
              <Price v={pv.starter} />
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
                    <strong>Auditorias ilimitadas</strong> em {sites(starter.limits.maxSitesPerMonth)}
                  </span>
                </li>
                <li>
                  <Check />
                  Até {n.format(starter.limits.maxPagesPerAudit)} páginas por auditoria
                </li>
                <li>
                  <Check />
                  Reauditoria semanal com alerta por e‑mail
                </li>
                <li>
                  <Check />
                  Perda estimada em R$
                </li>
              </ul>
              <CheckoutButtons plan="starter" planName={starter.name} loggedIn={!!user} primary interval={pv.starter.interval} />
            </article>

            <article className="plan" data-fx style={{ ["--d" as string]: 240 }} aria-labelledby="p-pro">
              <h2 id="p-pro">{pro.name}</h2>
              <Price v={pv.pro} />
              <p className="for">Para sites grandes ou vários sites.</p>
              <ul>
                <li>
                  <Check />
                  <span>
                    <strong>Tudo do {starter.name}</strong>, em até {sites(pro.limits.maxSitesPerMonth)}
                  </span>
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>Auditoria profunda</strong>: até {n.format(pro.limits.maxPagesPerAudit)} páginas
                  </span>
                </li>
                <li>
                  <Check />
                  {pro.limits.crawl.maxDepth} níveis de links e até {n.format(pro.limits.crawl.maxLinkChecks)} links checados
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>{audits("pro")} auditorias</strong> por mês
                  </span>
                </li>
                <li>
                  <Check />
                  Reauditoria semanal com alerta por e‑mail
                </li>
              </ul>
              <CheckoutButtons plan="pro" planName={pro.name} loggedIn={!!user} primary={false} interval={pv.pro.interval} />
            </article>

            <article className="plan" data-fx style={{ ["--d" as string]: 360 }} aria-labelledby="p-agency">
              <h2 id="p-agency">{agency.name}</h2>
              <Price v={pv.agency} />
              <p className="for">Para quem cuida de vários clientes.</p>
              <ul>
                <li>
                  <Check />
                  <span>
                    <strong>Tudo do Pro</strong>, em até {sites(agency.limits.maxSitesPerMonth)}
                  </span>
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>{audits("agency")} auditorias</strong> por mês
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
                  <span>
                    Relatórios com a sua marca <span className="soon">Em breve</span>
                  </span>
                </li>
              </ul>
              <CheckoutButtons plan="agency" planName={agency.name} loggedIn={!!user} primary={false} interval={pv.agency.interval} />
            </article>
          </div>
        </section>

        <section className="section" aria-labelledby="pro-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  O que a assinatura muda
                </p>
                <h2 id="pro-title" data-fx style={{ ["--d" as string]: 100 }}>
                  Do diagnóstico <em>à correção</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                O Grátis mostra o que está errado e quanto custa. Os planos pagos entregam o que fazer em cada problema e
                vigiam o site toda semana.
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
                  O mesmo problema, <em>com e sem assinatura</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                No Grátis você sabe o que está errado. Assinando, você recebe o texto pronto para colar no editor ou na
                IA, e ela faz a correção com você.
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
                      {LOCKED_FIX_MESSAGE}
                    </p>
                  </div>
                  <p className="side-note">
                    No Grátis, só uma melhoria simples de cada auditoria vem com a correção e os prompts, como amostra.
                  </p>
                </div>
                <div className="side pro">
                  <p className="side-tag">Starter, Pro e Agência</p>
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
                Comece pelo Grátis. Se a primeira auditoria mostrar problemas críticos ou uma perda alta, o {starter.name}{" "}
                costuma se pagar.
              </p>
            </div>
            <div className="fit four">
              {FIT.map((f, i) => (
                <div key={f.plan} className={`fit-col${f.plan === FEATURED ? " pro" : ""}`} data-fx style={{ ["--d" as string]: i * 120 }}>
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

            <div className="cmp four" role="table" aria-label="O que cada plano inclui" data-fx>
              <div className="cmp-row head" role="row">
                <span className="blank" role="columnheader">
                  <span className="sr-only">Recurso</span>
                </span>
                {ORDER.map((id) => (
                  <span key={id} role="columnheader" className={id === FEATURED ? "pro" : undefined}>
                    {PLANS[id].name}
                  </span>
                ))}
              </div>
              {GROUPS.map((g) => (
                <Fragment key={g.title}>
                  <div className="cmp-row group" role="row">
                    <span role="rowheader">{g.title}</span>
                    {ORDER.map((id) => (
                      <span key={id} className={`g-fill${id === FEATURED ? " pro" : ""}`} role="cell" />
                    ))}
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
                          className={`cmp-val${ORDER[i] === FEATURED ? " pro" : ""}${v === false ? " dim" : ""}`}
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
                <p>Renova sozinho até você cancelar: todo mês no plano mensal, uma vez por ano no anual.</p>
              </div>
              <div className="pay-card" data-fx style={{ ["--d" as string]: 120 }}>
                <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 9-9 9-9-9z" /><path d="m8 12 4-4 4 4-4 4z" /></svg>
                <h3>Pix</h3>
                <p>
                  Cada pagamento libera {PIX_PERIOD_DAYS} dias do plano, ou {PIX_YEAR_DAYS} dias no anual à vista. Não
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
              A auditoria grátis mostra os erros e a perda em R$. Depois você decide se assinar vale para você.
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
