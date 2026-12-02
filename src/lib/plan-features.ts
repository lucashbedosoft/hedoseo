/**
 * O que cada plano vê do "Conserta pra mim".
 * Planos pagos (Starter, Pro e Agência): todas as correções e prompts.
 * Grátis: só uma amostra, a correção completa de UM problema de baixa gravidade ("melhoria").
 * As correções dos problemas críticos e importantes ficam trancadas, com convite para assinar.
 * A perda em R$ aparece para todos: é ela que mostra por que vale assinar.
 *
 * Usa o mesmo PlanId do módulo de assinatura.
 */
import type { PlanId } from "./billing/plans";
import type { Lang } from "./lang";
import type { AuditReport } from "./report-types";

export type FixPlan = PlanId;

/** Quantas correções completas o plano Grátis mostra (sempre de gravidade baixa). */
export const FREE_UNLOCKED_FIXES = 1;

export const LOCKED_FIX_MESSAGE =
  "A correção pronta deste problema, com o código para colar e os prompts para IA, está nos planos pagos, a partir do Starter.";

export const LOCKED_FIX_MESSAGE_EN =
  "The ready-made fix for this issue, with the code to paste and the AI prompts, is included in the paid plans, starting with Starter.";

export function applyFixAccess(report: AuditReport, plan: FixPlan, lang: Lang = report.lang ?? "pt"): AuditReport {
  if (plan !== "free") return report;
  let unlocked = 0;
  return {
    ...report,
    issues: report.issues.map((issue) => {
      if (!issue.fix) return issue;
      if (issue.severity === "notice" && unlocked < FREE_UNLOCKED_FIXES) {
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
