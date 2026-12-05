"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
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
    weekly: "Reauditar toda semana",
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
    weekly: "Re-audit every week",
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
  lang = "pt",
}: {
  siteId: string;
  weekly: boolean;
  alerts: boolean;
  lang?: Lang;
}) {
  const t = COPY[lang];
  const [pending, start] = useTransition();
  return (
    <div className="toggles">
      <label>
        <input type="checkbox" disabled={pending} defaultChecked={weekly}
          onChange={(e) => start(() => setWeekly(siteId, e.target.checked))} />
        {t.weekly}
      </label>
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

const BRAND_KEY = "hedoseo:brand";

const BRAND_COPY = {
  pt: {
    title: "Relatório com a sua marca",
    hint: "No PDF sai o nome e o contato da sua agência no topo, sem a marca Hedoseo. Fica salvo neste navegador. Na janela de impressão, escolha \"Salvar como PDF\" e desmarque \"Cabeçalhos e rodapés\" para tirar o endereço da página.",
    name: "Nome da agência",
    contact: "Contato (site, e-mail ou telefone)",
    print: "Gerar PDF com a sua marca",
    by: "Relatório preparado por",
  },
  en: {
    title: "White-label report",
    hint: "The PDF shows your agency name and contact at the top, with no Hedoseo branding. Saved in this browser. In the print dialog, choose \"Save as PDF\" and untick \"Headers and footers\" to drop the page address.",
    name: "Agency name",
    contact: "Contact (website, email or phone)",
    print: "Create branded PDF",
    by: "Report prepared by",
  },
} as const;

type Brand = { name: string; contact: string };

/**
 * Relatório com a marca da agência (plano Agência): nome e contato no topo da folha impressa/PDF.
 * shortcut: a marca fica no localStorage (um navegador só); se pedirem em vários aparelhos, mover para uma coluna no banco.
 */
export function BrandPrint({ site, date, lang = "pt" }: { site: string; date: string; lang?: Lang }) {
  const t = BRAND_COPY[lang];
  const [brand, setBrand] = useState<Brand>({ name: "", contact: "" });
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BRAND_KEY) ?? "null") as Partial<Brand> | null;
      // localStorage só existe no navegador, depois da hidratação
      if (saved) setBrand({ name: String(saved.name ?? ""), contact: String(saved.contact ?? "") });
    } catch {
      // valor corrompido: começa vazio
    }
  }, []);
  const update = (patch: Partial<Brand>) => {
    const next = { ...brand, ...patch };
    setBrand(next);
    try {
      localStorage.setItem(BRAND_KEY, JSON.stringify(next));
    } catch {
      // navegador sem armazenamento: vale só nesta visita
    }
  };
  return (
    <>
      <div className="panel brand-print no-print">
        <p className="vlabel">{t.title}</p>
        <p className="side-note">{t.hint}</p>
        <div className="brand-fields">
          <label>
            <span>{t.name}</span>
            <input value={brand.name} maxLength={80} onChange={(e) => update({ name: e.target.value })} />
          </label>
          <label>
            <span>{t.contact}</span>
            <input value={brand.contact} maxLength={120} onChange={(e) => update({ contact: e.target.value })} />
          </label>
          <button type="button" className="btn btn-ghost btn-auto" onClick={() => window.print()}>
            {t.print}
          </button>
        </div>
      </div>
      {brand.name.trim() && (
        <div className="print-brand" aria-hidden="true">
          <p>
            {t.by} <b>{brand.name}</b>
            {brand.contact.trim() && <> · {brand.contact}</>}
          </p>
          <p>
            {site} · {date}
          </p>
        </div>
      )}
    </>
  );
}
