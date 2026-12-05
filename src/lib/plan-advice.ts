/**
 * "Vale a pena assinar para este site?" Resposta honesta, com base no que a auditoria achou.
 * Os planos pagos (a partir do Starter) liberam a correção pronta e os prompts de todos os
 * problemas; o Grátis só mostra a de um problema de baixa gravidade. A assinatura só é
 * recomendada quando há trabalho de verdade para economizar: problema de impacto alto (todo crítico
 * é alto) ou vários de impacto alto ou médio, num site que não seja minúsculo. A conta é feita com problemas e impacto, não com R$ (sem os números
 * do usuário não há valor em reais). Dicas não contam. Site em bom estado ouve que o Grátis basta.
 *
 * O campo se chama `recommendPro` por compatibilidade com relatórios já salvos: hoje significa
 * "recomenda um plano pago".
 */
import { PLANS } from "./billing/plans";
import { formatMoney, localeOf } from "./i18n";
import { computeImpact, countByImpact } from "./loss";
import type { Lang } from "./lang";
import type { AuditReport, PlanAdvice } from "./report-types";

/** Preço mensal do plano mais barato que libera as correções (manter igual a /precos e à home). */
export const UNLOCK_PLAN = PLANS.starter;
export const UNLOCK_PRICE_BRL = UNLOCK_PLAN.priceBRL;

/** Reais em português, dólar (convertido) em inglês. */
const brl = (v: number, lang: Lang = "pt") => formatMoney(v, localeOf(lang));

/**
 * Site com menos páginas analisadas que isto ouve que o Grátis basta: o mesmo "3" que já marca
 * "vários problemas importantes". Com 1 ou 2 páginas, corrigir à mão pela explicação é rápido e
 * R$ 50 por mês não se paga.
 */
export const SMALL_SITE_PAGES = 3;

export function planAdvice(report: Pick<AuditReport, "issues" | "loss"> & { pagesCrawled?: number }, lang: Lang = "pt"): PlanAdvice {
  const en = lang === "en";
  const s = (n: number, one: string, many: string) => (n === 1 ? one : many);
  // Os números saem da mesma contagem do cartão "Problemas por impacto" (countByImpact), para o
  // conselho nunca dizer 8 onde o cartão diz 9.
  // Relatórios antigos não têm impacto: calcula com a mesma regra do servidor, como o Report.tsx
  const problems = report.issues
    .filter((i) => !i.advisory)
    .map((i) => ({ ...i, impact: i.impact ?? computeImpact(i, report.pagesCrawled ?? i.affectedUrls.length) }));
  const { high, medium } = countByImpact(problems);
  const important = high + medium;
  // Só conta páginas que o robô analisou: a lista de URLs de um problema também traz endereços
  // achados em links e sitemaps, e com 1 página analisada o texto dizia "em 5 páginas".
  const affected = new Set(problems.filter((i) => i.impact === "high" || i.impact === "medium").flatMap((i) => i.affectedUrls)).size;
  const pages = report.pagesCrawled ? Math.min(affected, report.pagesCrawled) : affected;
  const small = report.pagesCrawled !== undefined && report.pagesCrawled < SMALL_SITE_PAGES;
  const lossMax = report.loss?.maxBRL ?? 0;
  const lossMin = report.loss?.minBRL ?? 0;

  const reasons: string[] = [];
  if (high)
    reasons.push(
      en
        ? `${high} high-impact ${s(high, "problem", "problems")} on your traffic`
        : `${high} ${s(high, "problema", "problemas")} de impacto alto no tráfego`,
    );
  if (medium)
    reasons.push(
      en
        ? `${medium} medium-impact ${s(medium, "problem", "problems")}`
        : `${medium} ${s(medium, "problema", "problemas")} de impacto médio`,
    );
  if (important)
    reasons.push(
      en
        ? `code to paste and an AI prompt for each, across ${pages} ${s(pages, "page", "pages")}`
        : `código para colar e prompt para IA em cada um, em ${pages} ${s(pages, "página", "páginas")}`,
    );
  // Só existe com os números do próprio usuário (ver loss.ts)
  if (lossMin >= UNLOCK_PRICE_BRL)
    reasons.push(
      en
        ? `with your numbers, an estimated loss of ${brl(lossMin, lang)} to ${brl(lossMax, lang)} a month, more than the plan costs`
        : `com os seus números, perda estimada de ${brl(lossMin)} a ${brl(lossMax)} por mês, acima do preço do plano`,
    );

  // No Grátis as correções ficam trancadas: assinar compensa quando há um problema de impacto alto
  // ou vários importantes, e o site não é pequeno a ponto de a correção à mão ser rápida.
  const recommendPro = !small && (high >= 1 || important >= 3);

  if (recommendPro) {
    return {
      recommendPro,
      headline: en
        ? `For this site, the ${UNLOCK_PLAN.name} plan (${brl(UNLOCK_PRICE_BRL, lang)}/mo) is worth it: ${reasons.join("; ")}. The main gain is the time you save with fixes ready to paste.`
        : `Para este site, o plano ${UNLOCK_PLAN.name} (${brl(UNLOCK_PRICE_BRL)}/mês) compensa: ${reasons.join("; ")}. O ganho principal é o tempo que você economiza com as correções prontas.`,
      reasons,
    };
  }
  const n = important;
  const p = report.pagesCrawled ?? 0;
  return {
    recommendPro,
    headline: en
      ? small && n
        ? `For this site, the Free plan is enough: with ${p} ${s(p, "page", "pages")} analyzed, fixing by hand is quick and each explanation already says what to do. Run another check in a month.`
        : n
          ? `For this site, the Free plan is enough: there ${s(n, "is only 1 important problem", `are only ${n} important problems`)} and each explanation already says what to do. Run another check in a month.`
          : "For this site, the Free plan is enough: we didn't find anything important, just small improvements. Run another check in a month."
      : small && n
        ? `Para este site, o plano Grátis dá conta: com ${p} ${s(p, "página analisada", "páginas analisadas")}, corrigir à mão é rápido e a explicação de cada problema já diz o que fazer. Volte a analisar daqui a um mês.`
        : n
          ? `Para este site, o plano Grátis dá conta: ${s(n, "é só 1 problema importante", `são só ${n} problemas importantes`)} e a explicação de cada um já diz o que fazer. Volte a analisar daqui a um mês.`
          : "Para este site, o plano Grátis dá conta: não encontramos nada importante, só melhorias pequenas. Volte a analisar daqui a um mês.",
    reasons,
  };
}
