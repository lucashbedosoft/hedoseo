"use client";

import { useState } from "react";
import { LTV_CAC_TARGET, PAYBACK_MAX_MONTHS, unitEconomics, type UnitEconomicsInput } from "@/lib/metrics/compute";

const brl = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Field = keyof UnitEconomicsInput;
const FIELDS: { key: Field; label: string; unit: "brl" | "int" | "pct"; help: string }[] = [
  { key: "marketingSpend", label: "Gasto com marketing e vendas", unit: "brl", help: "no mês (custos do tipo Marketing)" },
  { key: "newCustomers", label: "Clientes novos", unit: "int", help: "assinaturas que começaram a pagar no mês" },
  { key: "arpa", label: "Receita média por conta (ARPA)", unit: "brl", help: "MRR ÷ contas pagantes" },
  { key: "grossMargin", label: "Margem bruta", unit: "pct", help: "1 − custos de API e infra ÷ receita" },
  { key: "monthlyChurn", label: "Churn mensal", unit: "pct", help: "contas perdidas no mês ÷ contas no início" },
];

export function UnitEconomicsCalculator({ initial, churnIsEstimate }: { initial: UnitEconomicsInput; churnIsEstimate: boolean }) {
  // o que a pessoa digita fica como texto; % aparecem de 0 a 100
  const toText = (k: Field, v: number) => (FIELDS.find((f) => f.key === k)!.unit === "pct" ? String(Math.round(v * 1000) / 10) : String(v));
  const [text, setText] = useState<Record<Field, string>>(
    () => Object.fromEntries(FIELDS.map((f) => [f.key, toText(f.key, initial[f.key])])) as Record<Field, string>,
  );
  const num = (k: Field) => {
    const n = Number(text[k].replace(",", "."));
    if (!Number.isFinite(n) || n < 0) return 0;
    return FIELDS.find((f) => f.key === k)!.unit === "pct" ? Math.min(n, 100) / 100 : n;
  };
  const input: UnitEconomicsInput = {
    marketingSpend: num("marketingSpend"),
    newCustomers: num("newCustomers"),
    arpa: num("arpa"),
    grossMargin: num("grossMargin"),
    monthlyChurn: num("monthlyChurn"),
  };
  const r = unitEconomics(input);
  const ratioBad = r.ltvToCac !== null && r.ltvToCac < LTV_CAC_TARGET;
  const paybackBad = r.paybackMonths !== null && r.paybackMonths > PAYBACK_MAX_MONTHS;

  return (
    <div className="adm-calc">
      <form className="adm-calc-in" onSubmit={(e) => e.preventDefault()}>
        {FIELDS.map((f) => (
          <label key={f.key}>
            <span>
              {f.label}
              {f.key === "monthlyChurn" && churnIsEstimate ? " (sem histórico: 5%)" : ""}
            </span>
            <span className="adm-in">
              {f.unit === "brl" && <i>R$</i>}
              <input
                inputMode="decimal"
                value={text[f.key]}
                onChange={(e) => setText((t) => ({ ...t, [f.key]: e.target.value }))}
                aria-describedby={`h-${f.key}`}
              />
              {f.unit === "pct" && <i>%</i>}
            </span>
            <small id={`h-${f.key}`}>{f.help}</small>
          </label>
        ))}
        <button type="button" className="linkish" onClick={() => setText(Object.fromEntries(FIELDS.map((f) => [f.key, toText(f.key, initial[f.key])])) as Record<Field, string>)}>
          Voltar aos dados reais
        </button>
      </form>

      <div className="adm-calc-out" aria-live="polite">
        <div className="adm-tiles">
          <div className="adm-tile">
            <span className="adm-t-label">CAC</span>
            <b className="adm-t-value">{brl(r.cac)}</b>
            <span className="adm-t-note">gasto ÷ clientes novos</span>
          </div>
          <div className="adm-tile">
            <span className="adm-t-label">LTV</span>
            <b className="adm-t-value">{brl(r.ltv)}</b>
            <span className="adm-t-note">
              ARPA × margem ÷ churn{r.lifetimeMonths !== null ? ` · vida média ${r.lifetimeMonths.toLocaleString("pt-BR")} meses` : ""}
            </span>
          </div>
          <div className={`adm-tile${r.ltvToCac === null ? "" : ratioBad ? " bad" : " good"}`}>
            <span className="adm-t-label">LTV:CAC</span>
            <b className="adm-t-value">{r.ltvToCac === null ? "—" : `${r.ltvToCac.toLocaleString("pt-BR")}x`}</b>
            <span className="adm-t-note">meta ≥ {LTV_CAC_TARGET}x {r.ltvToCac === null ? "" : ratioBad ? "· abaixo" : "· ok"}</span>
          </div>
          <div className={`adm-tile${r.paybackMonths === null ? "" : paybackBad ? " bad" : " good"}`}>
            <span className="adm-t-label">Payback</span>
            <b className="adm-t-value">{r.paybackMonths === null ? "—" : `${r.paybackMonths.toLocaleString("pt-BR")} meses`}</b>
            <span className="adm-t-note">CAC ÷ (ARPA × margem) · máx. {PAYBACK_MAX_MONTHS}</span>
          </div>
        </div>
        <ul className="adm-alerts">
          {r.alerts.map((a) => (
            <li key={a.text} className={`adm-alert ${a.level}`}>
              <b>{a.level === "bad" ? "Alerta" : a.level === "warn" ? "Atenção" : "OK"}</b> {a.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
