import type { CrawlResult, PageData } from "../crawler/types";
import type { L, Lang } from "../lang";
import type { Category, Issue, Severity } from "../report-types";
import { CHECK_EN } from "./en";

export interface CheckContext {
  crawl: CrawlResult;
  /** páginas HTML com resposta 2xx: onde fazem sentido os checks de conteúdo */
  htmlPages: PageData[];
  /** idioma do relatório (padrão: português) */
  lang?: Lang;
}

/** O que um check encontrou. URLs vazias = nenhum problema. */
export interface CheckFinding {
  affectedUrls: string[];
  /**
   * Substitui a descrição padrão quando o detalhe depende dos dados.
   * Use `{ pt, en }` para sair nos dois idiomas; uma string só vale para o português.
   */
  description?: string | L;
  /** Gravidade menor que a do check quando os dados mostram um caso mais brando (ex.: HSTS já protege). */
  severity?: Severity;
  /** Vira dica (sem peso na nota) quando os dados mostram que o caso não atrapalha. */
  advisory?: boolean;
}

/**
 * Um check = um tipo de problema. Para adicionar um novo:
 * 1. crie (ou edite) um arquivo em src/lib/checks/
 * 2. exporte com defineCheck(...)
 * 3. registre em src/lib/checks/index.ts
 */
export interface Check {
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  description: string;
  recommendation: string;
  /**
   * Versão do motor em que o check entrou (padrão 1). Serve para o histórico não tratar
   * como "problema novo" algo que só passou a ser verificado agora.
   */
  since?: number;
  /**
   * Dica, não problema: boa prática sem efeito comprovado no ranking (ex.: llms.txt). Sai no
   * relatório como sugestão, sem tirar pontos nem entrar na perda estimada.
   */
  advisory?: boolean;
  run(ctx: CheckContext): CheckFinding | Promise<CheckFinding>;
}

/** Versão atual do conjunto de checks. Suba quando adicionar checks em lote. */
export const ENGINE_VERSION = 5;

export function defineCheck(check: Check): Check {
  return check;
}

export function toIssue(check: Check, finding: CheckFinding, lang: Lang = "pt"): Issue | null {
  if (!finding.affectedUrls.length) return null;
  const en = lang === "en" ? CHECK_EN[check.id] : undefined;
  const d = finding.description;
  const dynamic = d === undefined ? undefined : typeof d === "string" ? (lang === "pt" ? d : undefined) : d[lang];
  return {
    id: check.id,
    category: check.category,
    severity: finding.severity ?? check.severity,
    title: en?.title ?? check.title,
    description: dynamic ?? en?.description ?? check.description,
    affectedUrls: [...new Set(finding.affectedUrls)],
    recommendation: en?.recommendation ?? check.recommendation,
    ...((finding.advisory ?? check.advisory) && { advisory: true }),
  };
}

/** Atalho: URLs das páginas HTML que satisfazem o predicado. */
export function pagesWhere(ctx: CheckContext, pred: (p: PageData) => boolean): CheckFinding {
  return { affectedUrls: ctx.htmlPages.filter(pred).map((p) => p.url) };
}

/** A página inicial rastreada (profundidade 0), se respondeu 2xx com HTML. */
export function homePage(ctx: CheckContext): PageData | undefined {
  return ctx.htmlPages.find((p) => p.depth === 0) ?? ctx.htmlPages[0];
}

/** Só a home, se o predicado valer. */
export function homeIf(ctx: CheckContext, pred: (p: PageData) => boolean): CheckFinding {
  const home = homePage(ctx);
  return { affectedUrls: home && pred(home) ? [home.url] : [] };
}

/** Defaults dos checks da ampliação v2. */
export function v2(check: Omit<Check, "since">): Check {
  return { ...check, since: 2 };
}

const NOINDEX = /noindex|none/i;
export const isNoindexPage = (p: PageData) => (!!p.metaRobots && NOINDEX.test(p.metaRobots)) || (!!p.xRobotsTag && NOINDEX.test(p.xRobotsTag));

/** Página indexável: 2xx, sem noindex e canonical para ela mesma (ou sem canonical). */
export const isIndexable = (p: PageData) => !isNoindexPage(p) && (!p.canonical || p.canonical === p.url);

/** Profundidade real em cliques a partir da home (BFS nos links entre páginas rastreadas). */
export function clickDepths(ctx: CheckContext): Map<string, number> {
  const pages = new Map(ctx.crawl.pages.map((p) => [p.url, p]));
  for (const p of ctx.crawl.pages) pages.set(p.fetch.url, p);
  const home = ctx.crawl.pages.find((p) => p.depth === 0);
  const depth = new Map<string, number>();
  if (!home) return depth;
  depth.set(home.url, 0);
  const queue = [home];
  while (queue.length) {
    const cur = queue.shift()!;
    const d = depth.get(cur.url)!;
    for (const l of cur.links) {
      if (!l.internal) continue;
      const target = pages.get(l.url);
      if (!target || depth.has(target.url)) continue;
      depth.set(target.url, d + 1);
      queue.push(target);
    }
  }
  return depth;
}

/** Links internos que cada página recebe de OUTRAS páginas rastreadas. */
export function inlinkCounts(ctx: CheckContext): Map<string, number> {
  const crawled = new Map<string, string>();
  for (const p of ctx.crawl.pages) {
    crawled.set(p.url, p.url);
    crawled.set(p.fetch.url, p.url);
  }
  const counts = new Map<string, Set<string>>();
  for (const p of ctx.htmlPages) {
    for (const l of p.links) {
      const t = crawled.get(l.url);
      if (!t || t === p.url) continue;
      if (!counts.has(t)) counts.set(t, new Set());
      counts.get(t)!.add(p.url);
    }
  }
  return new Map([...counts].map(([k, v]) => [k, v.size]));
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
