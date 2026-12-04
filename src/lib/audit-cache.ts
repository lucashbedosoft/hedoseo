/**
 * Cache curto, deduplicação de pedidos iguais e limite de rastreamentos simultâneos para a auditoria
 * grátis. Pensado para o pico de um lançamento: dez pessoas auditando o mesmo site rodam um rastreamento só,
 * o mesmo site auditado de novo em poucos minutos sai do cache e, se a instância já está cheia, o visitante
 * recebe um aviso claro (503 com Retry-After) em vez de um erro vazio.
 *
 * Tudo fica em memória da instância (na Vercel cada instância tem a sua), como o limite de requisições.
 */

export class BusyError extends Error {
  constructor(readonly retryAfterSec: number) {
    super("audit_busy");
    this.name = "BusyError";
  }
}

export interface AuditCacheOptions {
  /** quanto tempo um resultado vale */
  ttlMs: number;
  /** quantos resultados guardar */
  maxEntries: number;
  /** rastreamentos novos ao mesmo tempo nesta instância */
  maxConcurrent: number;
  /** o que dizer ao visitante quando a instância está cheia */
  retryAfterSec: number;
}

export const DEFAULT_AUDIT_CACHE: AuditCacheOptions = {
  ttlMs: 10 * 60_000,
  maxEntries: 200,
  maxConcurrent: 6,
  retryAfterSec: 30,
};

export interface CachedResult<T> {
  value: T;
  /** HIT = veio do cache, SHARED = pegou carona num rastreamento em andamento, MISS = rodou agora */
  source: "HIT" | "SHARED" | "MISS";
}

export function createAuditCache<T>(options: Partial<AuditCacheOptions> = {}, now: () => number = Date.now) {
  const o = { ...DEFAULT_AUDIT_CACHE, ...options };
  const done = new Map<string, { value: T; expiresAt: number }>();
  const inflight = new Map<string, Promise<T>>();
  let running = 0;

  const evict = () => {
    const t = now();
    for (const [k, v] of done) if (v.expiresAt <= t) done.delete(k);
    // Map mantém a ordem de inserção: o primeiro é o mais antigo
    while (done.size > o.maxEntries) done.delete(done.keys().next().value as string);
  };

  async function run(key: string, work: () => Promise<T>): Promise<CachedResult<T>> {
    const hit = done.get(key);
    if (hit && hit.expiresAt > now()) {
      // recoloca no fim: o usado há pouco é o último a sair
      done.delete(key);
      done.set(key, hit);
      return { value: hit.value, source: "HIT" };
    }
    const shared = inflight.get(key);
    if (shared) return { value: await shared, source: "SHARED" };

    if (running >= o.maxConcurrent) throw new BusyError(o.retryAfterSec);

    running++;
    const p = work().then(
      (value) => {
        done.set(key, { value, expiresAt: now() + o.ttlMs });
        evict();
        return value;
      },
    );
    inflight.set(key, p);
    try {
      return { value: await p, source: "MISS" };
    } finally {
      inflight.delete(key);
      running--;
    }
  }

  return {
    run,
    /** para os testes e para diagnóstico */
    stats: () => ({ cached: done.size, inflight: inflight.size, running }),
    clear: () => done.clear(),
  };
}

/** Chave estável: o mesmo endereço, limite de páginas e idioma dão o mesmo resultado. */
export function auditCacheKey(url: string, maxPages: number, lang: string): string {
  return `${lang}|${maxPages}|${url.trim().toLowerCase().replace(/\/+$/, "")}`;
}
