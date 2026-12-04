import { getBilling } from "@/lib/billing";
import { PLANS, UNLIMITED_AUDITS } from "@/lib/billing/plans";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { formatDate, href, localeOf } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { SUPPORT_EMAIL } from "@/lib/site";
import { ManageBilling } from "./ManageBilling";

const NAME: Record<Lang, Record<string, string>> = {
  pt: { free: "Grátis", starter: "Starter", pro: "Pro", agency: "Agência" },
  en: { free: "Free", starter: "Starter", pro: "Pro", agency: "Agency" },
};

const COPY = {
  pt: {
    title: "Seu plano",
    usage: (used: number, limit: string, sites: number, maxSites: number) => `${used} de ${limit} auditorias neste mês · ${sites} de ${maxSites} sites`,
    unlimited: "ilimitadas",
    renews: (d: string) => `Renova até ${d}`,
    cancelled: (d: string) => `Renovação cancelada. Acesso até ${d}`,
    upgrade: "Ver planos",
    manage: "Gerenciar assinatura e cancelar",
    portalError: "Não deu para abrir o portal agora. Tente de novo ou escreva para",
    kiwify: "Para cancelar, use o e-mail de compra da Kiwify ou escreva para",
  },
  en: {
    title: "Your plan",
    usage: (used: number, limit: string, sites: number, maxSites: number) => `${used} of ${limit} audits this month · ${sites} of ${maxSites} sites`,
    unlimited: "unlimited",
    renews: (d: string) => `Renews through ${d}`,
    cancelled: (d: string) => `Renewal canceled. Access until ${d}`,
    upgrade: "See plans",
    manage: "Manage subscription and cancel",
    portalError: "We couldn't open the billing portal right now. Try again or email",
    kiwify: "To cancel, use the purchase email from Kiwify or email",
  },
};

/** Plano, uso do mês e como cancelar, no painel (/painel e /en/dashboard). Falha de leitura não derruba o painel. */
export async function PlanCard({ lang, user }: { lang: Lang; user: { id: string; email: string } }) {
  const t = COPY[lang];
  let status: Awaited<ReturnType<ReturnType<typeof getBilling>["status"]>>;
  try {
    const billing = getBilling();
    status = await billing.status(await billing.resolveSubject(new Request("http://painel.local"), user));
  } catch (err) {
    console.error("[painel] não deu para ler o plano", err);
    return null;
  }
  const plan = PLANS[status.plan.id];
  const sub = status.subscription;
  const limit = plan.limits.auditsPerMonth >= UNLIMITED_AUDITS ? t.unlimited : String(plan.limits.auditsPerMonth);
  const until = sub?.currentPeriodEnd ? formatDate(sub.currentPeriodEnd, localeOf(lang)) : null;
  const stripe = sub?.provider === "stripe" && isStripeConfigured();

  return (
    <div className="panel plan-card">
      <p className="vlabel">{t.title}</p>
      <h2>{NAME[lang][status.plan.id]}</h2>
      <p>{t.usage(status.usage.audits, limit, status.usage.sites, plan.limits.maxSitesPerMonth)}</p>
      {sub && until && <p>{sub.status === "cancelled" ? t.cancelled(until) : t.renews(until)}</p>}
      {!sub && (
        <p>
          <a href={href(lang, "pricing")}>{t.upgrade}</a>
        </p>
      )}
      {stripe && sub?.status !== "cancelled" && (
        <ManageBilling lang={lang} label={t.manage} error={`${t.portalError} ${SUPPORT_EMAIL}.`} />
      )}
      {stripe && sub?.status === "cancelled" && (
        <ManageBilling lang={lang} label={lang === "en" ? "Billing portal" : "Portal de cobrança"} error={`${t.portalError} ${SUPPORT_EMAIL}.`} />
      )}
      {sub && sub.provider !== "stripe" && sub.status !== "cancelled" && (
        <p>
          {t.kiwify} <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>
      )}
    </div>
  );
}
