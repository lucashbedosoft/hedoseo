"use client";

import { useState } from "react";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { useCycle } from "./Cycle";

type Pix = { qrCode: string | null; qrCodeBase64: string | null; ticketUrl: string | null };

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/**
 * Botões de assinatura de um plano pago. Sem login, manda para a página de login e volta para a de preços.
 * Em inglês só há o cartão: o Pix existe apenas no Brasil e fica escondido.
 */
export function CheckoutButtons({
  plan,
  planName,
  loggedIn,
  primary,
  lang = "pt",
}: {
  plan: "pro" | "agency";
  planName: string;
  loggedIn: boolean;
  /** botão de cartão em destaque (cheio) ou só com borda */
  primary: boolean;
  lang?: Lang;
}) {
  const [loading, setLoading] = useState<"card" | "pix" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [copied, setCopied] = useState(false);
  const { cycle } = useCycle();
  const annual = cycle === "annual";
  const en = lang === "en";

  async function start(method: "card" | "pix") {
    if (!loggedIn) {
      // português usa ?ciclo=, inglês ?cycle=; os dois aceitam annual|monthly
      const back = en ? `${href("en", "pricing")}?cycle=${cycle}` : `/precos?ciclo=${cycle}`;
      window.location.href = `${href(lang, "login")}?next=${encodeURIComponent(back)}`;
      return;
    }
    setLoading(method);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan, method, cycle, lang: en ? "en" : "pt" }),
      });
      const data = await res.json();
      // a API responde em português; em inglês mostramos uma mensagem própria
      if (!res.ok) throw new Error(en ? "" : (data.error ?? "Não foi possível iniciar o pagamento"));
      if (method === "card") window.location.href = data.checkoutUrl;
      else setPix(data.pix);
    } catch (err) {
      setError(
        en
          ? "We couldn't start the payment. Please try again in a moment."
          : err instanceof Error
            ? err.message
            : String(err),
      );
    } finally {
      setLoading(null);
    }
  }

  if (pix) {
    return (
      <div className="pix" aria-live="polite">
        <p>
          Pague o Pix abaixo. O plano {planName} ({annual ? "1 ano" : "30 dias"}) é liberado sozinho assim que o
          pagamento cair.
        </p>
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

  const cardLabel = en
    ? `Subscribe to ${planName} ${annual ? "annually" : "monthly"} with card`
    : `Assinar o ${planName} ${annual ? "anual" : "mensal"} com cartão`;

  return (
    <div className="actions">
      <button
        type="button"
        onClick={() => start("card")}
        disabled={loading !== null}
        className={`btn ${primary ? "btn-solid" : "btn-ghost"}`}
      >
        {loading === "card" ? (en ? "Opening..." : "Abrindo...") : cardLabel}
        {primary && loading !== "card" && <Arrow />}
      </button>
      {!en && (
        <button type="button" onClick={() => start("pix")} disabled={loading !== null} className="btn btn-ghost">
          {loading === "pix" ? "Gerando Pix..." : annual ? "Pagar 1 ano com Pix" : "Pagar 30 dias com Pix"}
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
