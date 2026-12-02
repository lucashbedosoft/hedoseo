/**
 * Textos da página de planos nos dois idiomas. A estrutura (seções, tabela, cartões) fica em PricingView.tsx;
 * os números vêm de PLANS e ALL_CHECKS, então mudam sozinhos com o código.
 *
 * O português reproduz exatamente o HTML que a página tinha antes da tradução.
 * O inglês mostra os preços em reais (a cobrança é em BRL pelo Mercado Pago) e não oferece Pix.
 */
import type { ReactNode } from "react";
import { PIX_ANNUAL_PERIOD_DAYS, PIX_PERIOD_DAYS, PLANS, type PlanId } from "@/lib/billing/plans";
import { ALL_CHECKS } from "@/lib/checks";
import type { Lang } from "@/lib/lang";

/** Cada valor da tabela: true = incluso, false = não, texto = detalhe. */
export type Cell = boolean | string;
export type Group = { title: string; rows: { label: string; hint?: string; values: [Cell, Cell, Cell] }[] };
export type Gain = { stat: string; statLabel: string; title: string; text: string };
export type Fit = { plan: PlanId; title: string; items: string[] };
/** Item da lista de um plano: classe do <li>, ícone e conteúdo. */
export type PlanItem = { cls?: "key" | "no"; icon: "check" | "dash"; body: ReactNode };
export type PayCard = { icon: "card" | "pix" | "currency" | "ok"; title: string; text: ReactNode };

export interface PricingCopy {
  planName: Record<PlanId, string>;
  jsonLd: { description: string; offer: (name: string) => string };
  hero: {
    eyebrow: string;
    title: ReactNode;
    sub: string;
    seePlans: string;
    compareAll: string;
    floatSmall: string;
    floatText: string;
    vlabel: string;
    issue: string;
    severity: string;
    pagesAffected: string;
    estLoss: string;
    lossValue: string;
    lossPer: string;
    note: string;
  };
  ticket: [string, boolean][];
  ids: { plans: string; compare: string };
  plansLabel: string;
  freePrice: string;
  perMonth: string;
  free: { for: string; items: PlanItem[]; cta: (loggedIn: boolean) => string };
  pro: { badge: string; for: string; items: PlanItem[] };
  agency: { for: string; items: PlanItem[] };
  proSection: { eyebrow: string; title: ReactNode; lead: string };
  gains: Gain[];
  example: {
    eyebrow: string;
    title: ReactNode;
    lead: string;
    vlabel: string;
    issue: string;
    where: string;
    freeText: string;
    freeQuote: string;
    locked: string;
    freeNote: string;
    proNote: string;
  };
  fitSection: { eyebrow: string; title: ReactNode; lead: string };
  fit: Fit[];
  compare: { eyebrow: string; title: ReactNode; lead: string; tableLabel: string; feature: string };
  groups: Group[];
  included: string;
  notIncluded: string;
  pay: { eyebrow: string; title: ReactNode; lead: string; cards: PayCard[] };
  end: { title: ReactNode; text: string; cta: string };
}

const CHECKS = ALL_CHECKS.length;
const { free, pro, agency } = PLANS;
const L = (id: PlanId) => PLANS[id].limits;
const per = (pick: (id: PlanId) => string): [Cell, Cell, Cell] => [pick("free"), pick("pro"), pick("agency")];

function pt(): PricingCopy {
  const n = new Intl.NumberFormat("pt-BR");
  const sites = (k: number) => (k === 1 ? "1 site" : `${n.format(k)} sites`);
  const secs = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${n.format(Math.round(ms / 6_000) / 10)} min`);
  const depthAndLinks = (id: PlanId): PlanItem => ({
    icon: "check",
    body: (
      <>
        {L(id).crawl.maxDepth} níveis de links e até {n.format(L(id).crawl.maxLinkChecks)} links checados
      </>
    ),
  });
  const audits = (id: PlanId): PlanItem => ({
    icon: "check",
    body: (
      <span>
        <strong>{n.format(L(id).auditsPerMonth)} auditorias</strong> por mês
      </span>
    ),
  });
  const pages = (id: PlanId): PlanItem => ({ icon: "check", body: <>Até {n.format(L(id).maxPagesPerAudit)} páginas por auditoria</> });
  const sitesItem = (id: PlanId): PlanItem => ({ icon: "check", body: <>{sites(L(id).maxSitesPerMonth)}</> });

  return {
    planName: { free: free.name, pro: pro.name, agency: agency.name },
    jsonLd: {
      description: "Auditoria de SEO técnico com perda estimada em R$, correção pronta e prompts para IA.",
      offer: (name) => `Plano ${name}`,
    },
    hero: {
      eyebrow: "Planos e preços",
      title: (
        <>
          Comece grátis. <em>Assine quando</em> quiser mais.
        </>
      ),
      sub: "Todos os planos encontram os erros do site e mostram quanto eles custam em R$. No Pro, cada problema também vem com o código certo para colar e prompts prontos para a IA que você já usa.",
      seePlans: "Ver os planos",
      compareAll: "Comparar tudo",
      floatSmall: "Pro",
      floatText: "Código e prompts",
      vlabel: "Um problema da auditoria · exemplo",
      issue: "Títulos repetidos",
      severity: "Importante",
      pagesAffected: "Páginas afetadas",
      estLoss: "Perda estimada",
      lossValue: "R$ 570",
      lossPer: "/mês",
      note: "No Grátis, o código e os prompts vêm só no problema mais importante de cada auditoria.",
    },
    ticket: [
      ["O problema e as páginas", true],
      ["Quanto custa em R$", true],
      ["O código certo para colar", false],
      ["Prompts para IA", false],
    ],
    ids: { plans: "planos", compare: "comparar" },
    plansLabel: "Planos",
    freePrice: "R$ 0",
    perMonth: "/mês",
    free: {
      for: "Para conhecer a Hedoseo.",
      items: [
        { icon: "check", body: <>{CHECKS} verificações de SEO em cada auditoria</> },
        audits("free"),
        pages("free"),
        depthAndLinks("free"),
        sitesItem("free"),
        { icon: "check", body: "Perda estimada em R$" },
        { icon: "check", body: "Correção pronta e prompts do problema mais importante" },
        { cls: "no", icon: "dash", body: "Monitoramento semanal com alerta" },
        { cls: "no", icon: "dash", body: "Correções e prompts dos outros problemas" },
      ],
      cta: (loggedIn) => (loggedIn ? "Auditar um site" : "Criar conta grátis"),
    },
    pro: {
      badge: "Com prompts",
      for: "Para quem cuida do próprio site.",
      items: [
        {
          cls: "key",
          icon: "check",
          body: (
            <span>
              <strong>Correção pronta em todos os problemas</strong>: o código certo para colar em cada página afetada
            </span>
          ),
        },
        {
          cls: "key",
          icon: "check",
          body: (
            <span>
              <strong>Prompts para IA por ferramenta</strong>: editor de código, ChatGPT ou Gemini, servidor e textos
            </span>
          ),
        },
        audits("pro"),
        pages("pro"),
        depthAndLinks("pro"),
        sitesItem("pro"),
        { icon: "check", body: "Perda estimada em R$" },
        {
          cls: "key",
          icon: "check",
          body: (
            <span>
              <strong>Monitoramento semanal de SEO e IAs</strong>: avisamos por e‑mail se uma atualização do site quebrar o Google ou a citação no ChatGPT e no Perplexity
            </span>
          ),
        },
      ],
    },
    agency: {
      for: "Para quem cuida de vários clientes.",
      items: [
        {
          icon: "check",
          body: (
            <span>
              <strong>Tudo do Pro</strong>, com mais volume
            </span>
          ),
        },
        audits("agency"),
        pages("agency"),
        depthAndLinks("agency"),
        sitesItem("agency"),
        { icon: "check", body: "Correção pronta e prompts em todos os sites" },
        {
          icon: "check",
          body: (
            <span>
              Relatórios com a sua marca <span className="soon">Em breve</span>
            </span>
          ),
        },
      ],
    },
    proSection: {
      eyebrow: "O que o Pro muda",
      title: (
        <>
          Do diagnóstico <em>à correção</em>.
        </>
      ),
      lead: "O Grátis mostra o que está errado e quanto custa. O Pro entrega o que fazer em cada problema e analisa o site com mais profundidade.",
    },
    gains: [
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
    ],
    example: {
      eyebrow: "Na prática",
      title: (
        <>
          O mesmo problema, <em>nos dois planos</em>.
        </>
      ),
      lead: "No Grátis você sabe o que está errado. No Pro você recebe o texto pronto para colar no editor ou na IA, e ela faz a correção com você.",
      vlabel: "Exemplo de auditoria",
      issue: "Títulos duplicados",
      where: "em 3 páginas de lojaexemplo.com.br",
      freeText: "Você vê o problema, as páginas afetadas e o que deve ser feito:",
      freeQuote: "Dê a cada página um título único que descreva seu conteúdo específico.",
      locked: "A correção pronta deste problema, com o código para colar e os prompts para IA, está no plano Pro.",
      freeNote: "No Grátis, só o problema mais importante de cada auditoria vem com a correção e os prompts.",
      proNote:
        "Este é o prompt que a Hedoseo gera, só com o site trocado por um exemplo. No seu, vêm o endereço, o código e as páginas do seu site.",
    },
    fitSection: {
      eyebrow: "Qual escolher",
      title: (
        <>
          Assine só se <em>fizer sentido</em>.
        </>
      ),
      lead: "Comece pelo Grátis. Se a primeira auditoria mostrar muitos problemas ou uma perda alta, o Pro costuma se pagar.",
    },
    fit: [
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
    ],
    compare: {
      eyebrow: "Comparação",
      title: (
        <>
          O que cada plano <em>inclui</em>.
        </>
      ),
      lead: "As auditorias e os sites contam por mês e voltam a zero no dia 1.",
      tableLabel: "O que cada plano inclui",
      feature: "Recurso",
    },
    groups: [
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
    ],
    included: "Incluso",
    notIncluded: "Não incluso",
    pay: {
      eyebrow: "Pagamento",
      title: (
        <>
          Cartão ou <em>Pix</em>.
        </>
      ),
      lead: "O pagamento é feito pelo Mercado Pago. Você precisa estar com a conta criada; se não estiver, a Hedoseo pede o login e volta para esta página.",
      cards: [
        { icon: "card", title: "Cartão", text: "No anual, uma cobrança à vista por ano; no mensal, todo mês. Renova sozinho até você cancelar." },
        {
          icon: "pix",
          title: "Pix",
          text: (
            <>
              Cada pagamento libera {PIX_ANNUAL_PERIOD_DAYS} dias (anual) ou {PIX_PERIOD_DAYS} dias (mensal). Não renova sozinho: quando acabar, você paga de novo se quiser continuar.
            </>
          ),
        },
        { icon: "ok", title: "Liberação", text: "O plano é liberado na sua conta assim que o Mercado Pago confirma o pagamento." },
      ],
    },
    end: {
      title: (
        <>
          Veja primeiro o que <em>está errado</em> no seu site.
        </>
      ),
      text: "A auditoria grátis mostra os erros e a perda em R$. Depois você decide se o Pro vale para você.",
      cta: "Analisar meu site grátis",
    },
  };
}

function en(): PricingCopy {
  const n = new Intl.NumberFormat("en-US");
  const sites = (k: number) => (k === 1 ? "1 site" : `${n.format(k)} sites`);
  const secs = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${n.format(Math.round(ms / 6_000) / 10)} min`);
  const depthAndLinks = (id: PlanId): PlanItem => ({
    icon: "check",
    body: (
      <>
        {L(id).crawl.maxDepth} link levels and up to {n.format(L(id).crawl.maxLinkChecks)} links checked
      </>
    ),
  });
  const audits = (id: PlanId): PlanItem => ({
    icon: "check",
    body: (
      <span>
        <strong>{n.format(L(id).auditsPerMonth)} audits</strong> per month
      </span>
    ),
  });
  const pages = (id: PlanId): PlanItem => ({ icon: "check", body: <>Up to {n.format(L(id).maxPagesPerAudit)} pages per audit</> });
  const sitesItem = (id: PlanId): PlanItem => ({ icon: "check", body: <>{sites(L(id).maxSitesPerMonth)}</> });
  const planName: Record<PlanId, string> = { free: "Free", pro: "Pro", agency: "Agency" };

  return {
    planName,
    jsonLd: {
      description:
        "Technical SEO and GEO audit with estimated revenue loss, ready-to-paste fixes and AI prompts. Prices in Brazilian reais (BRL).",
      offer: (name) => `${name} plan`,
    },
    hero: {
      eyebrow: "Plans and pricing",
      title: (
        <>
          Start free. <em>Upgrade when</em> you need more.
        </>
      ),
      sub: "Every plan finds the errors on your site and shows what they cost you. On Pro, every issue also comes with the right code to paste and ready-made prompts for the AI tools you already use.",
      seePlans: "See the plans",
      compareAll: "Compare everything",
      floatSmall: "Pro",
      floatText: "Code and prompts",
      vlabel: "An issue from the audit · example",
      issue: "Duplicate titles",
      severity: "Important",
      pagesAffected: "Pages affected",
      estLoss: "Estimated loss",
      lossValue: "R$570",
      lossPer: "/mo",
      note: "On Free, code and prompts come only with the most important issue in each audit.",
    },
    ticket: [
      ["The issue and the pages", true],
      ["What it costs you", true],
      ["The right code to paste", false],
      ["AI prompts", false],
    ],
    ids: { plans: "plans", compare: "compare" },
    plansLabel: "Plans",
    freePrice: "R$0",
    perMonth: "/mo",
    free: {
      for: "To get to know Hedoseo.",
      items: [
        { icon: "check", body: <>{CHECKS} SEO checks in every audit</> },
        audits("free"),
        pages("free"),
        depthAndLinks("free"),
        sitesItem("free"),
        { icon: "check", body: "Estimated revenue loss" },
        { icon: "check", body: "Ready-made fix and prompts for the most important issue" },
        { cls: "no", icon: "dash", body: "Weekly monitoring with alerts" },
        { cls: "no", icon: "dash", body: "Fixes and prompts for the other issues" },
      ],
      cta: (loggedIn) => (loggedIn ? "Audit a site" : "Create a free account"),
    },
    pro: {
      badge: "With prompts",
      for: "For people who run their own site.",
      items: [
        {
          cls: "key",
          icon: "check",
          body: (
            <span>
              <strong>Ready-made fix for every issue</strong>: the right code to paste on each affected page
            </span>
          ),
        },
        {
          cls: "key",
          icon: "check",
          body: (
            <span>
              <strong>AI prompts for each tool</strong>: code editor, ChatGPT or Gemini, server, and copy
            </span>
          ),
        },
        audits("pro"),
        pages("pro"),
        depthAndLinks("pro"),
        sitesItem("pro"),
        { icon: "check", body: "Estimated revenue loss" },
        {
          cls: "key",
          icon: "check",
          body: (
            <span>
              <strong>Weekly SEO and AI monitoring</strong>: we email you if a site update breaks your Google rankings or your citations in ChatGPT and Perplexity
            </span>
          ),
        },
      ],
    },
    agency: {
      for: "For people who look after many clients.",
      items: [
        {
          icon: "check",
          body: (
            <span>
              <strong>Everything in Pro</strong>, with more volume
            </span>
          ),
        },
        audits("agency"),
        pages("agency"),
        depthAndLinks("agency"),
        sitesItem("agency"),
        { icon: "check", body: "Ready-made fixes and prompts on every site" },
        {
          icon: "check",
          body: (
            <span>
              White-label reports <span className="soon">Coming soon</span>
            </span>
          ),
        },
      ],
    },
    proSection: {
      eyebrow: "What Pro adds",
      title: (
        <>
          From diagnosis <em>to fix</em>.
        </>
      ),
      lead: "Free shows you what's wrong and what it costs. Pro tells you what to do about every issue and audits your site in more depth.",
    },
    gains: [
      {
        stat: "Every",
        statLabel: "issue comes with code",
        title: "A ready-made fix for each issue",
        text: "On Free, only the most important issue comes with code. On Pro, every issue includes the right snippet to paste on each affected page.",
      },
      {
        stat: "4",
        statLabel: "prompt versions",
        title: "Prompts for the tool you use",
        text: "AI code editor, ChatGPT or Gemini, server and hosting, and copy. Every prompt already includes the URL, the current code and what to change.",
      },
      {
        stat: n.format(pro.limits.maxPagesPerAudit),
        statLabel: "pages per audit",
        title: "A deeper audit",
        text: `${pro.limits.crawl.maxDepth} link levels and up to ${n.format(pro.limits.crawl.maxLinkChecks)} links checked, versus ${free.limits.maxPagesPerAudit} pages, ${free.limits.crawl.maxDepth} levels and ${free.limits.crawl.maxLinkChecks} links on Free. On a large site, that finds issues a quick scan can't reach.`,
      },
      {
        stat: n.format(pro.limits.auditsPerMonth),
        statLabel: "audits per month",
        title: "Room to fix and re-check",
        text: `Fix, audit again and watch your score go up, across up to ${sites(pro.limits.maxSitesPerMonth)} per month.`,
      },
    ],
    example: {
      eyebrow: "In practice",
      title: (
        <>
          The same issue, <em>on both plans</em>.
        </>
      ),
      lead: "On Free you know what's wrong. On Pro you get text ready to paste into your editor or AI tool, and it makes the fix with you.",
      vlabel: "Sample audit",
      issue: "Duplicate titles",
      where: "on 3 pages of examplestore.com",
      freeText: "You see the issue, the affected pages and what needs to be done:",
      freeQuote: "Give each page a unique title that describes its specific content.",
      locked: "The ready-made fix for this issue, with the code to paste and the AI prompts, is on the Pro plan.",
      freeNote: "On Free, only the most important issue in each audit comes with the fix and the prompts.",
      proNote:
        "This is the prompt Hedoseo generates, with the site swapped for an example. Yours will include your own URL, code and pages.",
    },
    fitSection: {
      eyebrow: "Which one",
      title: (
        <>
          Only upgrade if <em>it makes sense</em>.
        </>
      ),
      lead: "Start with Free. If your first audit shows lots of issues or a high estimated loss, Pro usually pays for itself.",
    },
    fit: [
      {
        plan: "free",
        title: "To try it out",
        items: [
          `Your site has up to ${free.limits.maxPagesPerAudit} pages`,
          "You want to know your score and what's wrong",
          "You can fix things from the explanation",
        ],
      },
      {
        plan: "pro",
        title: "To actually fix things",
        items: [
          `Your site has more than ${free.limits.maxPagesPerAudit} pages`,
          "You want ready-made code, or you use AI to work on your site",
          "You'll audit again after fixing",
        ],
      },
      {
        plan: "agency",
        title: "For many clients",
        items: [
          `You look after more than ${pro.limits.maxSitesPerMonth} sites a month`,
          `Your sites have more than ${n.format(pro.limits.maxPagesPerAudit)} pages`,
          `You need more than ${pro.limits.auditsPerMonth} audits a month`,
        ],
      },
    ],
    compare: {
      eyebrow: "Comparison",
      title: (
        <>
          What each plan <em>includes</em>.
        </>
      ),
      lead: "Audits and sites are counted per calendar month (Brasília time) and reset on the 1st.",
      tableLabel: "What each plan includes",
      feature: "Feature",
    },
    groups: [
      {
        title: "Analysis",
        rows: [
          { label: "SEO checks", hint: "Indexing, titles, links, speed, security, mobile, structured data", values: per(() => `${CHECKS}`) },
          { label: "Pages per audit", values: per((id) => n.format(L(id).maxPagesPerAudit)) },
          { label: "Depth", hint: "Link levels followed from the home page", values: per((id) => `${L(id).crawl.maxDepth} levels`) },
          { label: "Links checked", hint: "Links tested to find broken ones", values: per((id) => `up to ${n.format(L(id).crawl.maxLinkChecks)}`) },
          { label: "Crawl time", hint: "How long the audit can spend reading your site", values: per((id) => `up to ${secs(L(id).crawl.budgetMs)}`) },
        ],
      },
      {
        title: "Results",
        rows: [
          { label: "Score from 0 to 100, plus scores by area", values: [true, true, true] },
          { label: "Estimated revenue loss", hint: "Total and per issue, in Brazilian reais (R$)", values: [true, true, true] },
          { label: "Ready-to-paste fix", hint: "The right code for each affected page", values: ["Most important issue only", "Every issue", "Every issue"] },
          { label: "AI prompts", hint: "Code editor, ChatGPT or Gemini, server, and copy", values: ["Most important issue only", "Every issue", "Every issue"] },
        ],
      },
      {
        title: "Tracking",
        rows: [
          { label: "Score history and chart", values: [true, true, true] },
          { label: "Weekly monitoring", hint: "A new audit every week, with an email alert if an update breaks your SEO or how AI tools read your site", values: [false, true, true] },
          { label: "What's new, worse or resolved", hint: "Comparison between your last two audits", values: [true, true, true] },
        ],
      },
      {
        title: "Monthly volume",
        rows: [
          { label: "Audits", values: per((id) => n.format(L(id).auditsPerMonth)) },
          { label: "Different sites", values: per((id) => sites(L(id).maxSitesPerMonth)) },
          { label: "White-label reports", values: [false, false, "Coming soon"] },
        ],
      },
    ],
    included: "Included",
    notIncluded: "Not included",
    pay: {
      eyebrow: "Payment",
      title: (
        <>
          Card, <em>billed in reais</em>.
        </>
      ),
      lead: "Payments are processed by Mercado Pago. You need a Hedoseo account; if you're not logged in, we'll ask you to log in and bring you back to this page.",
      cards: [
        { icon: "card", title: "Credit card", text: "Annual is charged once a year, upfront; monthly is charged every month. It renews automatically until you cancel." },
        {
          icon: "currency",
          title: "Currency",
          text: "Prices are in Brazilian reais (BRL), and that's what Mercado Pago charges. If your card was issued outside Brazil, your bank converts the amount and may add a foreign transaction fee. US$ amounts on this page are approximate.",
        },
        { icon: "ok", title: "Activation", text: "Your plan is activated on your account as soon as Mercado Pago confirms the payment." },
      ],
    },
    end: {
      title: (
        <>
          First, see what&apos;s <em>wrong</em> with your site.
        </>
      ),
      text: "The free audit shows the errors and what they cost you. Then you decide whether Pro is worth it for you.",
      cta: "Analyze my site for free",
    },
  };
}

export const PRICING_COPY: Record<Lang, PricingCopy> = { pt: pt(), en: en() };
