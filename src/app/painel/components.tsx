"use client";

import Link from "next/link";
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
    <form onSubmit={onSubmit} className="aud-form">
      {initialUrl === undefined ? (
        <div className="field">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="seusite.com.br"
            aria-label="Endereço do site"
            inputMode="url"
          />
          <button disabled={loading || !url} className="btn btn-solid">
            {loading ? "Analisando..." : label}
          </button>
        </div>
      ) : (
        <button disabled={loading || !url} className="btn btn-solid btn-auto">
          {loading ? "Analisando... (até 1 min)" : label}
        </button>
      )}
      {loading && initialUrl === undefined && <p className="side-note">Pode levar até 1 minuto.</p>}
      {error && <p className="pay-err" role="alert">{error}</p>}
    </form>
  );
}

export function SiteToggles({
  siteId,
  weekly,
  alerts,
  paid,
}: {
  siteId: string;
  weekly: boolean;
  alerts: boolean;
  /** monitoramento semanal é do Pro: no Grátis a opção aparece travada, com o convite */
  paid: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <div className="toggles">
      {paid ? (
        <label>
          <input type="checkbox" disabled={pending} defaultChecked={weekly}
            onChange={(e) => start(() => setWeekly(siteId, e.target.checked))} />
          Monitorar toda semana (SEO e IAs)
        </label>
      ) : (
        <p className="side-note">
          Monitoramento semanal: o Pro reaudita o site toda semana e avisa por e‑mail se uma atualização quebrar o
          SEO ou a leitura por IAs. <Link href="/precos">Ver o Pro</Link>
        </p>
      )}
      <label>
        <input type="checkbox" disabled={pending} defaultChecked={alerts}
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
    return <button onClick={() => setConfirming(true)} className="linkish">Remover site</button>;
  }
  return (
    <span className="confirm">
      Apagar o site e todo o histórico?{" "}
      <button disabled={pending} className="linkish danger" onClick={() => start(async () => { await deleteSite(siteId); router.push("/painel"); })}>
        Sim, apagar
      </button>{" "}
      <button className="linkish" onClick={() => setConfirming(false)}>Cancelar</button>
    </span>
  );
}
