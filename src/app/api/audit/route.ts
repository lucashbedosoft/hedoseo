import { NextResponse } from "next/server";
import { z } from "zod";
import { runAudit } from "@/lib/audit";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { normalizeInputUrl } from "@/lib/crawler/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/**
 * Vercel: o orçamento do crawl depende do plano (45 s no Grátis, até 270 s no Agência);
 * damos folga para os checks. 300 s exige Fluid Compute (padrão em projetos novos).
 */
export const maxDuration = 300;

const Body = z.object({ url: z.string().min(1).max(2048) });

const QUOTA_MESSAGES = {
  audits: "Você usou todas as auditorias do seu plano neste mês.",
  sites: "Seu plano não permite auditar mais sites diferentes neste mês.",
} as const;

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Envie { url: string } no corpo da requisição" }, { status: 400 });
  }
  let target: URL;
  try {
    target = normalizeInputUrl(parsed.data.url);
  } catch {
    return NextResponse.json({ error: "URL inválida" }, { status: 400 });
  }

  // Cota por plano: reserva antes de rodar, devolve se a auditoria falhar.
  const billing = getBilling();
  let reservation: Awaited<ReturnType<typeof billing.reserveAudit>>;
  try {
    reservation = await billing.reserveAudit(await billing.resolveSubject(req), target);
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
    const report = await runAudit(parsed.data.url, { maxPages: plan.limits.maxPagesPerAudit, ...plan.limits.crawl });
    return NextResponse.json(report, {
      headers: {
        "x-plan": plan.id,
        "x-quota-remaining": String(Math.max(0, plan.limits.auditsPerMonth - result.usage.audits)),
      },
    });
  } catch (err) {
    await billing.refundAudit(reservation).catch(() => {});
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    const status = /não permitido|rede privada|Não foi possível acessar/.test(message) ? 422 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
