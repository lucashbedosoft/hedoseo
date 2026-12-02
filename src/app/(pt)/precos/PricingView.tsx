import Link from "next/link";
import { Fragment } from "react";
import { annualDiscount, PLANS, type BillingCycle, type PlanId } from "@/lib/billing/plans";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { Reveal } from "@/components/hedo/client";
import { Arrow, Check, Constellation, Dash, JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { CheckoutButtons } from "./CheckoutButtons";
import { CycleProvider, CycleToggle, PlanPrice } from "./Cycle";
import { PRICING_COPY, type Cell, type PayCard, type PlanItem } from "./copy";
import { PromptTabs } from "./PromptTabs";

const ORDER: PlanId[] = ["free", "pro", "agency"];
const { pro, agency } = PLANS;

function CellView({ v, included, notIncluded }: { v: Cell; included: string; notIncluded: string }) {
  if (v === true)
    return (
      <>
        <Check />
        <span className="sr-only">{included}</span>
      </>
    );
  if (v === false) return <span aria-label={notIncluded}>—</span>;
  return <>{v}</>;
}

function Items({ items }: { items: PlanItem[] }) {
  return (
    <ul>
      {items.map((it, i) => (
        <li key={i} className={it.cls}>
          {it.icon === "check" ? <Check /> : <Dash />}
          {it.body}
        </li>
      ))}
    </ul>
  );
}

function PayIcon({ icon }: { icon: PayCard["icon"] }) {
  if (icon === "card")
    return (
      <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" /><path d="M3 10h18M7 15h4" /></svg>
    );
  if (icon === "pix")
    return (
      <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 9-9 9-9-9z" /><path d="m8 12 4-4 4 4-4 4z" /></svg>
    );
  if (icon === "currency")
    return (
      <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>
    );
  return (
    <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>
  );
}

/**
 * Corpo da página de planos, usado por /precos e /en/pricing. Os textos ficam em copy.tsx.
 * Os preços são sempre em reais: a cobrança é em BRL pelo Mercado Pago nos dois idiomas.
 */
export function PricingView({ lang, loggedIn, cycle }: { lang: Lang; loggedIn: boolean; cycle: BillingCycle }) {
  const t = PRICING_COPY[lang];
  const pricingUrl = `${SITE_URL}${href(lang, "pricing")}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: pricingUrl,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    ...(lang === "en" && { inLanguage: "en" }),
    description: t.jsonLd.description,
    offers: ORDER.map((id) => ({
      "@type": "Offer",
      name: t.jsonLd.offer(t.planName[id]),
      price: PLANS[id].priceBRL.toFixed(2),
      priceCurrency: "BRL",
      url: pricingUrl,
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
        <SiteTop active="planos" loggedIn={loggedIn} lang={lang} altHref={href(lang === "en" ? "pt" : "en", "pricing")} />

        <section className="wrap hero-in" aria-labelledby="precos-title">
          <div>
            <p className="eyebrow" data-fx>
              {t.hero.eyebrow}
            </p>
            <h1 id="precos-title" data-fx style={{ ["--d" as string]: 100 }}>
              {t.hero.title}
            </h1>
            <p className="sub" data-fx style={{ ["--d" as string]: 250 }}>
              {t.hero.sub}
            </p>
            <div className="ctas" data-fx style={{ ["--d" as string]: 350 }}>
              <a className="btn btn-solid cut" href={`#${t.ids.plans}`}>
                {`${t.hero.seePlans} `}
                <Arrow />
              </a>
              <a className="btn btn-line" href={`#${t.ids.compare}`}>
                <span>{t.hero.compareAll}</span>
              </a>
            </div>
          </div>

          <div className="ticket-wrap" data-fx style={{ ["--d" as string]: 300 }} aria-hidden="true">
            <span className="float f1">
              <small>{t.hero.floatSmall}</small>
              <i>{t.hero.floatText}</i>
            </span>
            <div className="ticket">
              <p className="vlabel">{t.hero.vlabel}</p>
              <div className="t-head">
                <b>{t.hero.issue}</b>
                <span>{t.hero.severity}</span>
              </div>
              <div className="t-meta">
                <p>
                  <small>{t.hero.pagesAffected}</small>
                  <b>3</b>
                </p>
                <p>
                  <small>{t.hero.estLoss}</small>
                  <b>
                    {t.hero.lossValue}
                    <i>{t.hero.lossPer}</i>
                  </b>
                </p>
              </div>
              <div className="t-grid">
                <span />
                <span className="t-col">{t.planName.free}</span>
                <span className="t-col pro">{t.planName.pro}</span>
                {t.ticket.map(([label, inFree]) => (
                  <Fragment key={label}>
                    <span className="t-label">{label}</span>
                    <span className={inFree ? "t-yes" : "t-no"}>{inFree ? <Check /> : <Dash />}</span>
                    <span className="t-yes pro">
                      <Check />
                    </span>
                  </Fragment>
                ))}
              </div>
              <p className="t-note">{t.hero.note}</p>
            </div>
          </div>
        </section>
      </div>

      <main id="conteudo">
        <section className="plans" id={t.ids.plans} aria-label={t.plansLabel}>
          <CycleProvider initial={cycle}>
            <div className="wrap cycle-wrap">
              <CycleToggle discountPct={Math.round(annualDiscount(pro) * 100)} lang={lang} />
            </div>
            <div className="wrap plan-grid">
              <article className="plan" data-fx aria-labelledby="p-free">
                <h2 id="p-free">{t.planName.free}</h2>
                <p className="price">
                  <b>{t.freePrice}</b>
                  <small>{t.perMonth}</small>
                </p>
                <p className="for">{t.free.for}</p>
                <Items items={t.free.items} />
                <div className="actions">
                  <Link className="btn btn-ghost" href={href(lang, loggedIn ? "audit" : "login")}>
                    {t.free.cta(loggedIn)}
                  </Link>
                </div>
              </article>

              <article className="plan best" data-fx style={{ ["--d" as string]: 150 }} aria-labelledby="p-pro">
                <span className="badge">{t.pro.badge}</span>
                <h2 id="p-pro">{t.planName.pro}</h2>
                <PlanPrice monthly={pro.priceBRL} annual={pro.annualPriceBRL} lang={lang} />
                <p className="for">{t.pro.for}</p>
                <Items items={t.pro.items} />
                <CheckoutButtons plan="pro" planName={t.planName.pro} loggedIn={loggedIn} primary lang={lang} />
              </article>

              <article className="plan" data-fx style={{ ["--d" as string]: 300 }} aria-labelledby="p-agency">
                <h2 id="p-agency">{t.planName.agency}</h2>
                <PlanPrice monthly={agency.priceBRL} annual={agency.annualPriceBRL} lang={lang} />
                <p className="for">{t.agency.for}</p>
                <Items items={t.agency.items} />
                <CheckoutButtons plan="agency" planName={t.planName.agency} loggedIn={loggedIn} primary={false} lang={lang} />
              </article>
            </div>
          </CycleProvider>
        </section>

        <section className="section" aria-labelledby="pro-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  {t.proSection.eyebrow}
                </p>
                <h2 id="pro-title" data-fx style={{ ["--d" as string]: 100 }}>
                  {t.proSection.title}
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                {t.proSection.lead}
              </p>
            </div>
            <ol className="gains">
              {t.gains.map((g, i) => (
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
                  {t.example.eyebrow}
                </p>
                <h2 id="exemplo-title" data-fx style={{ ["--d" as string]: 100 }}>
                  {t.example.title}
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                {t.example.lead}
              </p>
            </div>

            <div className="unlock" data-fx>
              <div className="unlock-head">
                <p className="vlabel">{t.example.vlabel}</p>
                <h3>
                  {`${t.example.issue} `}
                  <span>{t.example.where}</span>
                </h3>
              </div>
              <div className="unlock-grid">
                <div className="side free">
                  <p className="side-tag">{t.planName.free}</p>
                  <p className="side-txt">
                    {t.example.freeText} <q>{t.example.freeQuote}</q>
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
                      {t.example.locked}
                    </p>
                  </div>
                  <p className="side-note">{t.example.freeNote}</p>
                </div>
                <div className="side pro">
                  <p className="side-tag">{t.planName.pro}</p>
                  <PromptTabs lang={lang} />
                  <p className="side-note">{t.example.proNote}</p>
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
                  {t.fitSection.eyebrow}
                </p>
                <h2 id="fit-title" data-fx style={{ ["--d" as string]: 100 }}>
                  {t.fitSection.title}
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                {t.fitSection.lead}
              </p>
            </div>
            <div className="fit">
              {t.fit.map((f, i) => (
                <div key={f.plan} className={`fit-col${f.plan === "pro" ? " pro" : ""}`} data-fx style={{ ["--d" as string]: i * 120 }}>
                  <p className="side-tag">{t.planName[f.plan]}</p>
                  <h3>{f.title}</h3>
                  <ul>
                    {f.items.map((s) => (
                      <li key={s}>
                        <Check />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id={t.ids.compare} aria-labelledby="inclui-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  {t.compare.eyebrow}
                </p>
                <h2 id="inclui-title" data-fx style={{ ["--d" as string]: 100 }}>
                  {t.compare.title}
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                {t.compare.lead}
              </p>
            </div>

            <div className="cmp" role="table" aria-label={t.compare.tableLabel} data-fx>
              <div className="cmp-row head" role="row">
                <span className="blank" role="columnheader">
                  <span className="sr-only">{t.compare.feature}</span>
                </span>
                {ORDER.map((id) => (
                  <span key={id} role="columnheader" className={id === "pro" ? "pro" : undefined}>
                    {t.planName[id]}
                  </span>
                ))}
              </div>
              {t.groups.map((g) => (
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
                          <CellView v={v} included={t.included} notIncluded={t.notIncluded} />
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
                  {t.pay.eyebrow}
                </p>
                <h2 id="pagar-title" data-fx style={{ ["--d" as string]: 100 }}>
                  {t.pay.title}
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                {t.pay.lead}
              </p>
            </div>
            <div className="pay">
              {t.pay.cards.map((c, i) => (
                <div key={c.title} className="pay-card" data-fx style={i ? { ["--d" as string]: i * 120 } : undefined}>
                  <PayIcon icon={c.icon} />
                  <h3>{c.title}</h3>
                  <p>{c.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="end" aria-labelledby="fim-title">
          <div className="wrap">
            <h2 id="fim-title" data-fx>
              {t.end.title}
            </h2>
            <p data-fx style={{ ["--d" as string]: 120 }}>
              {t.end.text}
            </p>
            <div data-fx style={{ ["--d" as string]: 220 }}>
              <Link className="btn btn-solid" href={href(lang, "audit")}>
                {`${t.end.cta} `}
                <Arrow />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFoot lang={lang} altHref={href(lang === "en" ? "pt" : "en", "pricing")} />
    </Reveal>
  );
}
