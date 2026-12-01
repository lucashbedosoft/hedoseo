/**
 * Planos e limites. Fonte única: a API, o webhook e a cota leem daqui.
 * Preços e limites são [SUPOSIÇÃO] da primeira versão (ver docs/DECISIONS.md).
 */

export type PlanId = "free" | "pro" | "agency";
export type PaidPlanId = Exclude<PlanId, "free">;

export interface PlanLimits {
  /** auditorias por mês-calendário (fuso America/Sao_Paulo) */
  auditsPerMonth: number;
  /** páginas rastreadas por auditoria (repassado ao crawler como maxPages) */
  maxPagesPerAudit: number;
  /** domínios diferentes auditados no mês */
  maxSitesPerMonth: number;
  /** relatórios sem a marca Hedoseo (a geração do relatório ainda não existe) */
  whiteLabel: boolean;
  /** profundidade do crawl: quanto tempo e quantas requisições simultâneas o plano ganha */
  crawl: { budgetMs: number; concurrency: number; maxDepth: number; maxLinkChecks: number };
}

export interface Plan {
  id: PlanId;
  name: string;
  /** preço mensal em reais (BRL). 0 = grátis */
  priceBRL: number;
  limits: PlanLimits;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Grátis",
    priceBRL: 0,
    limits: {
      auditsPerMonth: 5,
      maxPagesPerAudit: 25,
      maxSitesPerMonth: 1,
      whiteLabel: false,
      crawl: { budgetMs: 45_000, concurrency: 4, maxDepth: 4, maxLinkChecks: 60 },
    },
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceBRL: 147,
    limits: {
      auditsPerMonth: 200,
      maxPagesPerAudit: 1_000,
      maxSitesPerMonth: 10,
      whiteLabel: false,
      crawl: { budgetMs: 240_000, concurrency: 8, maxDepth: 8, maxLinkChecks: 500 },
    },
  },
  agency: {
    id: "agency",
    name: "Agência",
    priceBRL: 397,
    limits: {
      auditsPerMonth: 1_000,
      maxPagesPerAudit: 2_500,
      maxSitesPerMonth: 50,
      whiteLabel: true,
      crawl: { budgetMs: 270_000, concurrency: 12, maxDepth: 12, maxLinkChecks: 1_500 },
    },
  },
};

export const PAID_PLAN_IDS: PaidPlanId[] = ["pro", "agency"];

/** Dias de acesso que um pagamento Pix avulso libera. */
export const PIX_PERIOD_DAYS = 30;

/** Ordem para escolher o melhor plano quando a conta tem mais de uma assinatura ativa. */
export const PLAN_RANK: Record<PlanId, number> = { free: 0, pro: 1, agency: 2 };

export function isPaidPlan(id: string): id is PaidPlanId {
  return (PAID_PLAN_IDS as string[]).includes(id);
}
