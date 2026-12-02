/**
 * "Vale a pena assinar para este site?" Resposta honesta, com base no que a auditoria achou.
 * Os planos pagos (a partir do Starter) liberam a correção pronta e os prompts de todos os
 * problemas; o Grátis só mostra a de um problema de baixa gravidade. A assinatura só é
 * recomendada quando há trabalho de verdade para economizar ou dinheiro em jogo; site em bom
 * estado ouve que o Grátis basta.
 *
 * O campo se chama `recommendPro` por compatibilidade com relatórios já salvos: hoje significa
 * "recomenda um plano pago".
 */
import { PLANS } from "./billing/plans";
import type { AuditReport, PlanAdvice } from "./report-types";

/** Preço mensal do plano mais barato que libera as correções (manter igual a /precos e à home). */
export const UNLOCK_PLAN = PLANS.starter;
export const UNLOCK_PRICE_BRL = UNLOCK_PLAN.priceBRL;

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function planAdvice(report: Pick<AuditReport, "issues" | "loss">): PlanAdvice {
  const withFix = report.issues.filter((i) => i.fix);
  const serious = withFix.filter((i) => i.severity !== "notice");
  const critical = withFix.filter((i) => i.severity === "critical").length;
  const pages = new Set(serious.flatMap((i) => i.affectedUrls)).size;
  const lossMax = report.loss?.maxBRL ?? 0;
  const lossMin = report.loss?.minBRL ?? 0;

  const reasons: string[] = [];
  if (critical) reasons.push(`${critical} problema(s) crítico(s) com correção pronta`);
  if (serious.length) reasons.push(`${serious.length} problemas importantes com código para colar e prompt para IA, em ${pages} página(s)`);
  if (lossMin >= UNLOCK_PRICE_BRL) reasons.push(`perda estimada de ${brl(lossMin)} a ${brl(lossMax)} por mês, acima do preço do plano`);

  // No Grátis as correções dos problemas críticos e importantes ficam trancadas:
  // assinar compensa quando há um crítico, vários importantes ou perda acima do preço.
  const recommendPro = critical >= 1 || serious.length >= 3 || (lossMin >= UNLOCK_PRICE_BRL && serious.length >= 2);

  if (recommendPro) {
    return {
      recommendPro,
      headline: `Para este site, o plano ${UNLOCK_PLAN.name} (${brl(UNLOCK_PRICE_BRL)}/mês) compensa: ${reasons.join("; ")}.${lossMin < UNLOCK_PRICE_BRL ? " A perda estimada não passa com certeza do preço do plano, então o ganho maior é o tempo que você economiza." : ""}`,
      reasons,
    };
  }
  return {
    recommendPro,
    headline: serious.length
      ? `Para este site, o plano Grátis dá conta: são poucos problemas importantes (${serious.length}) e a explicação de cada um já diz o que fazer. Volte a analisar daqui a um mês.`
      : "Para este site, o plano Grátis dá conta: não encontramos nada importante, só melhorias pequenas. Volte a analisar daqui a um mês.",
    reasons,
  };
}
