"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { deleteSite, setEmailAlerts, setWeekly } from "./actions";

const COPY = {
  pt: {
    audit: "Auditar",
    failed: "Falha na auditoria",
    notSaved: "Auditoria feita, mas não foi salva no histórico",
    placeholder: "seusite.com.br",
    address: "Endereço do site",
    analyzing: "Analisando...",
    analyzingLong: "Analisando... (até 1 min)",
    note: "Pode levar até 1 minuto.",
    weekly: "Monitorar toda semana (SEO e IAs)",
    weeklyLocked:
      "Monitoramento semanal: o Pro reaudita o site toda semana e avisa por e‑mail se uma atualização quebrar o SEO ou a leitura por IAs.",
    seePro: "Ver o Pro",
    alerts: "Alerta por e-mail",
    remove: "Remover site",
    confirm: "Apagar o site e todo o histórico?",
    yes: "Sim, apagar",
    cancel: "Cancelar",
  },
  en: {
    audit: "Audit",
    failed: "The audit failed",
    notSaved: "Audit done, but it wasn't saved to your history",
    placeholder: "yoursite.com",
    address: "Website address",
    analyzing: "Analyzing...",
    analyzingLong: "Analyzing... (up to 1 min)",
    note: "This can take up to a minute.",
    weekly: "Monitor every week (SEO and AI)",
    weeklyLocked:
      "Weekly monitoring: Pro re-audits your site every week and emails you if an update breaks your SEO or how AI tools read it.",
    seePro: "See Pro",
    alerts: "Email alerts",
    remove: "Remove site",
    confirm: "Delete this site and its whole history?",
    yes: "Yes, delete",
    cancel: "Cancel",
  },
} as const;

/** Roda POST /api/audit (que salva no histórico quando logado) e recarrega a página. */
export function AuditForm({ initialUrl, label, lang = "pt" }: { initialUrl?: string; label?: string; lang?: Lang }) {
  const t = COPY[lang];
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = label ?? t.audit;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t.failed);
      if (!data.saved) throw new Error(t.notSaved);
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
            placeholder={t.placeholder}
            aria-label={t.address}
            inputMode="url"
          />
          <button disabled={loading || !url} className="btn btn-solid">
            {loading ? t.analyzing : text}
          </button>
        </div>
      ) : (
        <button disabled={loading || !url} className="btn btn-solid btn-auto">
          {loading ? t.analyzingLong : text}
        </button>
      )}
      {loading && initialUrl === undefined && <p className="side-note">{t.note}</p>}
      {error && <p className="pay-err" role="alert">{error}</p>}
    </form>
  );
}

export function SiteToggles({
  siteId,
  weekly,
  alerts,
  paid,
  lang = "pt",
}: {
  siteId: string;
  weekly: boolean;
  alerts: boolean;
  /** monitoramento semanal é do Pro: no Grátis a opção aparece travada, com o convite */
  paid: boolean;
  lang?: Lang;
}) {
  const t = COPY[lang];
  const [pending, start] = useTransition();
  return (
    <div className="toggles">
      {paid ? (
        <label>
          <input type="checkbox" disabled={pending} defaultChecked={weekly}
            onChange={(e) => start(() => setWeekly(siteId, e.target.checked))} />
          {t.weekly}
        </label>
      ) : (
        <p className="side-note">
          {t.weeklyLocked} <Link href={href(lang, "pricing")}>{t.seePro}</Link>
        </p>
      )}
      <label>
        <input type="checkbox" disabled={pending} defaultChecked={alerts}
          onChange={(e) => start(() => setEmailAlerts(siteId, e.target.checked))} />
        {t.alerts}
      </label>
    </div>
  );
}

export function DeleteSiteButton({ siteId, lang = "pt" }: { siteId: string; lang?: Lang }) {
  const t = COPY[lang];
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  if (!confirming) {
    return <button onClick={() => setConfirming(true)} className="linkish">{t.remove}</button>;
  }
  return (
    <span className="confirm">
      {t.confirm}{" "}
      <button disabled={pending} className="linkish danger" onClick={() => start(async () => { await deleteSite(siteId); router.push(href(lang, "dashboard")); })}>
        {t.yes}
      </button>{" "}
      <button className="linkish" onClick={() => setConfirming(false)}>{t.cancel}</button>
    </span>
  );
}
