import { getBilling } from "@/lib/billing";
import type { FixPlan } from "@/lib/plan-features";

/** Plano da conta, para mostrar só as correções que ele libera. Na dúvida, Grátis. */
export async function planOf(user: { id: string; email?: string }): Promise<FixPlan> {
  if (!user.email) return "free";
  try {
    const billing = getBilling();
    const subject = await billing.resolveSubject(new Request("http://painel.local"), { id: user.id, email: user.email });
    return (await billing.planFor(subject)).plan.id;
  } catch (err) {
    console.error("[painel] não deu para ler o plano", err);
    return "free";
  }
}
