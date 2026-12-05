import { NextResponse } from "next/server";
import { runReauditBatch } from "@/lib/history/reaudit";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { isCronAuthorized } from "@/lib/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Vercel (fluid compute) permite até 300s. */
export const maxDuration = 300;

/**
 * Reauditoria semanal. Chamado pelo Vercel Cron (vercel.json) uma vez por dia;
 * cada execução reaudita os sites de assinantes (planos pagos) cuja última auditoria tem 7+ dias.
 * O Vercel manda "Authorization: Bearer $CRON_SECRET".
 */
export async function GET(req: Request) {
  if (!isCronAuthorized(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL ?? new URL(req.url).origin;
  const results = await runReauditBatch(createSupabaseAdmin(), {
    appUrl,
    // 8 em paralelo (quase tudo é espera de rede): com 50 s por site e início até 220 s, cabem ~40 por dia
    maxSites: 80,
    concurrency: 8,
    budgetMs: 270_000,
  });
  return NextResponse.json({
    processed: results.length,
    failed: results.filter((r) => !r.ok).length,
    alerted: results.filter((r) => r.alerted).length,
    results,
  });
}
