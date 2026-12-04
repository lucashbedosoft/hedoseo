import { NextResponse } from "next/server";
import { planOf } from "@/components/dashboard/plan";
import { getBilling } from "@/lib/billing";
import { reportForOwner } from "@/lib/billing/muted-site";
import { PLANS } from "@/lib/billing/plans";
import { reportToCsv } from "@/lib/export/csv";
import type { AuditRow } from "@/lib/history/save";
import { langOf } from "@/lib/lang";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MSG = {
  pt: { auth: "Faça login para exportar", notFound: "Auditoria não encontrada", plan: "A exportação em CSV faz parte dos planos pagos" },
  en: { auth: "Sign in to export", notFound: "Audit not found", plan: "CSV export is part of the paid plans" },
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Baixa os problemas de uma auditoria em CSV (uma linha por problema e URL). Só o dono, só planos pagos. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const lang = langOf(new URL(req.url).searchParams.get("lang"));
  const m = MSG[lang];
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) return NextResponse.json({ error: m.auth }, { status: 401 });
  if (!UUID.test(id)) return NextResponse.json({ error: m.notFound }, { status: 404 });

  // user_id na consulta além do RLS: o dono é checado aqui também
  const { data: audit } = await supabase
    .from("audits")
    .select("id, user_id, report, created_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle<Pick<AuditRow, "id" | "user_id" | "report" | "created_at">>();
  if (!audit || audit.user_id !== user.id) return NextResponse.json({ error: m.notFound }, { status: 404 });

  const plan = await planOf(user);
  if (!PLANS[plan].limits.csvExport) return NextResponse.json({ error: m.plan, upgrade: true }, { status: 403 });

  const report = await reportForOwner(getBilling(), user.id, audit.report);
  let host = "site";
  try {
    host = new URL(report.url).hostname.replace(/^www\./, "").replace(/[^a-z0-9.-]/gi, "-");
  } catch {
    // mantém "site"
  }
  const day = new Date(audit.created_at).toISOString().slice(0, 10);
  return new NextResponse(reportToCsv(report, lang), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="hedoseo-${host}-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
}
