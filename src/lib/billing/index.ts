import { createBilling, type Billing } from "./billing";
import { createMercadoPagoClient } from "./mercadopago";
import { MemoryBillingStore } from "./store-memory";
import { PostgresBillingStore } from "./store-postgres";

/**
 * Instância única por processo, montada a partir das variáveis de ambiente (ver .env.example).
 * Sem DATABASE_URL usa memória (só para desenvolvimento local).
 */
let instance: Billing | null = null;

export function getBilling(): Billing {
  if (instance) return instance;
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl && process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL é obrigatório em produção");
  }
  const store = dbUrl ? PostgresBillingStore.fromUrl(dbUrl) : new MemoryBillingStore();
  const ipSalt = process.env.IP_HASH_SALT;
  // Sem o sal, o hash do IP dos visitantes anônimos usa um valor público e dá para descobrir o IP. Não derruba o site, mas grita no log.
  if (!ipSalt && process.env.NODE_ENV === "production") console.error("[billing] IP_HASH_SALT não configurado: configure na Vercel");
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  instance = createBilling({
    store,
    mp: token ? createMercadoPagoClient(token) : null,
    config: {
      appUrl: (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
      ipSalt: ipSalt ?? "dev-salt",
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
