/**
 * "Vale a pena assinar para este site?" Resposta honesta, com base no que a auditoria achou.
 * Os planos pagos (a partir do Starter) liberam a correção pronta e os prompts de todos os
 * problemas; o Grátis só mostra a de um problema de baixa gravidade. A assinatura só é
 * recomendada quando há trabalho de verdade para economizar: problema crítico, problema de impacto
 * alto ou vários importantes. A conta é feita com problemas e impacto, não com R$ (sem os números
 * do usuário não há valor em reais). Dicas não contam. Site em bom estado ouve que o Grátis basta.
 *
 * O campo se chama `recommendPro` por compatibilidade com relatórios já salvos: hoje significa
 * "recomenda um plano pago".
 */
import { PLANS } from "./billing/plans";
import { formatMoney, localeOf } from "./i18n";
import type { Lang } from "./lang";
import type { AuditReport, PlanAdvice } from "./report-types";

/** Preço mensal do plano mais barato que libera as correções (manter igual a /precos e à home). */
export const UNLOCK_PLAN = PLANS.starter;
export const UNLOCK_PRICE_BRL = UNLOCK_PLAN.priceBRL;

/** Reais em português, dólar (convertido) em inglês. */
const brl = (v: number, lang: Lang = "pt") => formatMoney(v, localeOf(lang));

export function planAdvice(report: Pick<AuditReport, "issues" | "loss"> & { pagesCrawled?: number }, lang: Lang = "pt"): PlanAdvice {
  const en = lang === "en";
  const s = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const withFix = report.issues.filter((i) => i.fix && !i.advisory);
  const serious = withFix.filter((i) => i.severity !== "notice");
  const critical = withFix.filter((i) => i.severity === "critical").length;
  const high = withFix.filter((i) => i.impact === "high").length;
  // Só conta páginas que o robô analisou: a lista de URLs de um problema também traz endereços
  // achados em links e sitemaps, e com 1 página analisada o texto dizia "em 5 páginas".
  const affected = new Set(serious.flatMap((i) => i.affectedUrls)).size;
  const pages = report.pagesCrawled ? Math.min(affected, report.pagesCrawled) : affected;
  const lossMax = report.loss?.maxBRL ?? 0;
  const lossMin = report.loss?.minBRL ?? 0;

  const reasons: string[] = [];
  if (critical)
    reasons.push(
      en
        ? `${critical} critical ${s(critical, "problem", "problems")} with a ready-made fix`
        : `${critical} ${s(critical, "problema crítico", "problemas críticos")} com correção pronta`,
    );
  if (high)
    reasons.push(
      en
        ? `${high} high-impact ${s(high, "problem", "problems")} on your traffic`
        : `${high} ${s(high, "problema", "problemas")} de impacto alto no tráfego`,
    );
  if (serious.length)
    reasons.push(
      en
        ? `${serious.length} important ${s(serious.length, "problem", "problems")} with code to paste and an AI prompt, across ${pages} ${s(pages, "page", "pages")}`
        : `${serious.length} ${s(serious.length, "problema importante", "problemas importantes")} com código para colar e prompt para IA, em ${pages} ${s(pages, "página", "páginas")}`,
    );
  // Só existe com os números do próprio usuário (ver loss.ts)
  if (lossMin >= UNLOCK_PRICE_BRL)
    reasons.push(
      en
        ? `with your numbers, an estimated loss of ${brl(lossMin, lang)} to ${brl(lossMax, lang)} a month, more than the plan costs`
        : `com os seus números, perda estimada de ${brl(lossMin)} a ${brl(lossMax)} por mês, acima do preço do plano`,
    );

  // No Grátis as correções dos problemas críticos e importantes ficam trancadas:
  // assinar compensa quando há um crítico, um de impacto alto ou vários importantes.
  const recommendPro = critical >= 1 || high >= 1 || serious.length >= 3;

  if (recommendPro) {
    return {
      recommendPro,
      headline: en
        ? `For this site, the ${UNLOCK_PLAN.name} plan (${brl(UNLOCK_PRICE_BRL, lang)}/mo) is worth it: ${reasons.join("; ")}. The main gain is the time you save with fixes ready to paste.`
        : `Para este site, o plano ${UNLOCK_PLAN.name} (${brl(UNLOCK_PRICE_BRL)}/mês) compensa: ${reasons.join("; ")}. O ganho principal é o tempo que você economiza com as correções prontas.`,
      reasons,
    };
  }
  const n = serious.length;
  return {
    recommendPro,
    headline: en
      ? n
        ? `For this site, the Free plan is enough: there ${s(n, "is only 1 important problem", `are only ${n} important problems`)} and each explanation already says what to do. Run another check in a month.`
        : "For this site, the Free plan is enough: we didn't find anything important, just small improvements. Run another check in a month."
      : n
        ? `Para este site, o plano Grátis dá conta: ${s(n, "é só 1 problema importante", `são só ${n} problemas importantes`)} e a explicação de cada um já diz o que fazer. Volte a analisar daqui a um mês.`
        : "Para este site, o plano Grátis dá conta: não encontramos nada importante, só melhorias pequenas. Volte a analisar daqui a um mês.",
    reasons,
  };
}
