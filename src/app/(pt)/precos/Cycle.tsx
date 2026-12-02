"use client";

import { createContext, useContext, useState } from "react";
import type { BillingCycle } from "@/lib/billing/plans";
import type { Lang } from "@/lib/lang";

/**
 * Cotação usada só para a dica "≈ US$" da página em inglês. A cobrança é sempre em reais (BRL) pelo
 * Mercado Pago; este número não entra em nenhum cálculo de preço, é apenas uma referência aproximada.
 */
export const USD_PER_BRL = 0.18;

/** Ciclo escolhido na página de planos. Começa no anual: caixa à vista e o melhor preço. */
const CycleContext = createContext<{ cycle: BillingCycle; setCycle: (c: BillingCycle) => void }>({
  cycle: "annual",
  setCycle: () => {},
});

export const useCycle = () => useContext(CycleContext);

export function CycleProvider({ children, initial = "annual" }: { children: React.ReactNode; initial?: BillingCycle }) {
  const [cycle, setCycle] = useState<BillingCycle>(initial);
  return <CycleContext.Provider value={{ cycle, setCycle }}>{children}</CycleContext.Provider>;
}

export function CycleToggle({ discountPct, lang = "pt" }: { discountPct: number; lang?: Lang }) {
  const { cycle, setCycle } = useCycle();
  if (lang === "en") {
    return (
      <div className="cycle" role="radiogroup" aria-label="Billing cycle">
        <button type="button" role="radio" aria-checked={cycle === "annual"} onClick={() => setCycle("annual")}>
          Annual <span className="cycle-save">2 months free (−{discountPct}%)</span>
        </button>
        <button type="button" role="radio" aria-checked={cycle === "monthly"} onClick={() => setCycle("monthly")}>
          Monthly
        </button>
      </div>
    );
  }
  return (
    <div className="cycle" role="radiogroup" aria-label="Forma de cobrança">
      <button type="button" role="radio" aria-checked={cycle === "annual"} onClick={() => setCycle("annual")}>
        Anual <span className="cycle-save">2 meses grátis (−{discountPct}%)</span>
      </button>
      <button type="button" role="radio" aria-checked={cycle === "monthly"} onClick={() => setCycle("monthly")}>
        Mensal
      </button>
    </div>
  );
}

const brl = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

/** Reais no formato americano ("R$1,470", "R$122.50"): sem centavos quando o valor é inteiro, como no português. */
export const brlEn = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });

/** Dica aproximada em dólar ("≈ US$26"). Só exibição; ver USD_PER_BRL. */
export const usdHint = (brlValue: number) => `≈ US$${Math.round(brlValue * USD_PER_BRL).toLocaleString("en-US")}`;

const USD_TITLE = "Approximate, for reference only. You are charged in Brazilian reais (BRL).";

/** Preço do cartão do plano: no anual, o total à vista e quanto dá por mês. */
export function PlanPrice({ monthly, annual, lang = "pt" }: { monthly: number; annual: number; lang?: Lang }) {
  const { cycle } = useCycle();
  if (lang === "en") {
    if (cycle === "monthly") {
      return (
        <>
          <p className="price">
            <b>{brlEn(monthly)}</b>
            <small>/mo</small>
          </p>
          <p className="price-note">
            Billed every month. Cancel anytime. <span title={USD_TITLE}>{usdHint(monthly)}/mo</span>
          </p>
        </>
      );
    }
    return (
      <>
        <p className="price">
          <b>{brlEn(annual / 12)}</b>
          <small>/mo</small>
        </p>
        <p className="price-note">
          <strong>Billed {brlEn(annual)} upfront per year</strong> · <s>{brlEn(monthly * 12)}</s> ·{" "}
          <span title={USD_TITLE}>{usdHint(annual)}/yr</span>
        </p>
      </>
    );
  }
  if (cycle === "monthly") {
    return (
      <>
        <p className="price">
          <b>R$ {brl(monthly)}</b>
          <small>/mês</small>
        </p>
        <p className="price-note">Cobrado todo mês. Cancele quando quiser.</p>
      </>
    );
  }
  return (
    <>
      <p className="price">
        <b>R$ {brl(annual / 12)}</b>
        <small>/mês</small>
      </p>
      <p className="price-note">
        <strong>R$ {brl(annual)} à vista por ano</strong> · <s>R$ {brl(monthly * 12)}</s>
      </p>
    </>
  );
}
