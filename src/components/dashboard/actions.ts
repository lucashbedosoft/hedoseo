"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/supabase/server";

// RLS garante que o usuário só altera os próprios sites; o filtro por user_id é redundância.
async function updateSite(siteId: string, patch: Record<string, boolean>) {
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) throw new Error("Não autenticado");
  const { error } = await supabase.from("sites").update(patch).eq("id", siteId).eq("user_id", user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/painel", "layout");
  revalidatePath("/en/dashboard", "layout");
}

export async function setWeekly(siteId: string, enabled: boolean) {
  await updateSite(siteId, { weekly_enabled: enabled });
}

export async function setEmailAlerts(siteId: string, enabled: boolean) {
  await updateSite(siteId, { email_alerts: enabled });
}

export async function deleteSite(siteId: string) {
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) throw new Error("Não autenticado");
  const { error } = await supabase.from("sites").delete().eq("id", siteId).eq("user_id", user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/painel", "layout");
  revalidatePath("/en/dashboard", "layout");
}
