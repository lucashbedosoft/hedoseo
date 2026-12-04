import Link from "next/link";
import { displayPrices } from "@/lib/billing/display-prices";
import { PLANS, type PaidPlanId, type PlanId } from "@/lib/billing/plans";
import { annualSavingUsd } from "@/lib/billing/prices-usd";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { Arrow, Check, Dash, JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { CheckoutButton, CycleToggle, PlanPrice, PricingProvider, StickyBar, type PriceText } from "./CheckoutButtons";
import { PromptTabs } from "./PromptTabs";
import { BILLED_TITLE, formatters, getCopy, type Cell } from "./copy";

const ORDER: PlanId[] = ["free", "starter", "pro", "agency"];
const PAID: PaidPlanId[] = ["starter", "pro", "agency"];
/** Plano em destaque nos cartões e na tabela: a entrada paga. */
const FEATURED: PlanId = "starter";

type Copy = ReturnType<typeof getCopy>;

function CellView({ v, t }: { v: Cell; t: Copy }) {
  if (v === true)
    return (
      <>
        <Check />
        <span className="sr-only">{t.included}</span>
      </>
    );
  if (v === false)
    return (
      <>
        <span aria-hidden="true">—</span>
        <span className="sr-only">{t.notIncluded}</span>
      </>
    );
  return <>{v}</>;
}

/** Textos de preço de um plano pago nos dois ciclos, montados no servidor (de PLANS, nunca inventados). */
function prices(id: PaidPlanId, lang: Lang, t: Copy): { month: PriceText; year: PriceText | null } {
  const { money } = formatters(lang);
  const { month: priceMonth, year: priceYear } = displayPrices(id, lang);
  const { priceBRL, annualPriceBRL } = PLANS[id];
  const billedNote = t.price.billedNote;
  const month: PriceText = {
    amount: money(priceMonth),
    unit: t.perMonth,
    note: [billedNote?.(priceBRL, false), t.price.monthly(priceYear)].filter(Boolean).join(" "),
  };
  if (!priceYear) return { month, year: null };
  const perMonth = Math.round((priceYear / 12) * 100) / 100;
  // o arredondamento pode empatar os dois números: aí não há o que riscar
  const was = money(priceMonth) !== money(perMonth) ? money(priceMonth) : undefined;
  const pct = lang === "en" ? annualSavingUsd(id) : Math.floor(((priceMonth * 12 - priceYear) / (priceMonth * 12)) * 100);
  const saving = pct > 0 ? (lang === "en" ? ` ${pct}% less than monthly.` : ` ${pct}% a menos que o mensal.`) : "";
  return {
    month,
    year: { amount: money(perMonth), unit: t.perMonth, was, wasLabel: t.price.was, note: `${t.price.yearly(priceYear, annualPriceBRL ?? 0)}${saving}` },
  };
}

/**
 * Página de planos nos dois idiomas: /precos e /en/pricing. Estática: login, e-mail do checkout e
 * o ciclo Mensal | Anual são resolvidos no navegador (CheckoutButtons.tsx).
 * Topo noite compacto, corpo papel: planos, tabela só com o que muda, exemplo, perguntas e CTA final.
 */
export function PricingView({ lang }: { lang: Lang }) {
  const en = lang === "en";
  // Em inglês, com o Stripe configurado, a cobrança é em dólar; sem ele, a Kiwify (reais) segue valendo.
  const usdBilling = en && isStripeConfigured();
  const t = getCopy(lang, usdBilling);
  const { money } = formatters(lang);
  const name = t.planName;
  const pricing = href(lang, "pricing");
  const altHref = href(en ? "pt" : "en", "pricing");
  const pv = Object.fromEntries(PAID.map((id) => [id, prices(id, lang, t)])) as Record<PaidPlanId, ReturnType<typeof prices>>;
  /** Maior economia do anual entre os planos pagos: a mesma que a home mostra ("até 44%"). */
  const saving = (id: PaidPlanId) => {
    const { month, year } = displayPrices(id, lang);
    return year ? (en ? annualSavingUsd(id) : Math.floor(((month * 12 - year) / (month * 12)) * 100)) : 0;
  };
  const minSaving = Math.max(...PAID.map(saving));
  const label = (id: PaidPlanId) => ({ month: t.ctaPaid(name[id], false), year: t.ctaPaid(name[id], true) });
  const loginHref = `${href(lang, "login")}?next=${encodeURIComponent(pricing)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: `${SITE_URL}${pricing}`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: t.jsonLd.description,
    offers: ORDER.flatMap((id) => {
      const { priceBRL, annualPriceBRL } = id === "free" ? PLANS.free : { priceBRL: displayPrices(id, lang).month, annualPriceBRL: displayPrices(id, lang).year };
      const offer = (label: string, price: number, unit: "MONTH" | "ANN") => ({
        "@type": "Offer",
        name: label,
        price: price.toFixed(2),
        priceCurrency: en ? "USD" : "BRL",
        url: `${SITE_URL}${pricing}`,
        ...(price > 0 && {
          priceSpecification: { "@type": "UnitPriceSpecification", price: price.toFixed(2), priceCurrency: en ? "USD" : "BRL", unitText: unit },
        }),
      });
      return [
        offer(t.jsonLd.offer(name[id]), priceBRL, "MONTH"),
        ...(annualPriceBRL ? [offer(t.jsonLd.offerAnnual(name[id]), annualPriceBRL, "ANN")] : []),
      ];
    }),
  };

  const card = (id: PaidPlanId, items: React.ReactNode[], extra?: React.ReactNode) => (
    <article className={`plan${id === FEATURED ? " best" : ""}`} aria-labelledby={`p-${id}`}>
      {id === FEATURED && <span className="badge">{t.cards.starter.badge}</span>}
      <h3 id={`p-${id}`}>{name[id]}</h3>
      <PlanPrice month={pv[id].month} year={pv[id].year} />
      <p className="for">{t.cards[id].for}</p>
      <ul>
        {items.map((item, i) => (
          <li key={i}>
            <Check />
            {item}
          </li>
        ))}
      </ul>
      {extra}
      <CheckoutButton plan={id} label={label(id)} primary={id === FEATURED} note={t.guarantee} annual={!!PLANS[id].annualPriceBRL} />
    </article>
  );

  return (
    <div className="hp pricing">
      <JsonLd data={jsonLd} />
      <PricingProvider
        stripe={usdBilling}
        text={{
          ...t.checkout,
          title: { starter: t.checkout.title(name.starter), pro: t.checkout.title(name.pro), agency: t.checkout.title(name.agency) },
          loginHref,
        }}
      >
        <div className="hero p-hero">
          <SiteTop active="planos" lang={lang} altHref={altHref} />
          <section className="wrap p-hero-in" aria-labelledby="precos-title">
            <p className="eyebrow">{t.hero.eyebrow}</p>
            <h1 id="precos-title">{t.hero.title}</h1>
            <p className="sub">{t.hero.sub}</p>
          </section>
        </div>

        <main id="conteudo" tabIndex={-1} className="paper p-main">
          <section className="p-plans" id={t.anchors.plans} aria-labelledby="planos-h">
            <h2 id="planos-h" className="sr-only">
              {t.plansLabel}
            </h2>
            <div className="wrap">
              <div className="p-bar">
                <CycleToggle label={t.cycle.label} monthly={t.cycle.monthly} annual={t.cycle.annual(minSaving)} />
                <div className="includes">
                  <p className="vlabel">{t.includesTitle}</p>
                  <ul>
                    {t.includes.map((x) => (
                      <li key={x}>
                        <Check />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="plan-grid four" id="plan-grid">
                <article className="plan" aria-labelledby="p-free">
                  <h3 id="p-free">{name.free}</h3>
                  <div className="price-box">
                    <p className="price">
                      <b>{money(0)}</b>
                      <small>{t.perMonth}</small>
                    </p>
                    <p className="price-note">{t.price.freeNote}</p>
                  </div>
                  <p className="for">{t.cards.free.for}</p>
                  <ul>
                    {t.cards.free.items.map((item, i) => (
                      <li key={i}>
                        <Check />
                        {item}
                      </li>
                    ))}
                    {t.cards.free.no.map((item) => (
                      <li key={item} className="no">
                        <Dash />
                        <span>
                          <span className="sr-only">{t.notIncluded}: </span>
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="actions">
                    <Link className="btn btn-plan btn-ghost" href={href(lang, "audit")}>
                      {t.cards.free.cta}
                    </Link>
                  </div>
                </article>
                {card("starter", t.cards.starter.items)}
                {card("pro", t.cards.pro.items)}
                {card("agency", t.cards.agency.items, <p className="plan-note">{t.cards.agency.note}</p>)}
              </div>
              {en && t.currency && (
                <p className="p-currency" title={BILLED_TITLE}>
                  <strong>{t.currency.title}:</strong> {t.currency.text}
                </p>
              )}
            </div>
          </section>

          <section className="p-section" id={t.anchors.compare} aria-labelledby="comparar-title">
            <div className="wrap">
              <div className="p-head">
                <p className="eyebrow">{t.compare.eyebrow}</p>
                <h2 id="comparar-title">{t.compare.title}</h2>
                <p className="lead">{t.compare.lead}</p>
              </div>
              <div className="cmp four" role="table" aria-label={t.compare.tableLabel}>
                <div className="cmp-row head" role="row">
                  <span className="blank" role="columnheader">
                    <span className="sr-only">{t.compare.feature}</span>
                  </span>
                  {ORDER.map((id) => (
                    <span key={id} role="columnheader" className={id === FEATURED ? "pro" : undefined}>
                      {name[id]}
                    </span>
                  ))}
                </div>
                {t.compare.rows.map((r) => (
                  <div className="cmp-row" role="row" key={r.label}>
                    <div className="cmp-label" role="rowheader">
                      <b>{r.label}</b>
                    </div>
                    {r.values.map((v, i) => (
                      <div key={ORDER[i]} role="cell" className={`cmp-val${ORDER[i] === FEATURED ? " pro" : ""}${v === false ? " dim" : ""}`}>
                        <CellView v={v} t={t} />
                      </div>
                    ))}
                  </div>
                ))}
                <div className="cmp-row cmp-buy" role="row">
                  <div className="cmp-label" role="rowheader">
                    <b>{t.compare.price}</b>
                  </div>
                  <div role="cell" className="cmp-val">
                    <div className="price-c">
                      <p className="price">
                        <b>{money(0)}</b>
                        <small>{t.perMonth}</small>
                      </p>
                    </div>
                    <Link className="btn btn-plan btn-ghost" href={href(lang, "audit")}>
                      {t.cards.free.cta}
                    </Link>
                  </div>
                  {PAID.map((id) => (
                    <div key={id} role="cell" className={`cmp-val${id === FEATURED ? " pro" : ""}`}>
                      <PlanPrice month={pv[id].month} year={pv[id].year} compact />
                      <CheckoutButton plan={id} label={{ month: name[id], year: name[id] }} primary={id === FEATURED} annual={!!PLANS[id].annualPriceBRL} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="p-section" aria-labelledby="exemplo-title">
            <div className="wrap">
              <div className="p-head">
                <p className="eyebrow">{t.example.eyebrow}</p>
                <h2 id="exemplo-title">{t.example.title}</h2>
                <p className="lead">{t.example.lead}</p>
              </div>
              <div className="unlock">
                <div className="unlock-head">
                  <p className="vlabel">{t.example.vlabel}</p>
                  <h3>{t.example.issue}</h3>
                </div>
                <div className="unlock-grid">
                  <div className="side free">
                    <p className="side-tag">{t.example.freeTag}</p>
                    <p className="side-txt">{t.example.freeText}</p>
                    <div className="locked">
                      <p>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <rect x="5" y="11" width="14" height="10" />
                          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                        </svg>
                        {t.example.locked}
                      </p>
                    </div>
                  </div>
                  <div className="side pro">
                    <p className="side-tag">{t.example.paidTag}</p>
                    <PromptTabs lang={lang} />
                    <p className="side-note">{t.example.paidNote}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="p-section p-faq" id={t.anchors.faq} aria-labelledby="faq-title">
            <div className="wrap">
              <h2 id="faq-title">{t.faqTitle}</h2>
              <div className="faq-list">
                {t.faq.map((f) => (
                  <details key={f.q}>
                    <summary>{f.q}</summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        </main>

        <section className="end p-end" aria-labelledby="fim-title">
          <div className="wrap">
            <h2 id="fim-title">{t.end.title}</h2>
            <p>{t.end.text}</p>
            <div>
              <Link className="btn btn-solid" href={href(lang, "audit")}>
                {`${t.end.cta} `}
                <Arrow />
              </Link>
            </div>
          </div>
        </section>

        <SiteFoot lang={lang} altHref={altHref} />
        <StickyBar
          watch="plan-grid"
          month={t.sticky.label(pv.starter.month.amount)}
          year={t.sticky.label(pv.starter.year?.amount ?? pv.starter.month.amount)}
          cta={t.sticky.cta}
        />
      </PricingProvider>
    </div>
  );
}

