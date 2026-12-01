/**
 * Limite de requisições por chave (ex.: IP) em janela fixa, guardado em memória.
 * [SUPOSIÇÃO] Na Vercel cada instância tem a própria memória, então o limite é aproximado.
 * Quando houver banco/Redis (ex.: Upstash), trocar o Map por ele mantendo a mesma interface.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return function check(key: string, now = Date.now()) {
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count++;
    const allowed = entry.count <= limit;
    return { allowed, retryAfterSec: allowed ? 0 : Math.ceil((entry.resetAt - now) / 1000) };
  };
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "desconhecido";
}
