import { NextResponse } from "next/server";
import { z } from "zod";
import { runAudit } from "@/lib/audit";
import { normalizeInputUrl } from "@/lib/crawler/url";
import { applyFixAccess, type FixPlan } from "@/lib/plan-features";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Vercel: o crawl tem orçamento de 45s; damos folga para os checks. */
export const maxDuration = 60;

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

/**
 * Plano de quem pediu a auditoria. Enquanto o módulo de assinatura não está nesta branch,
 * todo mundo é tratado como Grátis; quando ele entrar, troque por `plan.id`.
 */
const CURRENT_PLAN: FixPlan = "free";

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Envie { url: string, business?: { monthlyVisits, conversionRate, averageTicketBRL } } no corpo da requisição" },
      { status: 400 },
    );
  }
  try {
    normalizeInputUrl(parsed.data.url);
  } catch {
    return NextResponse.json({ error: "URL inválida" }, { status: 400 });
  }
  try {
    const report = await runAudit(parsed.data.url, {}, parsed.data.business);
    return NextResponse.json(applyFixAccess(report, CURRENT_PLAN));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    const status = /não permitido|rede privada|Não foi possível acessar/.test(message) ? 422 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
