"use client";

import { useState } from "react";
import { trackClick } from "@/lib/track-client";

type Pix = { qrCode: string | null; qrCodeBase64: string | null; ticketUrl: string | null };

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/** Botões de assinatura de um plano pago. Sem login, manda para /entrar e volta para /precos. */
export function CheckoutButtons({
  plan,
  planName,
  loggedIn,
  primary,
  interval,
}: {
  plan: "starter" | "pro" | "agency";
  planName: string;
  loggedIn: boolean;
  /** botão de cartão em destaque (cheio) ou só com borda */
  primary: boolean;
  /** ciclo mostrado no cartão: mensal ou o ano à vista */
  interval: "month" | "year";
}) {
  const yearly = interval === "year";
  const [loading, setLoading] = useState<"card" | "pix" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [copied, setCopied] = useState(false);

  async function start(method: "card" | "pix") {
    trackClick("checkout_click", { plan, interval, method });
    if (!loggedIn) {
      window.location.href = `/entrar?next=${encodeURIComponent(yearly ? "/precos?ciclo=anual" : "/precos")}`;
      return;
    }
    setLoading(method);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan, method, interval }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Não foi possível iniciar o pagamento");
      if (method === "card") window.location.href = data.checkoutUrl;
      else setPix(data.pix);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(null);
    }
  }

  if (pix) {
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
        {loading === "card" ? "Abrindo..." : yearly ? `Assinar 1 ano do ${planName} no cartão` : `Assinar o ${planName} com cartão`}
        {primary && loading !== "card" && <Arrow />}
      </button>
      <button type="button" onClick={() => start("pix")} disabled={loading !== null} className="btn btn-ghost">
        {loading === "pix" ? "Gerando Pix..." : yearly ? "Pagar 1 ano com Pix" : "Pagar 30 dias com Pix"}
      </button>
      {error && (
        <p className="pay-err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
