/**
 * "Vale a pena assinar o Pro para este site?" Resposta honesta, com base no que a auditoria achou.
 * O Pro (R$ 147/mês) libera a correção pronta e os prompts de todos os problemas. Ele só é
 * recomendado quando há trabalho de verdade para economizar ou dinheiro em jogo; site em
 * bom estado ouve que o Grátis basta.
 */
import { intlLocale, type Lang } from "./lang";
import type { AuditReport, PlanAdvice } from "./report-types";

/** Preço do Pro por mês (manter igual a /precos e à home). */
export const PRO_PRICE_BRL = 147;

const brl = (v: number, lang: Lang = "pt") =>
  v.toLocaleString(intlLocale(lang), { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function planAdvice(report: Pick<AuditReport, "issues" | "loss">, lang: Lang = "pt"): PlanAdvice {
  const withFix = report.issues.filter((i) => i.fix);
  const serious = withFix.filter((i) => i.severity !== "notice");
  const critical = withFix.filter((i) => i.severity === "critical").length;
  const pages = new Set(serious.flatMap((i) => i.affectedUrls)).size;
  const lossMax = report.loss?.maxBRL ?? 0;
  const lossMin = report.loss?.minBRL ?? 0;
  const en = lang === "en";
  const s = (n: number, one: string, many: string) => (n === 1 ? one : many);

  const reasons: string[] = [];
  if (critical)
    reasons.push(en ? `${critical} critical ${s(critical, "problem", "problems")} with a ready-made fix` : `${critical} problema(s) crítico(s) com correção pronta`);
  if (serious.length)
    reasons.push(
      en
        ? `${serious.length} important ${s(serious.length, "problem", "problems")} with code to paste and an AI prompt, across ${pages} ${s(pages, "page", "pages")}`
        : `${serious.length} problemas importantes com código para colar e prompt para IA, em ${pages} página(s)`,
    );
  if (lossMin >= PRO_PRICE_BRL)
    reasons.push(
      en
        ? `estimated loss of ${brl(lossMin, lang)} to ${brl(lossMax, lang)} a month, more than the plan costs`
        : `perda estimada de ${brl(lossMin)} a ${brl(lossMax)} por mês, acima do preço do plano`,
    );

  // O Grátis já mostra a correção do problema mais importante: o Pro só compensa se sobrar trabalho.
  const recommendPro = critical >= 2 || serious.length >= 5 || (lossMin >= PRO_PRICE_BRL && serious.length >= 3);

  if (recommendPro) {
    return {
      recommendPro,
      headline: en
        ? `For this site, Pro is worth it: ${reasons.join("; ")}.${lossMin < PRO_PRICE_BRL ? " The estimated loss isn't clearly higher than the plan's price, so the bigger win is the time you save." : ""}`
        : `Para este site, o Pro compensa: ${reasons.join("; ")}.${lossMin < PRO_PRICE_BRL ? " A perda estimada não passa com certeza do preço do plano, então o ganho maior é o tempo que você economiza." : ""}`,
      reasons,
    };
  }
  return {
    recommendPro,
    headline: en
      ? serious.length
        ? `For this site, the Free plan is enough: there are only a few important problems (${serious.length}) and the most serious one already comes with the full fix. Run another check in a month.`
        : "For this site, the Free plan is enough: we didn't find anything important, just small improvements. Run another check in a month."
      : serious.length
        ? `Para este site, o plano Grátis dá conta: são poucos problemas importantes (${serious.length}) e o mais grave já vem com a correção completa. Volte a analisar daqui a um mês.`
        : "Para este site, o plano Grátis dá conta: não encontramos nada importante, só melhorias pequenas. Volte a analisar daqui a um mês.",
    reasons,
  };
}
