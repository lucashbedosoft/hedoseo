"use client";

import { kiwifyCheckoutUrl, type BillingInterval, type PaidPlanId } from "@/lib/billing/plans";
import { trackClick } from "@/lib/track-client";
import type { Lang } from "@/lib/lang";

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const LABEL = {
  pt: (yearly: boolean, planName: string) => (yearly ? `Assinar 1 ano do ${planName}` : `Assinar o ${planName}`),
  en: (yearly: boolean, planName: string) => (yearly ? `Get 1 year of ${planName}` : `Subscribe to ${planName}`),
};

/**
 * Botão de assinatura de um plano pago: leva direto ao checkout da Kiwify (Pix ou cartão, ativação
 * imediata). Com login, o e-mail da conta já vai preenchido, para o webhook liberar o plano nela.
 */
export function CheckoutButtons({
  plan,
  planName,
  primary,
  interval,
  lang = "pt",
  email,
}: {
  plan: PaidPlanId;
  planName: string;
  /** botão em destaque (cheio) ou só com borda */
  primary: boolean;
  /** ciclo mostrado no cartão: mensal ou o ano à vista */
  interval: BillingInterval;
  lang?: Lang;
  /** e-mail de quem está logado, para preencher o checkout */
  email?: string | null;
}) {
  return (
    <div className="actions">
      <a
        href={kiwifyCheckoutUrl(plan, interval, email)}
        onClick={() => trackClick("checkout_click", { plan, interval, method: "kiwify" })}
        className={`btn ${primary ? "btn-solid" : "btn-ghost"}`}
      >
        {LABEL[lang](interval === "year", planName)}
        {primary && <Arrow />}
      </a>
    </div>
  );
}
