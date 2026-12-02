"use client";

import { useState } from "react";
import { trackClick } from "@/lib/track-client";
import type { Lang } from "@/lib/lang";

type Pix = { qrCode: string | null; qrCodeBase64: string | null; ticketUrl: string | null };

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const T = {
  pt: {
    loginPath: "/entrar",
    back: (yearly: boolean) => (yearly ? "/precos?ciclo=anual" : "/precos"),
    failed: "Não foi possível iniciar o pagamento",
    opening: "Abrindo...",
    card: (yearly: boolean, planName: string) => (yearly ? `Assinar 1 ano do ${planName} no cartão` : `Assinar o ${planName} com cartão`),
  },
  en: {
    loginPath: "/en/login",
    back: (yearly: boolean) => (yearly ? "/en/pricing?cycle=annual" : "/en/pricing"),
    failed: "We couldn't start the payment. Please try again.",
    opening: "Opening...",
    card: (yearly: boolean, planName: string) => (yearly ? `Get 1 year of ${planName} by card` : `Subscribe to ${planName} by card`),
  },
};

/**
 * Botões de assinatura de um plano pago. Sem login, manda para o login e volta para a página de planos.
 * Em inglês não há Pix: só o cartão, e o checkout recebe lang "en".
 */
export function CheckoutButtons({
  plan,
  planName,
  loggedIn,
  primary,
  interval,
  lang = "pt",
  pix: pixOn = true,
}: {
  plan: "starter" | "pro" | "agency";
  planName: string;
  loggedIn: boolean;
  /** botão de cartão em destaque (cheio) ou só com borda */
  primary: boolean;
  /** ciclo mostrado no cartão: mensal ou o ano à vista */
  interval: "month" | "year";
  /** idioma da página; em inglês some o Pix */
  lang?: Lang;
  /** false esconde o botão de Pix (PIX_ENABLED=false) */
  pix?: boolean;
}) {
  const yearly = interval === "year";
  const en = lang === "en";
  const t = T[lang];
  const [loading, setLoading] = useState<"card" | "pix" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [copied, setCopied] = useState(false);

  async function start(method: "card" | "pix") {
    trackClick("checkout_click", { plan, interval, method });
    if (!loggedIn) {
      window.location.href = `${t.loginPath}?next=${encodeURIComponent(t.back(yearly))}`;
      return;
    }
    setLoading(method);
    setError(null);
    /** Status HTTP da resposta com erro, para a mensagem em inglês. */
    let status = 0;
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(en ? { plan, method, interval, lang: "en" } : { plan, method, interval }),
      });
      const data = await res.json();
      if (!res.ok) {
        status = res.status;
        throw new Error(data.error ?? t.failed);
      }
      if (method === "card") window.location.href = data.checkoutUrl;
      else setPix(data.pix);
    } catch (err) {
      // As mensagens da API são em português: em inglês a tela mostra sempre um texto próprio.
      if (en) setError(status === 401 ? "Your session has expired. Please log in again." : t.failed);
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(null);
    }
  }

  if (pix && !en) {
    return (
      <div className="pix" aria-live="polite">
        <p>Pague o Pix abaixo. O plano {planName} é liberado sozinho assim que o pagamento cair.</p>
        {pix.qrCodeBase64 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do Pix" />
        )}
        {pix.qrCode && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigator.clipboard.writeText(pix.qrCode!).then(() => setCopied(true))}
          >
            {copied ? "Código copiado" : "Copiar código Pix"}
          </button>
        )}
        {pix.ticketUrl && (
          <a className="link" href={pix.ticketUrl} target="_blank" rel="noreferrer">
            Abrir no Mercado Pago
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="actions">
      <button
        type="button"
        onClick={() => start("card")}
        disabled={loading !== null}
        className={`btn ${primary ? "btn-solid" : "btn-ghost"}`}
      >
        {loading === "card" ? t.opening : t.card(yearly, planName)}
        {primary && loading !== "card" && <Arrow />}
      </button>
      {!en && pixOn && (
        <button type="button" onClick={() => start("pix")} disabled={loading !== null} className="btn btn-ghost">
          {loading === "pix" ? "Gerando Pix..." : yearly ? "Pagar 1 ano com Pix" : "Pagar 30 dias com Pix"}
        </button>
      )}
      {error && (
        <p className="pay-err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
