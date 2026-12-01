"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteSite, setEmailAlerts, setWeekly } from "./actions";

/** Roda POST /api/audit (que salva no histórico quando logado) e recarrega a página. */
export function AuditForm({ initialUrl, label = "Auditar" }: { initialUrl?: string; label?: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha na auditoria");
      if (!data.saved) throw new Error("Auditoria feita, mas não foi salva no histórico");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        {initialUrl === undefined && (
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="exemplo.com.br"
            className="flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 outline-none focus:border-neutral-400"
          />
        )}
        <button disabled={loading || !url} className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50">
          {loading ? "Analisando... (até 1 min)" : label}
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}

export function SiteToggles({ siteId, weekly, alerts }: { siteId: string; weekly: boolean; alerts: boolean }) {
  const [pending, start] = useTransition();
  const box = "h-4 w-4 accent-white";
  return (
    <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-300">
      <label className="flex items-center gap-2">
        <input type="checkbox" className={box} disabled={pending} defaultChecked={weekly}
          onChange={(e) => start(() => setWeekly(siteId, e.target.checked))} />
        Reauditar toda semana
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" className={box} disabled={pending} defaultChecked={alerts}
          onChange={(e) => start(() => setEmailAlerts(siteId, e.target.checked))} />
        Alerta por e-mail
      </label>
    </div>
  );
}

export function DeleteSiteButton({ siteId }: { siteId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  if (!confirming) {
    return <button onClick={() => setConfirming(true)} className="text-sm text-neutral-500 hover:text-red-400">Remover site</button>;
  }
  return (
    <span className="text-sm">
      Apagar o site e todo o histórico?{" "}
      <button disabled={pending} className="text-red-400" onClick={() => start(async () => { await deleteSite(siteId); router.push("/painel"); })}>
        Sim, apagar
      </button>{" "}
      <button className="text-neutral-400" onClick={() => setConfirming(false)}>Cancelar</button>
    </span>
  );
}
