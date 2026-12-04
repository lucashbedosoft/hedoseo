import { describe, expect, it } from "vitest";
import { auditCacheKey, BusyError, createAuditCache } from "@/lib/audit-cache";

const gate = () => {
  let release!: () => void;
  const p = new Promise<void>((r) => (release = r));
  return { p, release };
};

describe("audit-cache", () => {
  it("o segundo pedido igual sai do cache sem rodar de novo", async () => {
    const c = createAuditCache<number>();
    let runs = 0;
    const work = async () => ++runs;
    expect((await c.run("a", work)).source).toBe("MISS");
    const again = await c.run("a", work);
    expect(again).toEqual({ value: 1, source: "HIT" });
    expect(runs).toBe(1);
  });

  it("o resultado vence depois do prazo", async () => {
    let t = 0;
    const c = createAuditCache<number>({ ttlMs: 1000 }, () => t);
    let runs = 0;
    await c.run("a", async () => ++runs);
    t = 1001;
    expect((await c.run("a", async () => ++runs)).source).toBe("MISS");
    expect(runs).toBe(2);
  });

  it("pedidos iguais ao mesmo tempo dividem um rastreamento só", async () => {
    const c = createAuditCache<string>();
    const g = gate();
    let runs = 0;
    const work = async () => {
      runs++;
      await g.p;
      return "ok";
    };
    const first = c.run("a", work);
    const second = c.run("a", work);
    g.release();
    const [r1, r2] = await Promise.all([first, second]);
    expect(runs).toBe(1);
    expect([r1.source, r2.source].sort()).toEqual(["MISS", "SHARED"]);
  });

  it("instância cheia recusa rastreamento novo com BusyError, mas atende o que já está no cache", async () => {
    const c = createAuditCache<string>({ maxConcurrent: 1, retryAfterSec: 42 });
    await c.run("cached", async () => "x");
    const g = gate();
    const busy = c.run("slow", async () => {
      await g.p;
      return "y";
    });
    await expect(c.run("other", async () => "z")).rejects.toMatchObject({ name: "BusyError", retryAfterSec: 42 });
    await expect(c.run("other", async () => "z")).rejects.toBeInstanceOf(BusyError);
    expect((await c.run("cached", async () => "never")).source).toBe("HIT");
    g.release();
    await busy;
    expect(c.stats().running).toBe(0);
  });

  it("falha não fica no cache e libera a vaga", async () => {
    const c = createAuditCache<number>({ maxConcurrent: 1 });
    await expect(c.run("a", async () => { throw new Error("falhou"); })).rejects.toThrow("falhou");
    expect(c.stats()).toMatchObject({ cached: 0, inflight: 0, running: 0 });
    expect((await c.run("a", async () => 7)).value).toBe(7);
  });

  it("guarda no máximo maxEntries resultados", async () => {
    const c = createAuditCache<number>({ maxEntries: 2 });
    for (const k of ["a", "b", "c"]) await c.run(k, async () => 1);
    expect(c.stats().cached).toBe(2);
  });

  it("a chave ignora maiúsculas e barra final", () => {
    expect(auditCacheKey("https://Ex.com/", 25, "pt")).toBe(auditCacheKey("https://ex.com", 25, "pt"));
    expect(auditCacheKey("https://ex.com", 25, "pt")).not.toBe(auditCacheKey("https://ex.com", 25, "en"));
  });
});
