"use client";

import { createContext, useContext, useState } from "react";
import type { BillingCycle } from "@/lib/billing/plans";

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

export function CycleToggle({ discountPct }: { discountPct: number }) {
  const { cycle, setCycle } = useCycle();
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

/** Preço do cartão do plano: no anual, o total à vista e quanto dá por mês. */
export function PlanPrice({ monthly, annual }: { monthly: number; annual: number }) {
  const { cycle } = useCycle();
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
