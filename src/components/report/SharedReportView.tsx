import { notFound } from "next/navigation";
import { Report } from "@/components/report/Report";
import { SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { getBilling } from "@/lib/billing";
import { EMPTY_BRAND, type AgencyBrand } from "@/lib/branding";
import { isValidShareToken } from "@/lib/history/share";
import type { Lang } from "@/lib/lang";
import { applyFixAccess } from "@/lib/plan-features";
import type { AuditReport } from "@/lib/report-types";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const COPY = {
  pt: {
    by: "Relatório preparado por",
    shared: "Relatório compartilhado",
  },
  en: {
    by: "Report prepared by",
    shared: "Shared report",
  },
} as const;

export async function SharedReportView({ token, lang }: { token: string; lang: Lang }) {
  if (!isValidShareToken(token)) notFound();
  const admin = createSupabaseAdmin();
  if (!admin) notFound();

  const { data, error } = await admin
    .from("audits")
    .select("id, user_id, report, created_at")
    .eq("share_token", token)
    .maybeSingle();

  if (error || !data) notFound();

  const userId = data.user_id as string;
  const rawReport = data.report as AuditReport;
  const billing = getBilling();
  const { plan } = await billing.planFor({ kind: "account", accountId: userId });
  const report = applyFixAccess(rawReport, plan.id, lang);

  let brand: AgencyBrand = EMPTY_BRAND;
  if (plan.id === "agency") {
    brand = await billing.getBrand(userId);
  }
  const hasBrand = Boolean(brand.name.trim() || brand.logo);
  const t = COPY[lang];

  return (
    <div className="hp">
      {!hasBrand && <SiteTop active="auditoria" lang={lang} />}
      {hasBrand && (
        <header className="shared-brand-head">
          <div className="wrap shared-brand-in">
            {brand.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logo} alt={brand.name || t.shared} className="print-brand-logo" />
            )}
            <div>
              {brand.name.trim() && (
                <p className="shared-brand-name">
                  {t.by} <b>{brand.name}</b>
                </p>
              )}
              {brand.contact.trim() && <p className="shared-brand-contact">{brand.contact}</p>}
            </div>
          </div>
        </header>
      )}
      {hasBrand && (
        <div className="print-brand" aria-hidden="true">
          {brand.logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logo} alt="" className="print-brand-logo" />
          )}
          <p>
            {t.by} <b>{brand.name}</b>
            {brand.contact.trim() && <> · {brand.contact}</>}
          </p>
        </div>
      )}
      <Report report={report} lang={lang} />
      {!hasBrand && <SiteFoot lang={lang} />}
    </div>
  );
}
