/**
 * Textos da página de planos nos dois idiomas (/precos e /en/pricing). O português é o de main, palavra por
 * palavra; o inglês é a tradução. Os números vêm de PLANS e de ALL_CHECKS, então mudam sozinhos com o código.
 * Fragmentos JSX seguem a mesma forma do JSX original para o HTML do português sair igual.
 */
import { PLANS, UNLIMITED_AUDITS, type PlanId } from "@/lib/billing/plans";
import { LOCKED_FIX_MESSAGE } from "@/lib/plan-features";
import { ALL_CHECKS } from "@/lib/checks";
import { toUSD } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";

/** Cada valor da tabela: true = incluso, false = não, texto = detalhe. */
export type Cell = boolean | string;
export type Row = [Cell, Cell, Cell, Cell];

export const CHECKS = ALL_CHECKS.length;
const { free, starter, pro, agency } = PLANS;
const L = (id: PlanId) => PLANS[id].limits;

/**
 * Formatação de números e de preços no idioma da página. Os preços ficam em reais em PLANS; em inglês
 * aparecem em dólar (toUSD, só exibição), com o valor cobrado em reais ao lado.
 */
export function formatters(lang: Lang) {
  const en = lang === "en";
  const n = new Intl.NumberFormat(en ? "en-US" : "pt-BR");
  const digits = (v: number) => ({ minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
  /** "R$ 50" em português, "$9" em inglês (convertido de reais). */
  const money = en
    ? (v: number) => `$${toUSD(v).toLocaleString("en-US")}`
    : (v: number) => `R$ ${v.toLocaleString("pt-BR", digits(v))}`;
  /** Valor que a Kiwify cobra de fato, em reais ("R$50"). Só no inglês, ao lado do dólar. */
  const billed = (v: number) => `R$${v.toLocaleString("en-US", digits(v))}`;
  const sites = (k: number) => (k === 1 ? "1 site" : `${n.format(k)} sites`);
  const audits = (id: PlanId) =>
    PLANS[id].limits.auditsPerMonth >= UNLIMITED_AUDITS ? (en ? "Unlimited" : "Ilimitadas") : n.format(PLANS[id].limits.auditsPerMonth);
  const secs = (ms: number) =>
    ms < 60_000 ? `${Math.round(ms / 1000)} ${en ? "sec" : "s"}` : `${n.format(Math.round(ms / 6_000) / 10)} min`;
  return { n, money, billed, sites, audits, secs };
}

const per = (pick: (id: PlanId) => string): Row => [pick("free"), pick("starter"), pick("pro"), pick("agency")];

export function getCopy(lang: Lang) {
  const { n, money, sites, audits, secs } = formatters(lang);
  return lang === "en" ? copyEn() : copyPt();

  function copyPt() {
    return {
      planName: { free: free.name, starter: starter.name, pro: pro.name, agency: agency.name } as Record<PlanId, string>,
      anchors: { plans: "planos", compare: "comparar" },
      included: "Incluso",
      notIncluded: "Não incluso",
      unit: { month: "/mês", year: "/ano" },
      priceNote: {
        year: (perMonth: number, saving: { brl: number; percent: number }) =>
          `À vista. Equivale a ${money(perMonth)}/mês: economia de ${money(saving.brl)} (${saving.percent}%) no ano.`,
        orAnnual: (annual: number, percent: number) => `Ou ${money(annual)}/ano à vista (${percent}% a menos).`,
        monthlyOnly: "Este plano é só mensal.",
        monthly: "Cobrança mensal.",
      },
      jsonLd: {
        description: "Auditoria de SEO técnico com perda estimada em R$, correção pronta e prompts para IA.",
        offer: (name: string) => `Plano ${name}`,
        offerAnnual: (name: string) => `Plano ${name} anual`,
      },
      ticket: [
        ["O problema e as páginas", true],
        ["Quanto custa em R$", true],
        ["O código certo para colar", false],
        ["Prompts para IA", false],
      ] as [string, boolean][],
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
      ] as { title: string; rows: { label: string; hint?: string; values: Row }[] }[],
      gains: [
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
      ],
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
      ] as { plan: PlanId; title: string; items: string[] }[],

      hero: {
        eyebrow: "Planos e preços",
        title: (
          <>
            Comece grátis. <em>Assine quando</em> quiser mais.
          </>
        ),
        sub: (
          <>
            Todos os planos encontram os erros do site e mostram quanto eles custam em R$. A partir de{" "}
            {money(starter.priceBRL)} por mês, cada problema também vem com o código certo para colar e prompts prontos
            para a IA que você já usa.
          </>
        ),
        seePlans: "Ver os planos",
        compareAll: "Comparar tudo",
        floatFrom: <>Desde {money(starter.priceBRL)}/mês</>,
        floatWhat: "Código e prompts",
        vlabel: "Um problema da auditoria · exemplo",
        issue: "Títulos repetidos",
        severity: "Importante",
        affected: "Páginas afetadas",
        loss: "Perda estimada",
        lossValue: (
          <>
            R$ 570<i>/mês</i>
          </>
        ),
        colFree: "Grátis",
        colPaid: "Pagos",
        note: "No Grátis, o código e os prompts vêm só em uma melhoria simples, como amostra.",
      },
      cycle: {
        label: "Ciclo de pagamento",
        monthly: "Mensal",
        annual: (pct: number) => (
          <>
            Anual <span>Economize {pct}%</span>
          </>
        ),
      },
      plansLabel: "Planos",
      freeCard: {
        unit: "/mês",
        note: "Sem cartão.",
        for: "Para conhecer a Hedoseo.",
        items: [
          <>{CHECKS} verificações de SEO em cada auditoria</>,
          <span key="a">
            <strong>{audits("free")} auditorias</strong> por mês em {sites(free.limits.maxSitesPerMonth)}
          </span>,
          <>Até {n.format(free.limits.maxPagesPerAudit)} páginas por auditoria</>,
          <>Nota, lista de problemas e perda estimada em R$</>,
          <>Correção pronta de uma melhoria simples, como amostra</>,
        ],
        no: ["Correções e prompts dos problemas críticos e importantes", "Reauditoria semanal com alerta por e‑mail"],
        ctaUser: "Auditar um site",
        ctaGuest: "Criar conta grátis",
      },
      starterCard: {
        badge: "Para começar",
        for: "Para quem cuida do próprio site.",
        key: [
          <span key="k1">
            <strong>Correção pronta em todos os problemas</strong>: o código certo para colar em cada página
            afetada
          </span>,
          <span key="k2">
            <strong>Prompts para IA por ferramenta</strong>: editor de código, ChatGPT ou Gemini, servidor e
            textos
          </span>,
        ],
        items: [
          <span key="a">
            <strong>Auditorias ilimitadas</strong> em {sites(starter.limits.maxSitesPerMonth)}
          </span>,
          <>Até {n.format(starter.limits.maxPagesPerAudit)} páginas por auditoria</>,
          <>Reauditoria semanal com alerta por e‑mail</>,
          <>Perda estimada em R$</>,
        ],
      },
      proCard: {
        for: "Para sites grandes ou vários sites.",
        items: [
          <span key="a">
            <strong>Tudo do {starter.name}</strong>, em até {sites(pro.limits.maxSitesPerMonth)}
          </span>,
          <span key="b">
            <strong>Auditoria profunda</strong>: até {n.format(pro.limits.maxPagesPerAudit)} páginas
          </span>,
          <>
            {pro.limits.crawl.maxDepth} níveis de links e até {n.format(pro.limits.crawl.maxLinkChecks)} links checados
          </>,
          <span key="c">
            <strong>{audits("pro")} auditorias</strong> por mês
          </span>,
          <>Reauditoria semanal com alerta por e‑mail</>,
        ],
      },
      agencyCard: {
        for: "Para quem cuida de vários clientes.",
        items: [
          <span key="a">
            <strong>Tudo do Pro</strong>, em até {sites(agency.limits.maxSitesPerMonth)}
          </span>,
          <span key="b">
            <strong>{audits("agency")} auditorias</strong> por mês
          </span>,
          <>Até {n.format(agency.limits.maxPagesPerAudit)} páginas por auditoria</>,
          <>
            {agency.limits.crawl.maxDepth} níveis de links e até {n.format(agency.limits.crawl.maxLinkChecks)} links checados
          </>,
          <span key="c">
            Relatórios com a sua marca <span className="soon">Em breve</span>
          </span>,
        ],
      },
      gainsHead: {
        eyebrow: "O que a assinatura muda",
        title: (
          <>
            Do diagnóstico <em>à correção</em>.
          </>
        ),
        lead: (
          <>
            O Grátis mostra o que está errado e quanto custa. Os planos pagos entregam o que fazer em cada problema e
            vigiam o site toda semana.
          </>
        ),
      },
      example: {
        eyebrow: "Na prática",
        title: (
          <>
            O mesmo problema, <em>com e sem assinatura</em>.
          </>
        ),
        lead: (
          <>
            No Grátis você sabe o que está errado. Assinando, você recebe o texto pronto para colar no editor ou na
            IA, e ela faz a correção com você.
          </>
        ),
        vlabel: "Exemplo de auditoria",
        issue: (
          <>
            Títulos duplicados <span>em 3 páginas de lojaexemplo.com.br</span>
          </>
        ),
        freeTag: "Grátis",
        freeText: (
          <>
            Você vê o problema, as páginas afetadas e o que deve ser feito:{" "}
            <q>Dê a cada página um título único que descreva seu conteúdo específico.</q>
          </>
        ),
        locked: LOCKED_FIX_MESSAGE,
        freeNote: (
          <>
            No Grátis, só uma melhoria simples de cada auditoria vem com a correção e os prompts, como amostra.
          </>
        ),
        paidTag: "Starter, Pro e Agência",
        paidNote: (
          <>
            Este é o prompt que a Hedoseo gera, só com o site trocado por um exemplo. No seu, vêm o endereço, o
            código e as páginas do seu site.
          </>
        ),
      },
      fitHead: {
        eyebrow: "Qual escolher",
        title: (
          <>
            Assine só se <em>fizer sentido</em>.
          </>
        ),
        lead: (
          <>
            Comece pelo Grátis. Se a primeira auditoria mostrar problemas críticos ou uma perda alta, o {starter.name}{" "}
            costuma se pagar.
          </>
        ),
      },
      compare: {
        eyebrow: "Comparação",
        title: (
          <>
            O que cada plano <em>inclui</em>.
          </>
        ),
        lead: <>As auditorias e os sites contam por mês e voltam a zero no dia 1.</>,
        tableLabel: "O que cada plano inclui",
        feature: "Recurso",
      },
      pay: {
        eyebrow: "Pagamento",
        title: (
          <>
            Pix ou <em>cartão</em>.
          </>
        ),
        lead: (
          <>
            O pagamento é feito no checkout seguro da Kiwify, com ativação imediata. Use no checkout o mesmo
            e-mail da sua conta na Hedoseo; se você estiver logado, ele já vai preenchido.
          </>
        ),
        card: { title: "Cartão", text: <>Renova sozinho até você cancelar: todo mês no plano mensal, uma vez por ano no anual.</> },
        activation: { title: "Liberação", text: <>O plano é liberado na sua conta assim que a Kiwify confirma o pagamento. Se ainda não tiver conta, crie com o mesmo e-mail e o plano aparece no primeiro login.</> },
      },
      end: {
        title: (
          <>
            Veja primeiro o que <em>está errado</em> no seu site.
          </>
        ),
        text: <>A auditoria grátis mostra os erros e a perda em R$. Depois você decide se assinar vale para você.</>,
        cta: "Analisar meu site grátis",
      },
    };
  }

  function copyEn(): ReturnType<typeof copyPt> {
    return {
      planName: { free: "Free", starter: "Starter", pro: "Pro", agency: "Agency" },
      anchors: { plans: "plans", compare: "compare" },
      included: "Included",
      notIncluded: "Not included",
      unit: { month: "/mo", year: "/yr" },
      priceNote: {
        year: (perMonth: number, saving: { brl: number; percent: number }) =>
          `Paid upfront. Works out to ${money(perMonth)}/mo, saving ${money(saving.brl)} (${saving.percent}%) a year.`,
        orAnnual: (annual: number, percent: number) => `Or ${money(annual)}/yr paid upfront (${percent}% less).`,
        monthlyOnly: "This plan is monthly only.",
        monthly: "Billed monthly.",
      },
      jsonLd: {
        description: "Technical SEO audit with the estimated loss in dollars, ready-made fixes, and AI prompts.",
        offer: (name: string) => `${name} plan`,
        offerAnnual: (name: string) => `${name} annual plan`,
      },
      ticket: [
        ["The issue and the pages", true],
        ["What it costs you in $", true],
        ["The right code to paste", false],
        ["AI prompts", false],
      ],
      groups: [
        {
          title: "Analysis",
          rows: [
            { label: "SEO checks", hint: "Indexing, titles, links, speed, security, mobile, structured data", values: per(() => `${CHECKS}`) },
            { label: "Pages per audit", values: per((id) => n.format(L(id).maxPagesPerAudit)) },
            { label: "Crawl depth", hint: "Levels of links followed from the home page", values: per((id) => `${L(id).crawl.maxDepth} levels`) },
            { label: "Links checked", hint: "Links tested to find broken ones", values: per((id) => `up to ${n.format(L(id).crawl.maxLinkChecks)}`) },
            { label: "Crawl time", hint: "How long the audit can spend reading the site", values: per((id) => `up to ${secs(L(id).crawl.budgetMs)}`) },
          ],
        },
        {
          title: "Results",
          rows: [
            { label: "Score from 0 to 100, plus scores by area", values: [true, true, true, true] },
            { label: "Estimated loss in $", hint: "Total and per issue", values: [true, true, true, true] },
            { label: "GEO: ready for AI search", hint: "/llms.txt, JSON-LD schema, and a robots.txt that allows GPTBot, ClaudeBot, and Google-Extended", values: [true, true, true, true] },
            { label: "Ready-to-paste fix", hint: "The right code for each affected page", values: ["One minor improvement only, as a sample", "Every issue", "Every issue", "Every issue"] },
            { label: "AI prompts", hint: "Code editor, ChatGPT or Gemini, server, and copy", values: ["One minor improvement only, as a sample", "Every issue", "Every issue", "Every issue"] },
          ],
        },
        {
          title: "Monitoring",
          rows: [
            { label: "Score history and chart", values: [true, true, true, true] },
            { label: "Weekly re-audit", hint: "With an email alert when the score drops or a critical error appears", values: [false, true, true, true] },
            { label: "What's new, worse, or fixed", hint: "Comparison between the last two audits", values: [true, true, true, true] },
          ],
        },
        {
          title: "Monthly volume",
          rows: [
            { label: "Audits", values: per(audits) },
            { label: "Different sites", values: per((id) => sites(L(id).maxSitesPerMonth)) },
            { label: "White-label reports", values: [false, false, false, "Coming soon"] },
          ],
        },
      ],
      gains: [
        {
          stat: "All",
          statLabel: "issues come with code",
          title: "A ready-made fix for every issue",
          text: "On Free, only one minor improvement comes with code, as a sample. On paid plans, every issue includes the right snippet to paste on each affected page.",
        },
        {
          stat: "4",
          statLabel: "prompt versions",
          title: "Prompts for the tool you use",
          text: "AI code editor, ChatGPT or Gemini, server and hosting, and copy. Each prompt already includes the URL, the current code, and what to change.",
        },
        {
          stat: n.format(pro.limits.maxPagesPerAudit),
          statLabel: "pages per audit",
          title: "Deeper audits on Pro",
          text: `${pro.limits.crawl.maxDepth} levels of links and up to ${n.format(pro.limits.crawl.maxLinkChecks)} links checked, versus ${free.limits.maxPagesPerAudit} pages, ${free.limits.crawl.maxDepth} levels, and ${free.limits.crawl.maxLinkChecks} links on Free. On a large site, that finds issues a quick scan can't reach.`,
        },
        {
          stat: "Every week",
          statLabel: "re-audit with alerts",
          title: "Your site, watched for you",
          text: `Hedoseo audits your site again every week and emails you when the score drops or a critical error appears. Starter includes unlimited audits on ${sites(starter.limits.maxSitesPerMonth)}; Pro includes ${n.format(pro.limits.auditsPerMonth)} a month on up to ${sites(pro.limits.maxSitesPerMonth)}.`,
        },
      ],
      fit: [
        {
          plan: "free",
          title: "To try it out",
          items: [
            `Your site has up to ${free.limits.maxPagesPerAudit} pages`,
            "You want to know your score and what's wrong",
            "You can make the fixes from the explanation",
          ],
        },
        {
          plan: "starter",
          title: "To fix your own site",
          items: [
            "You run a single site",
            "You want ready-made code, or you use AI to edit your site",
            "You want to hear about it when something breaks",
          ],
        },
        {
          plan: "pro",
          title: "For large sites or several sites",
          items: [
            `Your site has more than ${n.format(starter.limits.maxPagesPerAudit)} pages`,
            `You manage up to ${sites(pro.limits.maxSitesPerMonth)}`,
            "You want the deepest audit",
          ],
        },
        {
          plan: "agency",
          title: "For many clients",
          items: [
            `You manage more than ${pro.limits.maxSitesPerMonth} sites a month`,
            `Your sites have more than ${n.format(pro.limits.maxPagesPerAudit)} pages`,
            `You need more than ${pro.limits.auditsPerMonth} audits a month`,
          ],
        },
      ],

      hero: {
        eyebrow: "Plans and pricing",
        title: (
          <>
            Start free. <em>Upgrade when</em> you need more.
          </>
        ),
        sub: (
          <>
            Every plan finds the errors on your site and shows what they cost you in dollars. Starting at{" "}
            {money(starter.priceBRL)} a month, each issue also comes with the right code to
            paste and ready-made prompts for the AI you already use.
          </>
        ),
        seePlans: "See the plans",
        compareAll: "Compare everything",
        floatFrom: <>From {money(starter.priceBRL)}/mo</>,
        floatWhat: "Code and prompts",
        vlabel: "One issue from an audit · example",
        issue: "Repeated titles",
        severity: "Important",
        affected: "Affected pages",
        loss: "Estimated loss",
        lossValue: (
          <>
            {money(570)}<i>/mo</i>
          </>
        ),
        colFree: "Free",
        colPaid: "Paid",
        note: "On Free, code and prompts come with only one minor improvement, as a sample.",
      },
      cycle: {
        label: "Billing cycle",
        monthly: "Monthly",
        annual: (pct: number) => (
          <>
            Annual <span>Save {pct}%</span>
          </>
        ),
      },
      plansLabel: "Plans",
      freeCard: {
        unit: "/mo",
        note: "No card required.",
        for: "To try Hedoseo.",
        items: [
          <>{CHECKS} SEO checks in every audit</>,
          <span key="a">
            <strong>{audits("free")} audits</strong> a month on {sites(free.limits.maxSitesPerMonth)}
          </span>,
          <>Up to {n.format(free.limits.maxPagesPerAudit)} pages per audit</>,
          <>Score, list of issues, and estimated loss in $</>,
          <>A ready-made fix for one minor improvement, as a sample</>,
        ],
        no: ["Fixes and prompts for critical and important issues", "Weekly re-audit with email alerts"],
        ctaUser: "Audit a site",
        ctaGuest: "Create a free account",
      },
      starterCard: {
        badge: "To get started",
        for: "For people who run their own site.",
        key: [
          <span key="k1">
            <strong>Ready-made fixes for every issue</strong>: the right code to paste on each affected page
          </span>,
          <span key="k2">
            <strong>AI prompts for each tool</strong>: code editor, ChatGPT or Gemini, server, and copy
          </span>,
        ],
        items: [
          <span key="a">
            <strong>Unlimited audits</strong> on {sites(starter.limits.maxSitesPerMonth)}
          </span>,
          <>Up to {n.format(starter.limits.maxPagesPerAudit)} pages per audit</>,
          <>Weekly re-audit with email alerts</>,
          <>Estimated loss in $</>,
        ],
      },
      proCard: {
        for: "For large sites or several sites.",
        items: [
          <span key="a">
            <strong>Everything in Starter</strong>, on up to {sites(pro.limits.maxSitesPerMonth)}
          </span>,
          <span key="b">
            <strong>Deep audits</strong>: up to {n.format(pro.limits.maxPagesPerAudit)} pages
          </span>,
          <>
            {pro.limits.crawl.maxDepth} levels of links and up to {n.format(pro.limits.crawl.maxLinkChecks)} links checked
          </>,
          <span key="c">
            <strong>{audits("pro")} audits</strong> a month
          </span>,
          <>Weekly re-audit with email alerts</>,
        ],
      },
      agencyCard: {
        for: "For people who manage several clients.",
        items: [
          <span key="a">
            <strong>Everything in Pro</strong>, on up to {sites(agency.limits.maxSitesPerMonth)}
          </span>,
          <span key="b">
            <strong>{audits("agency")} audits</strong> a month
          </span>,
          <>Up to {n.format(agency.limits.maxPagesPerAudit)} pages per audit</>,
          <>
            {agency.limits.crawl.maxDepth} levels of links and up to {n.format(agency.limits.crawl.maxLinkChecks)} links checked
          </>,
          <span key="c">
            White-label reports <span className="soon">Coming soon</span>
          </span>,
        ],
      },
      gainsHead: {
        eyebrow: "What a paid plan adds",
        title: (
          <>
            From diagnosis <em>to fix</em>.
          </>
        ),
        lead: (
          <>
            Free shows what&apos;s wrong and what it costs. Paid plans tell you what to do about each issue and check your
            site every week.
          </>
        ),
      },
      example: {
        eyebrow: "In practice",
        title: (
          <>
            The same issue, <em>with and without a plan</em>.
          </>
        ),
        lead: (
          <>
            On Free, you know what&apos;s wrong. With a paid plan, you get text ready to paste into your editor or your AI,
            and it makes the fix with you.
          </>
        ),
        vlabel: "Sample audit",
        issue: (
          <>
            Duplicate titles <span>on 3 pages of examplestore.com</span>
          </>
        ),
        freeTag: "Free",
        freeText: (
          <>
            You see the issue, the affected pages, and what to do:{" "}
            <q>Give each page a unique title that describes its specific content.</q>
          </>
        ),
        // Ainda não existe LOCKED_FIX_MESSAGE em inglês em @/lib/plan-features.
        locked:
          "The ready-made fix for this issue, with the code to paste and the AI prompts, is included in the paid plans, starting with Starter.",
        freeNote: <>On Free, only one minor improvement per audit comes with the fix and prompts, as a sample.</>,
        paidTag: "Starter, Pro, and Agency",
        paidNote: (
          <>
            This is the prompt Hedoseo generates, with the site swapped for an example. Yours includes your own site&apos;s
            URL, code, and pages.
          </>
        ),
      },
      fitHead: {
        eyebrow: "Which one to pick",
        title: (
          <>
            Only upgrade if <em>it makes sense</em>.
          </>
        ),
        lead: (
          <>
            Start with Free. If your first audit shows critical issues or a high loss, Starter usually pays for itself.
          </>
        ),
      },
      compare: {
        eyebrow: "Comparison",
        title: (
          <>
            What each plan <em>includes</em>.
          </>
        ),
        lead: <>Audits and sites are counted per calendar month and reset on the 1st.</>,
        tableLabel: "What each plan includes",
        feature: "Feature",
      },
      pay: {
        eyebrow: "Payment",
        title: (
          <>
            By card, <em>in any currency</em>.
          </>
        ),
        lead: (
          <>
            Payments go through Kiwify&apos;s secure checkout, which charges the price in Brazilian reais; your bank
            converts it to your currency. Use the same email as your Hedoseo account; if you&apos;re logged in, it&apos;s
            filled in for you.
          </>
        ),
        card: { title: "Card", text: <>Renews automatically until you cancel: every month on monthly billing, once a year on annual.</> },
        activation: { title: "Activation", text: <>Your plan is activated as soon as Kiwify confirms the payment. No account yet? Sign up with the same email and the plan shows up on your first login.</> },
      },
      end: {
        title: (
          <>
            First, see what&apos;s <em>wrong</em> with your site.
          </>
        ),
        text: <>The free audit shows the errors and what they cost you. Then you decide whether a paid plan is worth it.</>,
        cta: "Analyze my site for free",
      },
    };
  }
}

/** Nota de moeda da página em inglês (no lugar do cartão do Pix): cobrança em reais, conversão pelo banco. */
export const CURRENCY_NOTE_EN = {
  title: "Currency",
  text: "Prices in dollars are approximate. You're billed the amount in Brazilian reais (BRL) through Kiwify, and your card's bank converts it and may charge a fee.",
};

/** Título do valor em reais ao passar o mouse. */
export const BILLED_TITLE = "The amount Kiwify charges. Your bank converts it to your currency.";
