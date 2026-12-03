/**
 * Página do robô (/bot e /en/bot): o endereço que vai no User-Agent do crawler.
 * Os números saem do próprio código (limites dos planos e opções padrão do crawler), para a página
 * nunca prometer um ritmo diferente do que o robô faz. Importar este módulo registra o par de idiomas
 * para o hreflang e o sitemap.
 */
import { PLANS, PAID_PLAN_IDS } from "@/lib/billing/plans";
import { DEFAULT_CRAWL_OPTIONS } from "@/lib/crawler/types";
import { registerTranslation } from "@/lib/i18n";

export const BOT_PATH = { pt: "/bot", en: "/en/bot" } as const;
registerTranslation(BOT_PATH.pt, BOT_PATH.en);

/** Data da última mudança de conteúdo da página (sitemap e "Atualizado em"). */
export const BOT_UPDATED = "2026-12-03";

const paid = PAID_PLAN_IDS.map((id) => PLANS[id].limits);
const maxOf = (xs: number[]) => Math.max(...xs);

export const BOT_FACTS = {
  /** User-Agent completo que o robô envia */
  userAgent: DEFAULT_CRAWL_OPTIONS.userAgent,
  /** o nome que vai no robots.txt (o que vem antes da "/") */
  token: DEFAULT_CRAWL_OPTIONS.userAgent.split("/")[0],
  /** auditoria grátis (sem conta usa as opções padrão; com conta grátis, o limite do plano, que é menor ou igual) */
  freePages: Math.max(DEFAULT_CRAWL_OPTIONS.maxPages, PLANS.free.limits.maxPagesPerAudit),
  freeConcurrency: DEFAULT_CRAWL_OPTIONS.concurrency,
  freeBudgetSeconds: Math.round(DEFAULT_CRAWL_OPTIONS.budgetMs / 1000),
  /** páginas por auditoria em cada plano pago, na ordem Starter, Pro, Agência */
  paidPages: paid.map((l) => l.maxPagesPerAudit),
  maxConcurrency: maxOf(paid.map((l) => l.crawl.concurrency)),
  maxBudgetSeconds: Math.round(maxOf(paid.map((l) => l.crawl.budgetMs)) / 1000),
  timeoutSeconds: Math.round(DEFAULT_CRAWL_OPTIONS.timeoutMs / 1000),
};
