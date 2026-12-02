import { NextResponse } from "next/server";
import { z } from "zod";
import { runAudit } from "@/lib/audit";
import { auditErrorResponse } from "@/lib/audit-errors";
import { track } from "@/lib/events";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { normalizeInputUrl } from "@/lib/crawler/url";
import { saveAudit, upsertSite } from "@/lib/history/save";
import { getCurrentUser } from "@/lib/supabase/server";
import { applyFixAccess } from "@/lib/plan-features";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/**
 * Vercel: o orçamento do crawl depende do plano (45 s no Grátis, até 270 s no Agência);
 * damos folga para os checks. 300 s exige Fluid Compute (padrão em projetos novos).
 */
export const maxDuration = 300;

const Body = z.object({
  url: z.string().min(1).max(2048),
  /** números do negócio para a conta de perda em R$ (todos opcionais) */
  business: z
    .object({
      monthlyVisits: z.number().int().min(0).max(1e9).optional(),
      conversionRate: z.number().min(0).max(1).optional(),
      averageTicketBRL: z.number().min(0).max(1e7).optional(),
    })
    .optional(),
});

const QUOTA_MESSAGES = {
  audits: "Você usou todas as auditorias do seu plano neste mês.",
  sites: "Seu plano não permite auditar mais sites diferentes neste mês.",
} as const;

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Envie { url: string, business?: { monthlyVisits, conversionRate, averageTicketBRL } } no corpo da requisição" },
      { status: 400 },
    );
  }
  let target: URL;
  try {
    target = normalizeInputUrl(parsed.data.url);
  } catch {
    return NextResponse.json({ error: "URL inválida" }, { status: 400 });
  }

  // Cota por plano: reserva antes de rodar, devolve se a auditoria falhar.
  // Usuário logado: a cota é da conta dele e a auditoria vai para o histórico.
  const { supabase, user } = await getCurrentUser();
  const session = user?.email ? { id: user.id, email: user.email } : null;

  const billing = getBilling();
  let reservation: Awaited<ReturnType<typeof billing.reserveAudit>>;
  try {
    reservation = await billing.reserveAudit(await billing.resolveSubject(req, session), target);
  } catch (err) {
    return billingErrorResponse(err);
  }
  const { plan, result } = reservation;
  if (!result.ok) {
    return NextResponse.json(
      {
        error: QUOTA_MESSAGES[result.reason],
        code: result.reason === "audits" ? "quota_audits" : "quota_sites",
        plan: plan.id,
        limits: plan.limits,
        usage: { audits: result.usage.audits, sites: result.usage.domains.length },
        upgradeUrl: "/precos",
      },
      { status: 402 },
    );
  }

  try {
    const started = Date.now();
    const report = await runAudit(
      parsed.data.url,
      { maxPages: plan.limits.maxPagesPerAudit, ...plan.limits.crawl },
      parsed.data.business,
    );
    const visible = applyFixAccess(report, plan.id);
    await track("audit_run", {
      accountId: session?.id ?? null,
      host: target.hostname,
      props: { trigger: "manual", plan: plan.id, pages: report.pagesCrawled, ms: Date.now() - started, score: report.score },
    });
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
    return auditErrorResponse(err, "audit");
  }
}
