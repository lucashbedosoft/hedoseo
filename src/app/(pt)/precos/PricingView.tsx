import Link from "next/link";
import { Fragment } from "react";
import { annualSaving, PIX_PERIOD_DAYS, PIX_YEAR_DAYS, PLANS, type BillingInterval, type PaidPlanId, type PlanId } from "@/lib/billing/plans";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { Reveal } from "@/components/hedo/client";
import { Arrow, Check, Constellation, Dash, JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { CheckoutButtons } from "./CheckoutButtons";
import { PromptTabs } from "./PromptTabs";
import { BILLED_TITLE, CURRENCY_NOTE_EN, formatters, getCopy, type Cell } from "./copy";

const ORDER: PlanId[] = ["free", "starter", "pro", "agency"];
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
  if (v === false) return <span aria-label={t.notIncluded}>—</span>;
  return <>{v}</>;
}

/** Preço de um plano pago no ciclo escolhido. Plano sem ciclo anual continua mensal. */
function priceView(id: PaidPlanId, wanted: BillingInterval, t: Copy) {
  const plan = PLANS[id];
  const saving = annualSaving(id);
  if (wanted === "year" && plan.annualPriceBRL && saving) {
    return {
      interval: "year" as const,
      amount: plan.annualPriceBRL,
      unit: t.unit.year,
      note: t.priceNote.year(Math.round((plan.annualPriceBRL / 12) * 100) / 100, saving),
    };
  }
  return {
    interval: "month" as const,
    amount: plan.priceBRL,
    unit: t.unit.month,
    note: plan.annualPriceBRL
      ? t.priceNote.orAnnual(plan.annualPriceBRL, saving!.percent)
      : wanted === "year"
        ? t.priceNote.monthlyOnly
        : t.priceNote.monthly,
  };
}

function Price({ v, lang }: { v: ReturnType<typeof priceView>; lang: Lang }) {
  const { money, billed } = formatters(lang);
  return (
    <>
      <p className="price">
        <b>{money(v.amount)}</b>
        <small>{v.unit}</small>
      </p>
      {lang === "en" ? (
        <p className="price-note">
          <span title={BILLED_TITLE}>
            Billed as {billed(v.amount)}
            {v.unit}.
          </span>{" "}
          {v.note}
        </p>
      ) : (
        <p className="price-note">{v.note}</p>
      )}
    </>
  );
}

/**
 * Corpo da página de planos, nos dois idiomas: /precos (português, igual ao de main) e /en/pricing.
 * No inglês os preços aparecem em dólar (convertidos de reais, só exibição), com o valor cobrado em reais
 * ao lado, e não há Pix.
 */
export function PricingView({ lang, loggedIn, cycle, pix = true }: { lang: Lang; loggedIn: boolean; cycle: BillingInterval; pix?: boolean }) {
  const en = lang === "en";
  /** Pix só em português e só quando ligado (PIX_ENABLED). */
  const showPix = !en && pix;
  const t = getCopy(lang);
  const { money } = formatters(lang);
  const name = t.planName;
  const pricing = href(lang, "pricing");
  const pv = { starter: priceView("starter", cycle, t), pro: priceView("pro", cycle, t), agency: priceView("agency", cycle, t) };
  /** Menor desconto anual entre os planos, para o seletor não prometer mais do que entrega. */
  const minSaving = Math.min(...(["starter", "pro"] as const).map((id) => annualSaving(id)!.percent));
  const annualHref = en ? `${pricing}?cycle=annual` : `${pricing}?ciclo=anual`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: `${SITE_URL}${pricing}`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: t.jsonLd.description,
    offers: ORDER.flatMap((id) => {
      const { priceBRL, annualPriceBRL } = PLANS[id];
      const offer = (label: string, price: number, unit: "MONTH" | "ANN") => ({
        "@type": "Offer",
        name: label,
        price: price.toFixed(2),
        priceCurrency: "BRL",
        url: `${SITE_URL}${pricing}`,
        ...(price > 0 && {
          priceSpecification: { "@type": "UnitPriceSpecification", price: price.toFixed(2), priceCurrency: "BRL", unitText: unit },
        }),
      });
      return [
        offer(t.jsonLd.offer(name[id]), priceBRL, "MONTH"),
        ...(annualPriceBRL ? [offer(t.jsonLd.offerAnnual(name[id]), annualPriceBRL, "ANN")] : []),
      ];
    }),
  };

  const altHref = href(en ? "pt" : "en", "pricing");

  return (
    <Reveal>
      <JsonLd data={jsonLd} />
      <div className="hero">
        <Constellation />
        <SiteTop active="planos" loggedIn={loggedIn} lang={lang} altHref={altHref} />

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
              <a className="btn btn-solid cut" href={`#${t.anchors.plans}`}>
                {`${t.hero.seePlans} `}<Arrow />
              </a>
              <a className="btn btn-line" href={`#${t.anchors.compare}`}>
                <span>{t.hero.compareAll}</span>
              </a>
            </div>
          </div>

          <div className="ticket-wrap" data-fx style={{ ["--d" as string]: 300 }} aria-hidden="true">
            <span className="float f1">
              <small>{t.hero.floatFrom}</small>
              <i>{t.hero.floatWhat}</i>
            </span>
            <div className="ticket">
              <p className="vlabel">{t.hero.vlabel}</p>
              <div className="t-head">
                <b>{t.hero.issue}</b>
                <span>{t.hero.severity}</span>
              </div>
              <div className="t-meta">
                <p>
                  <small>{t.hero.affected}</small>
                  <b>3</b>
                </p>
                <p>
                  <small>{t.hero.loss}</small>
                  <b>{t.hero.lossValue}</b>
                </p>
              </div>
              <div className="t-grid">
                <span />
                <span className="t-col">{t.hero.colFree}</span>
                <span className="t-col pro">{t.hero.colPaid}</span>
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
        <section className="plans" id={t.anchors.plans} aria-label={t.plansLabel}>
          <div className="wrap">
            <nav className="cycle" aria-label={t.cycle.label} data-fx>
              <Link href={`${pricing}#${t.anchors.plans}`} scroll={false} aria-current={cycle === "month" ? "true" : undefined}>
                {t.cycle.monthly}
              </Link>
              <Link href={`${annualHref}#${t.anchors.plans}`} scroll={false} aria-current={cycle === "year" ? "true" : undefined}>
                {t.cycle.annual(minSaving)}
              </Link>
            </nav>
          </div>
          <div className="wrap plan-grid four">
            <article className="plan" data-fx aria-labelledby="p-free">
              <h2 id="p-free">{name.free}</h2>
              <p className="price">
                <b>{money(0)}</b>
                <small>{t.freeCard.unit}</small>
              </p>
              <p className="price-note">{t.freeCard.note}</p>
              <p className="for">{t.freeCard.for}</p>
              <ul>
                {t.freeCard.items.map((item, i) => (
                  <li key={i}>
                    <Check />
                    {item}
                  </li>
                ))}
                {t.freeCard.no.map((item) => (
                  <li key={item} className="no">
                    <Dash />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="actions">
                <Link className="btn btn-ghost" href={href(lang, loggedIn ? "audit" : "login")}>
                  {loggedIn ? t.freeCard.ctaUser : t.freeCard.ctaGuest}
                </Link>
              </div>
            </article>

            <article className="plan best" data-fx style={{ ["--d" as string]: 120 }} aria-labelledby="p-starter">
              <span className="badge">{t.starterCard.badge}</span>
              <h2 id="p-starter">{name.starter}</h2>
              <Price v={pv.starter} lang={lang} />
              <p className="for">{t.starterCard.for}</p>
              <ul>
                {t.starterCard.key.map((item, i) => (
                  <li key={`k${i}`} className="key">
                    <Check />
                    {item}
                  </li>
                ))}
                {t.starterCard.items.map((item, i) => (
                  <li key={i}>
                    <Check />
                    {item}
                  </li>
                ))}
              </ul>
              <CheckoutButtons pix={showPix}
                plan="starter"
                planName={name.starter}
                loggedIn={loggedIn}
                primary
                interval={pv.starter.interval}
                lang={lang}
              />
            </article>

            <article className="plan" data-fx style={{ ["--d" as string]: 240 }} aria-labelledby="p-pro">
              <h2 id="p-pro">{name.pro}</h2>
              <Price v={pv.pro} lang={lang} />
              <p className="for">{t.proCard.for}</p>
              <ul>
                {t.proCard.items.map((item, i) => (
                  <li key={i}>
                    <Check />
                    {item}
                  </li>
                ))}
              </ul>
              <CheckoutButtons pix={showPix} plan="pro" planName={name.pro} loggedIn={loggedIn} primary={false} interval={pv.pro.interval} lang={lang} />
            </article>

            <article className="plan" data-fx style={{ ["--d" as string]: 360 }} aria-labelledby="p-agency">
              <h2 id="p-agency">{name.agency}</h2>
              <Price v={pv.agency} lang={lang} />
              <p className="for">{t.agencyCard.for}</p>
              <ul>
                {t.agencyCard.items.map((item, i) => (
                  <li key={i}>
                    <Check />
                    {item}
                  </li>
                ))}
              </ul>
              <CheckoutButtons pix={showPix}
                plan="agency"
                planName={name.agency}
                loggedIn={loggedIn}
                primary={false}
                interval={pv.agency.interval}
                lang={lang}
              />
            </article>
          </div>
        </section>

        <section className="section" aria-labelledby="pro-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  {t.gainsHead.eyebrow}
                </p>
                <h2 id="pro-title" data-fx style={{ ["--d" as string]: 100 }}>
                  {t.gainsHead.title}
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                {t.gainsHead.lead}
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
                <h3>{t.example.issue}</h3>
              </div>
              <div className="unlock-grid">
                <div className="side free">
                  <p className="side-tag">{t.example.freeTag}</p>
                  <p className="side-txt">{t.example.freeText}</p>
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
                  <p className="side-tag">{t.example.paidTag}</p>
                  <PromptTabs lang={lang} />
                  <p className="side-note">{t.example.paidNote}</p>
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
                  {t.fitHead.eyebrow}
                </p>
                <h2 id="fit-title" data-fx style={{ ["--d" as string]: 100 }}>
                  {t.fitHead.title}
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                {t.fitHead.lead}
              </p>
            </div>
            <div className="fit four">
              {t.fit.map((f, i) => (
                <div key={f.plan} className={`fit-col${f.plan === FEATURED ? " pro" : ""}`} data-fx style={{ ["--d" as string]: i * 120 }}>
                  <p className="side-tag">{name[f.plan]}</p>
                  <h3>{f.title}</h3>
                  <ul>
                    {f.items.map((item) => (
                      <li key={item}>
                        <Check />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id={t.anchors.compare} aria-labelledby="inclui-title">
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

            <div className="cmp four" role="table" aria-label={t.compare.tableLabel} data-fx>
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
              {t.groups.map((g) => (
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
                          <CellView v={v} t={t} />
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
                  {en || showPix ? t.pay.title : <>Pagamento no <em>cartão</em>.</>}
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                {t.pay.lead}
              </p>
            </div>
            <div className="pay">
              <div className="pay-card" data-fx>
                <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" /><path d="M3 10h18M7 15h4" /></svg>
                <h3>{t.pay.card.title}</h3>
                <p>{t.pay.card.text}</p>
              </div>
              {en ? (
                <div className="pay-card" data-fx style={{ ["--d" as string]: 120 }}>
                  <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.1 0 2.9 6 1.4 6 4.2 0 1.2-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.1-1.6M12 6v2M12 16.5v1.5" /></svg>
                  <h3>{CURRENCY_NOTE_EN.title}</h3>
                  <p>{CURRENCY_NOTE_EN.text}</p>
                </div>
              ) : (
                <div className="pay-card" data-fx style={{ ["--d" as string]: 120 }}>
                  <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 9-9 9-9-9z" /><path d="m8 12 4-4 4 4-4 4z" /></svg>
                  <h3>Pix</h3>
                  {showPix ? (
                    <p>
                      Cada pagamento libera {PIX_PERIOD_DAYS} dias do plano, ou {PIX_YEAR_DAYS} dias no anual à vista. Não
                      renova sozinho: quando acabar, você paga de novo se quiser continuar.
                    </p>
                  ) : (
                    <p>Em breve. Por enquanto o pagamento é só no cartão de crédito, mensal ou anual à vista.</p>
                  )}
                </div>
              )}
              <div className="pay-card" data-fx style={{ ["--d" as string]: 240 }}>
                <svg className="pay-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>
                <h3>{t.pay.activation.title}</h3>
                <p>{t.pay.activation.text}</p>
              </div>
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
                {`${t.end.cta} `}<Arrow />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFoot lang={lang} altHref={altHref} />
    </Reveal>
  );
}
