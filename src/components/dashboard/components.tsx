"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { EMPTY_BRAND, MAX_LOGO_BYTES, type AgencyBrand } from "@/lib/branding";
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
    hint: "No PDF e no link compartilhado sai o logo, o nome e o contato da sua agência no topo, sem a marca Hedoseo. Na janela de impressão, escolha \"Salvar como PDF\" e desmarque \"Cabeçalhos e rodapés\" para tirar o endereço da página.",
    name: "Nome da agência",
    contact: "Contato (site, e-mail ou telefone)",
    logo: "Logo (PNG, JPEG ou WebP, até 120 KB)",
    removeLogo: "Remover logo",
    logoTooBig: "O logo deve ter no máximo 120 KB.",
    save: "Salvar marca",
    saving: "Salvando...",
    saved: "Marca salva na conta.",
    saveError: "Não foi possível salvar a marca.",
    print: "Gerar PDF com a sua marca",
    by: "Relatório preparado por",
  },
  en: {
    title: "White-label report",
    hint: "The PDF and shared link show your agency logo, name and contact at the top, with no Hedoseo branding. In the print dialog, choose \"Save as PDF\" and untick \"Headers and footers\" to drop the page address.",
    name: "Agency name",
    contact: "Contact (website, email or phone)",
    logo: "Logo (PNG, JPEG or WebP, max 120 KB)",
    removeLogo: "Remove logo",
    logoTooBig: "Logo must be 120 KB or smaller.",
    save: "Save brand",
    saving: "Saving...",
    saved: "Brand saved to your account.",
    saveError: "Could not save brand.",
    print: "Create branded PDF",
    by: "Report prepared by",
  },
} as const;

const SHARE_COPY = {
  pt: {
    share: "Compartilhar link",
    creating: "Gerando link...",
    copy: "Copiar link",
    copied: "Copiado",
    open: "Abrir",
    disable: "Desativar link",
    error: "Não foi possível atualizar o link.",
  },
  en: {
    share: "Share link",
    creating: "Creating link...",
    copy: "Copy link",
    copied: "Copied",
    open: "Open",
    disable: "Disable link",
    error: "Could not update share link.",
  },
} as const;

export function ShareReportButton({
  auditId,
  initialToken,
  lang = "pt",
}: {
  auditId: string;
  initialToken: string | null;
  lang?: Lang;
}) {
  const t = SHARE_COPY[lang];
  const [token, setToken] = useState<string | null>(initialToken);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const path = token ? (lang === "en" ? `/en/report/${token}` : `/relatorio/${token}`) : null;
  const fullUrl = path && typeof window !== "undefined" ? `${window.location.origin}${path}` : path;

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/audits/${auditId}/share`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.token) throw new Error(data.error ?? t.error);
      setToken(data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.error);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/audits/${auditId}/share`, { method: "DELETE" });
      if (!res.ok) throw new Error(t.error);
      setToken(null);
      setCopied(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.error);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignora se clipboard bloqueado
    }
  }

  if (!token) {
    return (
      <div className="share-panel no-print">
        <button type="button" disabled={busy} className="btn btn-ghost btn-auto" onClick={enable}>
          {busy ? t.creating : t.share}
        </button>
        {error && <span className="pay-err">{error}</span>}
      </div>
    );
  }

  return (
    <div className="share-panel no-print">
      <input className="share-url" readOnly value={fullUrl ?? ""} aria-label={t.share} onFocus={(e) => e.target.select()} />
      <button type="button" className="btn btn-ghost btn-auto" onClick={copy}>
        {copied ? t.copied : t.copy}
      </button>
      {path && (
        <a className="btn btn-ghost btn-auto" href={path} target="_blank" rel="noopener noreferrer">
          {t.open}
        </a>
      )}
      <button type="button" disabled={busy} className="linkish" onClick={disable}>
        {t.disable}
      </button>
      {error && <span className="pay-err">{error}</span>}
    </div>
  );
}

/**
 * Relatório com a marca da agência (plano Agência): logo, nome e contato salvos no servidor
 * e exibidos no topo da folha impressa/PDF e no link público.
 */
export function BrandPrint({
  site,
  date,
  initialBrand = EMPTY_BRAND,
  lang = "pt",
}: {
  site: string;
  date: string;
  initialBrand?: AgencyBrand;
  lang?: Lang;
}) {
  const t = BRAND_COPY[lang];
  const [brand, setBrand] = useState<AgencyBrand>(initialBrand);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (initialBrand.name || initialBrand.contact || initialBrand.logo) return;
    try {
      const saved = JSON.parse(localStorage.getItem(BRAND_KEY) ?? "null") as Partial<AgencyBrand> | null;
      if (saved && (saved.name || saved.contact)) {
        setBrand({ name: String(saved.name ?? ""), contact: String(saved.contact ?? ""), logo: null });
      }
    } catch {
      // valor corrompido: começa vazio
    }
  }, [initialBrand]);

  const update = (patch: Partial<AgencyBrand>) => {
    setStatus(null);
    setBrand((prev) => ({ ...prev, ...patch }));
  };

  function onLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) {
      setStatus({ kind: "err", text: t.logoTooBig });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        update({ logo: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveBrand() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/account/brand", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(brand),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t.saveError);
      if (data.brand) setBrand(data.brand);
      setStatus({ kind: "ok", text: t.saved });
    } catch (err) {
      setStatus({ kind: "err", text: err instanceof Error ? err.message : t.saveError });
    } finally {
      setSaving(false);
    }
  }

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
          <label>
            <span>{t.logo}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onLogoChange} />
          </label>
        </div>
        {brand.logo && (
          <div className="brand-logo-row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={brand.logo} alt={brand.name || "Logo"} className="brand-logo-preview" />
            <button type="button" className="linkish" onClick={() => update({ logo: null })}>
              {t.removeLogo}
            </button>
          </div>
        )}
        <div className="brand-actions">
          <button type="button" disabled={saving} className="btn btn-solid btn-auto" onClick={saveBrand}>
            {saving ? t.saving : t.save}
          </button>
          <button type="button" className="btn btn-ghost btn-auto" onClick={() => window.print()}>
            {t.print}
          </button>
          {status && (
            <span className={status.kind === "err" ? "pay-err" : "side-note"}>{status.text}</span>
          )}
        </div>
      </div>
      {(brand.name.trim() || brand.logo) && (
        <div className="print-brand" aria-hidden="true">
          <div className="print-brand-id">
            {brand.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logo} alt="" className="print-brand-logo" />
            )}
            {brand.name.trim() && (
              <p>
                {t.by} <b>{brand.name}</b>
                {brand.contact.trim() && <> · {brand.contact}</>}
              </p>
            )}
          </div>
          <p>
            {site} · {date}
          </p>
        </div>
      )}
    </>
  );
}
