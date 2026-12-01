"use client";

import { useState } from "react";

type Pix = { qrCode: string | null; qrCodeBase64: string | null; ticketUrl: string | null };

/** Botões de assinatura de um plano pago. Sem login, manda para /entrar e volta para /precos. */
export function CheckoutButtons({ plan, loggedIn }: { plan: "pro" | "agency"; loggedIn: boolean }) {
  const [loading, setLoading] = useState<"card" | "pix" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [copied, setCopied] = useState(false);

  async function start(method: "card" | "pix") {
    if (!loggedIn) {
      window.location.href = `/entrar?next=${encodeURIComponent("/precos")}`;
      return;
    }
    setLoading(method);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan, method }),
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
      <div className="mt-6 space-y-3 text-sm">
        <p className="text-neutral-300">Pague o Pix abaixo. O plano é liberado sozinho assim que o pagamento cair.</p>
        {pix.qrCodeBase64 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do Pix" className="mx-auto w-48 rounded bg-white p-2" />
        )}
        {pix.qrCode && (
          <button
            onClick={() => navigator.clipboard.writeText(pix.qrCode!).then(() => setCopied(true))}
            className="w-full rounded-lg border border-neutral-700 px-4 py-2 hover:border-neutral-500"
          >
            {copied ? "Código copiado" : "Copiar código Pix"}
          </button>
        )}
        {pix.ticketUrl && (
          <a href={pix.ticketUrl} target="_blank" rel="noreferrer" className="block text-center text-neutral-400 underline">
            Abrir no Mercado Pago
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-2">
      <button
        onClick={() => start("card")}
        disabled={loading !== null}
        className="w-full rounded-lg bg-white px-4 py-2 font-medium text-black disabled:opacity-50"
      >
        {loading === "card" ? "Abrindo..." : "Assinar com cartão"}
      </button>
      <button
        onClick={() => start("pix")}
        disabled={loading !== null}
        className="w-full rounded-lg border border-neutral-700 px-4 py-2 hover:border-neutral-500 disabled:opacity-50"
      >
        {loading === "pix" ? "Gerando Pix..." : "Pagar 30 dias com Pix"}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
