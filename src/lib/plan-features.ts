/**
 * O que cada plano vê do "Conserta pra mim".
 * Pro e Agência: todas as correções e prompts. Grátis: a correção completa do problema
 * mais importante (para provar o valor) e as demais trancadas, com convite para o Pro.
 * A perda em R$ aparece para todos: é ela que mostra por que vale assinar.
 *
 * Usa o mesmo PlanId do módulo de assinatura ("free" | "pro" | "agency").
 */
import type { Lang } from "./lang";
import type { AuditReport } from "./report-types";

export type FixPlan = "free" | "pro" | "agency";

/** [SUPOSIÇÃO] Quantas correções completas o plano Grátis mostra. */
export const FREE_UNLOCKED_FIXES = 1;

export const LOCKED_FIX_MESSAGE =
  "A correção pronta deste problema, com o código para colar e os prompts para IA, está no plano Pro.";
export const LOCKED_FIX_MESSAGE_EN =
  "The ready-made fix for this issue, with the code to paste and the AI prompts, is included in the Pro plan.";

export function applyFixAccess(report: AuditReport, plan: FixPlan, lang: Lang = report.lang ?? "pt"): AuditReport {
  if (plan !== "free") return report;
  let unlocked = 0;
  return {
    ...report,
    issues: report.issues.map((issue) => {
      if (!issue.fix) return issue;
      if (unlocked < FREE_UNLOCKED_FIXES) {
        unlocked++;
        return issue;
      }
      return {
        ...issue,
        fix: { howTo: lang === "en" ? LOCKED_FIX_MESSAGE_EN : LOCKED_FIX_MESSAGE, items: [], moreItems: issue.fix.items.length + issue.fix.moreItems, prompts: [], locked: true },
      };
    }),
  };
}
