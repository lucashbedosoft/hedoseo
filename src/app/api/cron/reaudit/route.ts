import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing";
import { runReauditBatch } from "@/lib/history/reaudit";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Vercel (fluid compute) permite até 300s. */
export const maxDuration = 300;

/**
 * Reauditoria semanal (Pro). Chamado pelo Vercel Cron (vercel.json) uma vez por dia;
 * cada execução reaudita os sites de contas pagantes cuja última auditoria tem 7+ dias.
 * O Vercel manda "Authorization: Bearer $CRON_SECRET".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;
  // Monitoramento semanal é do Pro: só contas com plano pago vigente entram na fila.
  const payingUserIds = await getBilling().payingAccountIds();
  const results = await runReauditBatch(createSupabaseAdmin(), {
    appUrl,
    maxSites: 40,
    concurrency: 4,
    budgetMs: 270_000,
    payingUserIds,
    // Mais páginas que o padrão (30), no mesmo orçamento de 45 s por site, para caber vários sites em 300 s.
    crawl: { maxPages: 200, budgetMs: 45_000, concurrency: 8, maxDepth: 6, maxLinkChecks: 200 },
  });
  return NextResponse.json({
    payingAccounts: payingUserIds.length,
    processed: results.length,
    failed: results.filter((r) => !r.ok).length,
    alerted: results.filter((r) => r.alerted).length,
    results,
  });
}
