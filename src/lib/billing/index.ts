import { createBilling, type Billing } from "./billing";
import { createMercadoPagoClient } from "./mercadopago";
import { MemoryBillingStore } from "./store-memory";
import { PostgresBillingStore } from "./store-postgres";

/**
 * Instância única por processo, montada a partir das variáveis de ambiente (ver .env.example).
 * Sem DATABASE_URL usa memória (só para desenvolvimento local).
 */
let instance: Billing | null = null;
let memoryStore: MemoryBillingStore | null = null;

/** O store em memória quando não há DATABASE_URL (para o /admin/metrics em desenvolvimento). */
export function getMemoryBillingStore(): MemoryBillingStore | null {
  getBilling();
  return memoryStore;
}

export function getBilling(): Billing {
  if (instance) return instance;
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl && process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL é obrigatório em produção");
  }
  const store = dbUrl ? PostgresBillingStore.fromUrl(dbUrl) : (memoryStore = new MemoryBillingStore());
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  instance = createBilling({
    store,
    mp: token ? createMercadoPagoClient(token) : null,
    config: {
      appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
      ipSalt: process.env.IP_HASH_SALT ?? "dev-salt",
    },
  });
  return instance;
}

/** Só para testes. */
export function setBillingForTests(b: Billing | null) {
  instance = b;
}

export { BillingError } from "./billing";
export { PLANS } from "./plans";
