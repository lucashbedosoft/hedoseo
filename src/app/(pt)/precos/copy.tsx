/**
 * Textos da página de planos nos dois idiomas (/precos e /en/pricing). Os números vêm de PLANS e de
 * ALL_CHECKS, então mudam sozinhos com o código. Nada de número inventado: preço, limite e prazo saem
 * de src/lib/billing/plans.ts e dos Termos (seção 4 e 5).
 */
import { PLANS, UNLIMITED_AUDITS, type PlanId } from "@/lib/billing/plans";
import { LOCKED_FIX_MESSAGE } from "@/lib/plan-features";
import { ALL_CHECKS } from "@/lib/checks";
import { displayPrices } from "@/lib/billing/display-prices";
import type { Lang } from "@/lib/lang";

/** Cada valor da tabela: true = incluso, false = não, texto = detalhe. */
export type Cell = boolean | string;
export type Row = [Cell, Cell, Cell, Cell];

/**
 * Verificações que rodam numa auditoria normal: as do PageSpeed só entram quando a API do Google responde,
 * então o número que mostramos é "mais de" o piso arredondado para baixo (nunca o total do código).
 */
export const CHECKS = Math.floor(ALL_CHECKS.length / 100) * 100;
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
  /** "R$ 50" ou "R$ 32,50" em português, "$9" em inglês (convertido de reais). */
  const money = en
    ? (v: number) => `$${v.toLocaleString("en-US", digits(v))}`
    : (v: number) => `R$ ${v.toLocaleString("pt-BR", digits(v))}`;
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

export function getCopy(lang: Lang, usdBilling = false) {
  const { n, money, billed, sites, audits, secs } = formatters(lang);
  /** Linhas da tabela: só o que muda de um plano para outro (o que é igual em todos vai para "Todos os planos incluem"). */
  const rows = (t: {
    pages: string;
    depth: string;
    levels: string;
    links: string;
    upTo: string;
    time: string;
    fix: string;
    prompts: string;
    sample: string;
    every: string;
    weekly: string;
    audits: string;
    perMonth: string;
    sitesLabel: string;
  }) => [
    { label: t.audits, values: per((id) => `${audits(id)}${L(id).auditsPerMonth >= UNLIMITED_AUDITS ? "" : t.perMonth}`) },
    { label: t.sitesLabel, values: per((id) => sites(L(id).maxSitesPerMonth)) },
    { label: t.pages, values: per((id) => n.format(L(id).maxPagesPerAudit)) },
    { label: t.depth, values: per((id) => `${L(id).crawl.maxDepth} ${t.levels}`) },
    { label: t.links, values: per((id) => `${t.upTo} ${n.format(L(id).crawl.maxLinkChecks)}`) },
    { label: t.time, values: per((id) => `${t.upTo} ${secs(L(id).crawl.budgetMs)}`) },
    { label: t.fix, values: [t.sample, t.every, t.every, t.every] as Row },
    { label: t.prompts, values: [t.sample, t.every, t.every, t.every] as Row },
    { label: t.weekly, values: [false, true, true, true] as Row },
  ];

  return lang === "en" ? copyEn() : copyPt();

  function copyPt() {
    return {
      planName: { free: free.name, starter: starter.name, pro: pro.name, agency: agency.name } as Record<PlanId, string>,
      anchors: { plans: "planos", compare: "comparar", faq: "perguntas" },
      included: "Incluso",
      notIncluded: "Não incluso",
      perMonth: "/mês",
      price: {
        freeNote: "Sem cartão.",
        monthly: (annual: number | null) => (annual ? `Cobrado todo mês. No anual sai ${money(annual / 12)}/mês.` : "Cobrado todo mês."),
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        yearly: (annual: number, _annualBRL: number) => `${money(annual)} cobrados 1x por ano.`,
        was: "Preço no mensal:",
        billedNote: null as null | ((v: number, year: boolean) => string),
      },
      guarantee: "7 dias para desistir · Pix ou cartão",
      jsonLd: {
        description: "Auditoria de SEO técnico com correção pronta e prompts para IA em cada problema.",
        offer: (name: string) => `Plano ${name}`,
        offerAnnual: (name: string) => `Plano ${name} anual`,
      },
      hero: {
        eyebrow: "Planos e preços",
        title: (
          <>
            Preços da Hedoseo: <em>comece grátis.</em>
          </>
        ),
        sub: (
          <>
            Todos os planos acham os problemas técnicos do site. A partir de {money(displayPrices("starter", lang).month)}/mês, cada um vem com
            o código certo para colar e prompts para a IA que você já usa.
          </>
        ),
      },
      cycle: { label: "Ciclo de pagamento", monthly: "Mensal", annual: (pct: number) => <>Anual <span>até −{pct}%</span></> },
      plansLabel: "Planos",
      includesTitle: "Todos os planos incluem",
      includes: [
        `mais de ${CHECKS} verificações`,
        "Nota de 0 a 100",
        "Acesso técnico das IAs",
        "Histórico da nota",
        "Sem fidelidade",
      ],
      cards: {
        free: {
          for: "Para conhecer e ver a nota.",
          items: [
            <span key="a">
              <strong>{audits("free")} auditorias</strong> por mês em {sites(free.limits.maxSitesPerMonth)}
            </span>,
            <>Até {n.format(free.limits.maxPagesPerAudit)} páginas por auditoria</>,
            <>Todos os problemas, com as páginas afetadas e o que fazer</>,
            <>Correção pronta de uma melhoria simples, como amostra</>,
          ],
          no: ["Correção pronta e prompts dos outros problemas", "Reauditoria semanal com alerta"],
          cta: "Analisar grátis",
        },
        starter: {
          badge: "Recomendado",
          for: "Para quem cuida do próprio site.",
          items: [
            <span key="a">
              <strong>Correção pronta em todos os problemas</strong>, página por página
            </span>,
            <span key="b">
              <strong>Prompts para IA</strong>: editor de código, ChatGPT ou Gemini, servidor e textos
            </span>,
            <span key="c">
              <strong>Auditorias ilimitadas</strong> em {sites(starter.limits.maxSitesPerMonth)} (uso justo)
            </span>,
            <>Até {n.format(starter.limits.maxPagesPerAudit)} páginas por auditoria</>,
            <>Reauditoria semanal com alerta por e‑mail</>,
          ],
        },
        pro: {
          for: "Para sites grandes ou vários sites.",
          items: [
            <span key="a">
              <strong>Tudo do {starter.name}</strong>, em até {sites(pro.limits.maxSitesPerMonth)}
            </span>,
            <span key="b">
              <strong>{n.format(pro.limits.auditsPerMonth)} auditorias por mês</strong>, divididas entre os sites
            </span>,
            <>Até {n.format(pro.limits.maxPagesPerAudit)} páginas por auditoria</>,
            <>
              {pro.limits.crawl.maxDepth} níveis de links e até {n.format(pro.limits.crawl.maxLinkChecks)} links checados
            </>,
          ],
        },
        agency: {
          for: "Para quem cuida de vários clientes.",
          items: [
            <span key="a">
              <strong>Tudo do Pro</strong>, em até {sites(agency.limits.maxSitesPerMonth)}
            </span>,
            <span key="b">
              <strong>{n.format(agency.limits.auditsPerMonth)} auditorias por mês</strong>, divididas entre os sites
            </span>,
            <>Até {n.format(agency.limits.maxPagesPerAudit)} páginas por auditoria</>,
            <>
              {agency.limits.crawl.maxDepth} níveis de links e até {n.format(agency.limits.crawl.maxLinkChecks)} links checados
            </>,
          ],
          note: "Relatório com a sua marca: em breve. Ainda não existe, então não conte com ele ao assinar.",
        },
      },
      ctaPaid: (planName: string, yearly: boolean) => (yearly ? `Assinar 1 ano do ${planName}` : `Assinar o plano ${planName}`),
      compare: {
        eyebrow: "Comparação",
        title: (
          <>
            O que muda <em>de um plano para outro</em>.
          </>
        ),
        lead: <>O que é igual em todos está na faixa acima dos planos. Auditorias e sites contam por mês e voltam a zero no dia 1.</>,
        tableLabel: "Diferenças entre os planos",
        feature: "Recurso",
        price: "Preço",
        rows: rows({
          audits: "Auditorias",
          perMonth: " por mês",
          sitesLabel: "Sites diferentes por mês",
          pages: "Páginas por auditoria",
          depth: "Profundidade (níveis de links)",
          levels: "níveis",
          links: "Links checados",
          upTo: "até",
          time: "Tempo de rastreamento",
          fix: "Correção pronta para colar",
          prompts: "Prompts para IA",
          sample: "1 amostra",
          every: "Todos os problemas",
          weekly: "Reauditoria semanal com alerta",
        }),
      },
      example: {
        eyebrow: "Na prática",
        title: (
          <>
            O mesmo problema, <em>com e sem assinatura</em>.
          </>
        ),
        lead: <>No Grátis você sabe o que está errado e o que fazer. Assinando, recebe o texto pronto para colar no editor ou na IA, em 4 versões.</>,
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
        paidTag: "Starter, Pro e Agência",
        paidNote: <>Prompt gerado pela Hedoseo, com o site trocado por um exemplo. No seu vêm o endereço, o código e as páginas do seu site.</>,
      },
      faqTitle: "Perguntas frequentes",
      faq: [
        {
          q: "O Grátis é grátis mesmo?",
          a: `Sim, sem cartão: ${audits("free")} auditorias por mês em 1 site, até ${free.limits.maxPagesPerAudit} páginas cada. Você vê a nota e todos os problemas, com as páginas afetadas e o que fazer. A correção pronta vem em uma melhoria simples, como amostra.`,
        },
        {
          q: "Qual a diferença entre o Starter e o Pro?",
          a: `O Starter faz auditorias ilimitadas (uso justo) em 1 site, com até ${n.format(starter.limits.maxPagesPerAudit)} páginas cada. O Pro faz ${n.format(pro.limits.auditsPerMonth)} auditorias por mês divididas entre até ${pro.limits.maxSitesPerMonth} sites, com até ${n.format(pro.limits.maxPagesPerAudit)} páginas e rastreio mais fundo. Se você cuida de um site só, com até ${n.format(starter.limits.maxPagesPerAudit)} páginas, o Starter basta.`,
        },
        {
          q: "O Pix renova sozinho?",
          a: "Não. No Pix você paga o período (30 dias no mensal, 1 ano no anual) e, quando acabar, paga de novo só se quiser continuar. No cartão, a assinatura renova sozinha até você cancelar.",
        },
        {
          q: "Posso desistir e pedir o dinheiro de volta?",
          a: "Sim. Pelo Código de Defesa do Consumidor, você pode desistir da primeira contratação em até 7 dias e receber o valor de volta: basta pedir por e-mail. Depois disso, cancele quando quiser; o plano vale até o fim do período pago e volta para o Grátis.",
        },
        {
          q: "Preciso criar conta antes de pagar?",
          a: "Não, mas use o mesmo e-mail na compra e na conta: é por ele que o plano é liberado. Se ainda não tiver conta, crie com o e-mail da compra e o plano aparece no primeiro login.",
        },
        {
          q: "A Hedoseo corrige o site por mim?",
          a: "Não. Ela entrega o código certo para colar em cada página afetada e prompts prontos para a sua IA ou para quem cuida do site. Quem aplica é você, a IA ou o seu desenvolvedor.",
        },
        {
          q: "A auditoria mostra quanto eu perco em R$?",
          a: "Só com os seus números. Cada problema vem com o impacto no tráfego (alto, médio ou baixo). Se você informar visitas, conversão e ticket médio no relatório, ele estima em reais; a conta é feita no seu navegador. Não usamos médias de mercado. Isso vale em todos os planos.",
        },
      ],
      end: {
        title: (
          <>
            Veja primeiro o que <em>está errado</em> no seu site.
          </>
        ),
        text: <>A auditoria grátis mostra a nota e os problemas, sem cadastro. Depois você decide se assinar vale a pena.</>,
        cta: "Analisar meu site grátis",
      },
      sticky: { label: (price: string) => `${starter.name} · ${price}/mês`, cta: "Assinar" },
      checkout: {
        title: (plan: string) => `Assinar o plano ${plan}`,
        text: "Qual e-mail você vai usar na compra? Vamos com ele para o pagamento na Kiwify.",
        warn: (
          <>
            Use o <strong>mesmo e-mail</strong> na compra e na sua conta Hedoseo. É por ele que o plano é liberado.
          </>
        ),
        label: "Seu e-mail",
        submit: "Ir para o pagamento",
        cancel: "Cancelar",
        invalid: "Digite um e-mail válido, por exemplo: voce@email.com",
        loginHint: "Já tem conta?",
        login: "Entre primeiro",
      },
      currency: null as null | { title: string; text: string },
    };
  }

  function copyEn(): ReturnType<typeof copyPt> {
    return {
      planName: { free: "Free", starter: "Starter", pro: "Pro", agency: "Agency" },
      anchors: { plans: "plans", compare: "compare", faq: "faq" },
      included: "Included",
      notIncluded: "Not included",
      perMonth: "/mo",
      price: {
        freeNote: "No card required.",
        monthly: (annual: number | null) => (annual ? `Billed monthly. Annual works out to ${money(annual / 12)}/mo.` : "Billed monthly."),
        yearly: (annual: number, annualBRL: number) =>
          usdBilling ? `Billed ${money(annual)} once a year.` : `Billed as ${billed(annualBRL)} (about ${money(annual)}) once a year.`,
        was: "Monthly price:",
        billedNote: (v: number, year: boolean) => (year || usdBilling ? "" : `Billed as ${billed(v)}/mo.`),
      },
      guarantee: "7 days to cancel for a refund · card",
      jsonLd: {
        description: "Technical SEO audit with a ready-made fix and AI prompts for every issue.",
        offer: (name: string) => `${name} plan`,
        offerAnnual: (name: string) => `${name} annual plan`,
      },
      hero: {
        eyebrow: "Plans and pricing",
        title: (
          <>
            Hedoseo pricing: <em>start free.</em>
          </>
        ),
        sub: (
          <>
            Every plan finds your site&apos;s technical issues. From {money(displayPrices("starter", lang).month)}/mo, each one comes with the
            right code to paste and prompts for the AI you already use.
          </>
        ),
      },
      cycle: { label: "Billing cycle", monthly: "Monthly", annual: (pct: number) => <>Annual <span>up to −{pct}%</span></> },
      plansLabel: "Plans",
      includesTitle: "Every plan includes",
      includes: [
        `over ${CHECKS} checks`,
        "Score from 0 to 100",
        "Technical AI access",
        "Score history",
        "No lock-in",
      ],
      cards: {
        free: {
          for: "To try it and see your score.",
          items: [
            <span key="a">
              <strong>{audits("free")} audits</strong> a month on {sites(free.limits.maxSitesPerMonth)}
            </span>,
            <>Up to {n.format(free.limits.maxPagesPerAudit)} pages per audit</>,
            <>Every issue, with the affected pages and what to do</>,
            <>A ready-made fix for one minor improvement, as a sample</>,
          ],
          no: ["Ready-made fixes and prompts for the other issues", "Weekly re-audit with alerts"],
          cta: "Free audit",
        },
        starter: {
          badge: "Recommended",
          for: "For people who run their own site.",
          items: [
            <span key="a">
              <strong>Ready-made fixes for every issue</strong>, page by page
            </span>,
            <span key="b">
              <strong>AI prompts</strong>: code editor, ChatGPT or Gemini, server, and copy
            </span>,
            <span key="c">
              <strong>Unlimited audits</strong> on {sites(starter.limits.maxSitesPerMonth)} (fair use)
            </span>,
            <>Up to {n.format(starter.limits.maxPagesPerAudit)} pages per audit</>,
            <>Weekly re-audit with email alerts</>,
          ],
        },
        pro: {
          for: "For large sites or several sites.",
          items: [
            <span key="a">
              <strong>Everything in Starter</strong>, on up to {sites(pro.limits.maxSitesPerMonth)}
            </span>,
            <span key="b">
              <strong>{n.format(pro.limits.auditsPerMonth)} audits a month</strong>, shared across your sites
            </span>,
            <>Up to {n.format(pro.limits.maxPagesPerAudit)} pages per audit</>,
            <>
              {pro.limits.crawl.maxDepth} link levels and up to {n.format(pro.limits.crawl.maxLinkChecks)} links checked
            </>,
          ],
        },
        agency: {
          for: "For people who manage several clients.",
          items: [
            <span key="a">
              <strong>Everything in Pro</strong>, on up to {sites(agency.limits.maxSitesPerMonth)}
            </span>,
            <span key="b">
              <strong>{n.format(agency.limits.auditsPerMonth)} audits a month</strong>, shared across your sites
            </span>,
            <>Up to {n.format(agency.limits.maxPagesPerAudit)} pages per audit</>,
            <>
              {agency.limits.crawl.maxDepth} link levels and up to {n.format(agency.limits.crawl.maxLinkChecks)} links checked
            </>,
          ],
          note: "White-label reports: coming soon. They don't exist yet, so don't count on them when you subscribe.",
        },
      },
      ctaPaid: (planName: string, yearly: boolean) => (yearly ? `Get 1 year of ${planName}` : `Subscribe to ${planName}`),
      compare: {
        eyebrow: "Comparison",
        title: (
          <>
            What changes <em>from plan to plan</em>.
          </>
        ),
        lead: <>What&apos;s the same on every plan is in the strip above the plans. Audits and sites are counted per calendar month and reset on the 1st.</>,
        tableLabel: "Differences between plans",
        feature: "Feature",
        price: "Price",
        rows: rows({
          audits: "Audits",
          perMonth: " a month",
          sitesLabel: "Different sites a month",
          pages: "Pages per audit",
          depth: "Crawl depth (link levels)",
          levels: "levels",
          links: "Links checked",
          upTo: "up to",
          time: "Crawl time",
          fix: "Ready-to-paste fix",
          prompts: "AI prompts",
          sample: "1 sample",
          every: "Every issue",
          weekly: "Weekly re-audit with alerts",
        }),
      },
      example: {
        eyebrow: "In practice",
        title: (
          <>
            The same issue, <em>with and without a plan</em>.
          </>
        ),
        lead: <>On Free, you know what&apos;s wrong and what to do. With a paid plan, you get text ready to paste into your editor or your AI, in 4 versions.</>,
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
        locked:
          "The ready-made fix for this issue, with the code to paste and the AI prompts, is included in the paid plans, starting with Starter.",
        paidTag: "Starter, Pro, and Agency",
        paidNote: <>A prompt generated by Hedoseo, with the site swapped for an example. Yours includes your own site&apos;s URL, code, and pages.</>,
      },
      faqTitle: "Frequently asked questions",
      faq: [
        {
          q: "Is Free really free?",
          a: `Yes, no card: ${audits("free")} audits a month on 1 site, up to ${free.limits.maxPagesPerAudit} pages each. You see the score and every issue, with the affected pages and what to do. The ready-made fix comes with one minor improvement, as a sample.`,
        },
        {
          q: "What's the difference between Starter and Pro?",
          a: `Starter runs unlimited audits (fair use) on 1 site, up to ${n.format(starter.limits.maxPagesPerAudit)} pages each. Pro runs ${n.format(pro.limits.auditsPerMonth)} audits a month shared across up to ${pro.limits.maxSitesPerMonth} sites, up to ${n.format(pro.limits.maxPagesPerAudit)} pages each, with a deeper crawl. If you run a single site with up to ${n.format(starter.limits.maxPagesPerAudit)} pages, Starter is enough.`,
        },
        {
          q: "What currency am I charged in?",
          a: usdBilling
            ? "US dollars (USD), by card through Stripe's secure checkout. If your card is in another currency, your bank converts the charge and may add a fee."
            : "Brazilian reais (BRL), through Kiwify's checkout. Dollar prices on this page are approximate; your card's bank converts the charge and may add a fee.",
        },
        {
          q: "Can I cancel and get a refund?",
          a: "Yes. You can withdraw from your first purchase within 7 days and get your money back: just ask by email. After that, cancel whenever you like; your plan stays active until the end of the paid period, then goes back to Free.",
        },
        {
          q: "Do I need an account before paying?",
          a: "No, but use the same email for the purchase and for your account: that's how the plan is unlocked. No account yet? Sign up with the purchase email and the plan shows up on your first login.",
        },
        {
          q: "Does Hedoseo fix my site for me?",
          a: "No. It gives you the right code to paste on each affected page and ready-made prompts for your AI or your developer. You, your AI, or your developer apply it.",
        },
        {
          q: "Does the audit show how much I'm losing?",
          a: "Only with your own numbers. Each issue shows its impact on traffic (high, medium, or low). If you enter visits, conversion, and average order value in the report, it estimates the money; the math runs in your browser. We don't use market averages. This works on every plan.",
        },
      ],
      end: {
        title: (
          <>
            First, see what&apos;s <em>wrong</em> with your site.
          </>
        ),
        text: <>The free audit shows your score and the issues, with no sign-up. Then you decide whether a paid plan is worth it.</>,
        cta: "Analyze my site for free",
      },
      sticky: { label: (price: string) => `Starter · ${price}/mo`, cta: "Subscribe" },
      checkout: {
        title: (plan: string) => `Subscribe to ${plan}`,
        text: usdBilling ? "Which email will you use for the purchase? We'll take it to Stripe's secure checkout." : "Which email will you use for the purchase? We'll take it to Kiwify's checkout.",
        warn: (
          <>
            Use the <strong>same email</strong> for the purchase and for your Hedoseo account. That&apos;s how the plan is unlocked.
          </>
        ),
        label: "Your email",
        submit: "Go to payment",
        cancel: "Cancel",
        invalid: "Enter a valid email, for example: you@email.com",
        loginHint: "Already have an account?",
        login: "Log in first",
      },
      currency: {
        title: "Currency",
        text: usdBilling
          ? "Prices are in US dollars (USD), charged by card through Stripe. If your card is in another currency, your bank converts it and may charge a fee."
          : "Prices in dollars are approximate. You're billed in Brazilian reais (BRL) through Kiwify, and your card's bank converts it and may charge a fee.",
      },
    };
  }
}

/** Título do valor em reais ao passar o mouse. */
export const BILLED_TITLE = "The amount Kiwify charges. Your bank converts it to your currency.";
