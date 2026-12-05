import { NextResponse } from "next/server";
import { z } from "zod";
import { runAudit } from "@/lib/audit";
import { auditErrorResponse } from "@/lib/audit-errors";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { reportForOwner } from "@/lib/billing/muted-site";
import { buildCompetitorComparison } from "@/lib/competitor";
import { normalizeInputUrl } from "@/lib/crawler/url";
import { saveAudit, upsertSite } from "@/lib/history/save";
import { getCurrentUser } from "@/lib/supabase/server";
import { href } from "@/lib/i18n";
import { langOf } from "@/lib/lang";
import { applyFixAccess } from "@/lib/plan-features";
import { track } from "@/lib/metrics/track";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/**
 * Vercel: o orçamento do crawl depende do plano (45 s no Grátis, até 270 s no Agência);
 * damos folga para os checks. 300 s exige Fluid Compute (padrão em projetos novos).
 */
export const maxDuration = 300;

const Body = z.object({
  url: z.string().min(1).max(2048),
  competitorUrl: z.string().max(2048).optional(),
  /** números do negócio para a conta de perda em R$ (todos opcionais) */
  business: z
    .object({
      monthlyVisits: z.number().int().min(0).max(1e9).optional(),
      conversionRate: z.number().min(0).max(1).optional(),
      averageTicketBRL: z.number().min(0).max(1e7).optional(),
    })
    .optional(),
  /** idioma do relatório ("pt" ou "en"); também aceita ?lang= */
  lang: z.string().optional(),
});

const MSG = {
  pt: {
    body: "Envie { url: string, business?: { monthlyVisits, conversionRate, averageTicketBRL } } no corpo da requisição",
    invalid: "URL inválida",
    audits: "Você usou todas as auditorias do seu plano neste mês.",
    sites: "Seu plano não permite auditar mais sites diferentes neste mês.",
  },
  en: {
    body: "Send { url: string, business?: { monthlyVisits, conversionRate, averageTicketBRL } } in the request body",
    invalid: "Invalid URL",
    audits: "You've used all the audits in your plan this month.",
    sites: "Your plan doesn't allow auditing more different sites this month.",
  },
} as const;

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const lang = langOf((raw as { lang?: unknown } | null)?.lang ?? new URL(req.url).searchParams.get("lang"));
  const m = MSG[lang];
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: m.body }, { status: 400 });
  }
  let target: URL;
  let competitorTarget: URL | null = null;
  try {
    target = normalizeInputUrl(parsed.data.url);
    if (parsed.data.competitorUrl?.trim()) {
      competitorTarget = normalizeInputUrl(parsed.data.competitorUrl);
    }
  } catch {
    return NextResponse.json({ error: m.invalid }, { status: 400 });
  }
  if (competitorTarget && competitorTarget.host.toLowerCase() === target.host.toLowerCase()) {
    competitorTarget = null;
  }

  // Cota por plano: reserva antes de rodar, devolve se a auditoria falhar.
  // Usuário logado: a cota é da conta dele e a auditoria vai para o histórico.
  const { supabase, user } = await getCurrentUser();
  const session = user?.email ? { id: user.id, email: user.email } : null;

  // getBilling() lança quando falta configuração (ex.: DATABASE_URL em produção). Dentro do try, vira uma
  // resposta com mensagem em vez de um 500 vazio; o log do servidor diz o que falta.
  let billing: ReturnType<typeof getBilling>;
  let reservation: Awaited<ReturnType<ReturnType<typeof getBilling>["reserveAudit"]>>;
  try {
    billing = getBilling();
    reservation = await billing.reserveAudit(await billing.resolveSubject(req, session), target);
  } catch (err) {
    return billingErrorResponse(err, lang);
  }
  const { plan, result } = reservation;
  if (!result.ok) {
    return NextResponse.json(
      {
        error: m[result.reason],
        code: result.reason === "audits" ? "quota_audits" : "quota_sites",
        plan: plan.id,
        limits: plan.limits,
        usage: { audits: result.usage.audits, sites: result.usage.domains.length },
        upgradeUrl: href(lang, "pricing"),
      },
      { status: 402 },
    );
  }

  try {
    const baseOpts = { maxPages: plan.limits.maxPagesPerAudit, ...plan.limits.crawl };
    const report = competitorTarget
      ? await (async () => {
          const splitPages = Math.min(25, Math.max(10, Math.floor(plan.limits.maxPagesPerAudit / 2)));
          const splitBudget = Math.min(35_000, Math.floor((plan.limits.crawl?.budgetMs ?? 45_000) / 2));
          const [primary, comp] = await Promise.all([
            runAudit(parsed.data.url, { ...baseOpts, maxPages: splitPages, budgetMs: splitBudget }, parsed.data.business, lang),
            runAudit(competitorTarget.toString(), { ...baseOpts, maxPages: splitPages, budgetMs: splitBudget, pageSpeed: false }, undefined, lang),
          ]);
          return { ...primary, competitor: buildCompetitorComparison(primary, comp) };
        })()
      : await runAudit(parsed.data.url, baseOpts, parsed.data.business, lang);
    // Logado: a visão do dono tira os avisos que ele silenciou neste site (o histórico guarda o relatório inteiro)
    const accessible = applyFixAccess(report, plan.id, lang);
    const visible = session ? await reportForOwner(billing, session.id, accessible) : accessible;
    await track("audit", { plan: plan.id });
    const headers = {
      "x-plan": plan.id,
      "x-quota-remaining": String(Math.max(0, plan.limits.auditsPerMonth - result.usage.audits)),
    };
    if (supabase && user) {
      // Histórico guarda o relatório completo; a resposta respeita o plano.
      try {
        const siteId = await upsertSite(supabase, user.id, report.url);
        const auditId = await saveAudit(supabase, { userId: user.id, siteId, report, trigger: "manual" });
        return NextResponse.json({ ...visible, saved: { siteId, auditId } }, { headers });
      } catch (err) {
        // Falha ao salvar não deve esconder o relatório que já foi gerado
        console.error("[audit] falha ao salvar no histórico", err);
        return NextResponse.json({ ...visible, saved: null }, { headers });
      }
    }
    return NextResponse.json(visible, { headers });
  } catch (err) {
    await billing.refundAudit(reservation).catch(() => {});
    return auditErrorResponse(err, "audit", lang);
  }
}
