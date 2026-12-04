"use client";

import { useState } from "react";
import type { Lang } from "@/lib/lang";

/** Abre o portal de cobrança do Stripe (cancelar, cartão, faturas). A rota cria a sessão no servidor. */
export function ManageBilling({ lang, label, error }: { lang: Lang; label: string; error: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const r = await fetch(`/api/billing/stripe/portal?lang=${lang}`, { method: "POST", credentials: "same-origin" });
      const d = (r.ok ? await r.json() : null) as { url?: string } | null;
      if (d?.url) {
        window.location.assign(d.url);
        return;
      }
    } catch {
      // cai no aviso abaixo
    }
    setFailed(true);
    setBusy(false);
  }
  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={open} disabled={busy}>
        {label}
      </button>
      {failed && (
        <p role="alert" className="r-empty">
          {error}
        </p>
      )}
    </>
  );
}
