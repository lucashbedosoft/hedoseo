"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { kiwifyCheckoutUrl, type BillingInterval, type PaidPlanId } from "@/lib/billing/plans";
import { trackClick } from "@/lib/track-client";

/*
 * Partes interativas da página de planos (/precos e /en/pricing). A página é estática; aqui, no
 * navegador, ficam: o seletor Mensal | Anual (sem ida ao servidor), o preço do ciclo escolhido, os
 * botões de assinar e o pedido de e-mail antes da Kiwify para quem não está logado.
 * Os textos chegam prontos por props: este arquivo não importa copy.tsx (que puxa o motor de checks).
 */

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/** Textos do pedido de e-mail (vêm de copy.tsx). */
export interface CheckoutText {
  title: Record<PaidPlanId, string>;
  text: string;
  warn: React.ReactNode;
  label: string;
  submit: string;
  cancel: string;
  invalid: string;
  loginHint: string;
  login: string;
  loginHref: string;
  /** só no Stripe (inglês): quando o checkout não abre */
  payError?: string;
}

interface Ctx {
  cycle: BillingInterval;
  setCycle: (c: BillingInterval) => void;
  checkout: (plan: PaidPlanId, interval: BillingInterval) => void;
  email: string | null;
  /** inglês: cobrança em dólar pelo Stripe, sem queda para a Kiwify (que cobra em reais) */
  stripe: boolean;
}

const PricingCtx = createContext<Ctx | null>(null);
const usePricing = () => {
  const ctx = useContext(PricingCtx);
  if (!ctx) throw new Error("usePricing fora do PricingProvider");
  return ctx;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=[^;]/;

/**
 * Estado da página: ciclo (mensal por padrão; ?ciclo=anual ou ?cycle=annual abre no anual) e o e-mail
 * de quem está logado (via /api/me, só quando há cookie de sessão). Sem e-mail, assinar abre o pedido
 * de e-mail: pagar com outro e-mail deixa o plano solto da conta.
 */
export function PricingProvider({ children, text, stripe = false }: { children: React.ReactNode; text: CheckoutText; stripe?: boolean }) {
  const [cycle, setCycle] = useState<BillingInterval>("month");
  const [email, setEmail] = useState<string | null>(null);
  const [pending, setPending] = useState<{ plan: PaidPlanId; interval: BillingInterval } | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState(false);
  const [payFailed, setPayFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("ciclo") === "anual" || q.get("cycle") === "annual") setCycle("year");
    if (!SESSION_COOKIE.test(document.cookie)) return;
    fetch("/api/me", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { email?: string | null } | null) => d?.email && setEmail(d.email))
      .catch(() => {});
  }, []);

  const goKiwify = (plan: PaidPlanId, interval: BillingInterval, mail: string) => {
    trackClick("checkout_click", { plan, interval, method: "kiwify" });
    window.location.assign(kiwifyCheckoutUrl(plan, interval, mail));
  };
  /** Inglês: checkout em dólar pelo Stripe. Se falhar, avisa e deixa tentar de novo (a Kiwify cobraria em reais). */
  const go = (plan: PaidPlanId, interval: BillingInterval, mail: string) => {
    if (!stripe) return goKiwify(plan, interval, mail);
    trackClick("checkout_click", { plan, interval, method: "stripe" });
    const fail = () => {
      setPending({ plan, interval });
      setPayFailed(true);
      dialog.current?.showModal();
    };
    fetch("/api/billing/stripe/checkout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan, interval, email: mail }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { url?: string } | null) => (d?.url ? window.location.assign(d.url) : fail()))
      .catch(fail);
  };

  const checkout = useCallback(
    (plan: PaidPlanId, interval: BillingInterval) => {
      if (email) return go(plan, interval, email);
      setPending({ plan, interval });
      setError(false);
      setPayFailed(false);
      dialog.current?.showModal();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [email, stripe],
  );

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const mail = typed.trim();
    if (!EMAIL_RE.test(mail) || !pending) {
      setError(true);
      return;
    }
    setPayFailed(false);
    dialog.current?.close();
    go(pending.plan, pending.interval, mail);
  }

  return (
    <PricingCtx.Provider value={{ cycle, setCycle, checkout, email, stripe }}>
      {children}
      <dialog ref={dialog} className="co-dialog paper" aria-labelledby="co-title" onClose={() => setPending(null)}>
        <form onSubmit={onSubmit} noValidate>
          <h2 id="co-title">{text.title[pending?.plan ?? "starter"]}</h2>
          <p>{text.text}</p>
          <p className="co-warn">{text.warn}</p>
          <label htmlFor="co-email" className="vlabel">
            {text.label}
          </label>
          <input
            id="co-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setError(false);
            }}
            aria-invalid={error}
            aria-describedby={error ? "co-err" : undefined}
          />
          {payFailed && text.payError && (
            <p className="co-err" role="alert">
              {text.payError}
            </p>
          )}
          {error && (
            <p id="co-err" className="co-err" role="alert">
              {text.invalid}
            </p>
          )}
          <div className="co-actions">
            <button type="submit" className="btn btn-solid">
              {text.submit} <Arrow />
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => dialog.current?.close()}>
              {text.cancel}
            </button>
          </div>
          <p className="co-login">
            {text.loginHint} <a href={text.loginHref}>{text.login}</a>
          </p>
        </form>
      </dialog>
    </PricingCtx.Provider>
  );
}

/** Seletor Mensal | Anual, feito no navegador. */
export function CycleToggle({ label, monthly, annual }: { label: string; monthly: string; annual: React.ReactNode }) {
  const { cycle, setCycle } = usePricing();
  return (
    <div className="cycle" role="group" aria-label={label}>
      <button type="button" aria-pressed={cycle === "month"} onClick={() => setCycle("month")}>
        {monthly}
      </button>
      <button type="button" aria-pressed={cycle === "year"} onClick={() => setCycle("year")}>
        {annual}
      </button>
    </div>
  );
}

export interface PriceText {
  amount: string;
  unit: string;
  /** preço do mensal, riscado (só no anual, e só quando é verdade) */
  was?: string;
  wasLabel?: string;
  note: string;
}

/** Preço do plano no ciclo escolhido. */
export function PlanPrice({ month, year, compact = false }: { month: PriceText; year: PriceText | null; compact?: boolean }) {
  const { cycle } = usePricing();
  const v = cycle === "year" && year ? year : month;
  return (
    <div className={compact ? "price-c" : "price-box"}>
      <p className="price">
        <b>{v.amount}</b>
        <small>{v.unit}</small>
        {v.was && (
          <s className="price-was">
            <span className="sr-only">{v.wasLabel} </span>
            {v.was}
          </s>
        )}
      </p>
      {!compact && <p className="price-note">{v.note}</p>}
    </div>
  );
}

/**
 * Botão de assinar: leva ao checkout no ciclo escolhido (Kiwify em reais; no inglês, Stripe em dólar). É um link de verdade (funciona sem JS);
 * com JS e sem e-mail conhecido, pede o e-mail antes.
 */
export function CheckoutButton({
  plan,
  label,
  primary,
  note,
  annual = true,
}: {
  plan: PaidPlanId;
  label: { month: string; year: string };
  primary: boolean;
  /** linha sob o botão ("7 dias para desistir · Pix ou cartão") */
  note?: string;
  /** o plano tem ciclo anual */
  annual?: boolean;
}) {
  const { cycle, checkout, email, stripe } = usePricing();
  const interval: BillingInterval = cycle === "year" && annual ? "year" : "month";
  return (
    <div className="actions">
      <a
        href={stripe ? `/en/pricing${interval === "year" ? "?cycle=annual" : ""}#plans` : kiwifyCheckoutUrl(plan, interval, email)}
        onClick={(e) => {
          e.preventDefault();
          checkout(plan, interval);
        }}
        className={`btn btn-plan ${primary ? "btn-solid" : "btn-ghost"}`}
      >
        {label[interval]}
        {primary && <Arrow />}
      </a>
      {note && <p className="guarantee">{note}</p>}
    </div>
  );
}

/** Barra fixa do celular com o plano recomendado; some enquanto os cartões estão na tela. */
export function StickyBar({ watch, month, year, cta }: { watch: string; month: string; year: string; cta: string }) {
  const { cycle, checkout } = usePricing();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(watch);
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);
  return (
    <div className={`sticky-buy${show ? " on" : ""}`} aria-hidden={!show} inert={!show}>
      <p className="num">{cycle === "year" ? year : month}</p>
      <button type="button" className="btn btn-solid" onClick={() => checkout("starter", cycle)}>
        {cta}
      </button>
    </div>
  );
}
