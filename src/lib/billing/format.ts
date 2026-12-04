/**
 * Tempo máximo de rastreamento (PLANS[plan].limits.crawl.budgetMs) em texto curto, igual em todas as telas:
 * 45000 → "45 s", 120000 → "2 min", 270000 → "4 min 30 s". Uma só função para a /precos, a /auditoria,
 * o /bot e os avisos de espera nunca mostrarem números diferentes para o mesmo limite.
 */
export function formatBudget(ms: number): string {
  const total = Math.round(ms / 1000);
  if (total < 60) return `${total} s`;
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return sec ? `${min} min ${sec} s` : `${min} min`;
}
