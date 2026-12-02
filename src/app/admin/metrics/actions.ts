"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { addCost, deleteCost } from "@/lib/metrics/load";

const CostForm = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  kind: z.enum(["api", "infra", "marketing", "other"]),
  label: z.string().trim().min(1).max(120),
  // aceita "1.234,56", "1234,56" e "1234.56"
  amount: z
    .string()
    .trim()
    .transform((s) => Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s))
    .pipe(z.number().finite().min(0).max(10_000_000)),
});

export async function addCostAction(form: FormData) {
  await requireAdmin();
  const parsed = CostForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const { month, kind, label, amount } = parsed.data;
  await addCost({ month, kind, label, amountBRL: Math.round(amount * 100) / 100 });
  revalidatePath("/admin/metrics");
}

export async function deleteCostAction(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  if (id) await deleteCost(id);
  revalidatePath("/admin/metrics");
}
