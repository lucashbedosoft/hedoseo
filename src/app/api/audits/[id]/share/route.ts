import { NextResponse } from "next/server";
import { generateShareToken, publicReportPath } from "@/lib/history/share";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/server";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { data: owned, error: readErr } = await supabase
    .from("audits")
    .select("id, share_token")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (readErr || !owned) {
    return NextResponse.json({ error: "Auditoria não encontrada" }, { status: 404 });
  }

  const token = (owned.share_token as string | null) ?? generateShareToken();
  if (!owned.share_token) {
    const admin = createSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Configuração do servidor incompleta" }, { status: 500 });
    }
    const { error: updErr } = await admin
      .from("audits")
      .update({ share_token: token, shared_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);
    if (updErr) {
      return NextResponse.json({ error: "Falha ao gerar link público" }, { status: 500 });
    }
  }

  return NextResponse.json({
    token,
    ptPath: publicReportPath(token, "pt"),
    enPath: publicReportPath(token, "en"),
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { data: owned } = await supabase
    .from("audits")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!owned) {
    return NextResponse.json({ error: "Auditoria não encontrada" }, { status: 404 });
  }

  const admin = createSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Configuração do servidor incompleta" }, { status: 500 });
  }
  const { error } = await admin
    .from("audits")
    .update({ share_token: null, shared_at: null })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: "Falha ao desativar link" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
