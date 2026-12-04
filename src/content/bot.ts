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
  /** auditoria grátis, com ou sem conta: /api/audit/free e /api/audit usam o mesmo PLANS.free */
  freePages: PLANS.free.limits.maxPagesPerAudit,
  freeConcurrency: PLANS.free.limits.crawl.concurrency,
  freeBudgetMs: PLANS.free.limits.crawl.budgetMs,
  /** páginas por auditoria em cada plano pago, na ordem Starter, Pro, Agência */
  paidPages: paid.map((l) => l.maxPagesPerAudit),
  maxConcurrency: maxOf(paid.map((l) => l.crawl.concurrency)),
  maxBudgetMs: maxOf(paid.map((l) => l.crawl.budgetMs)),
  timeoutSeconds: Math.round(DEFAULT_CRAWL_OPTIONS.timeoutMs / 1000),
};
