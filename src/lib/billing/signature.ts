import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Valida o header x-signature dos webhooks do Mercado Pago.
 *
 * Formato do header: "ts=1704908010,v1=618c8534..."
 * Manifesto assinado: "id:{data.id};request-id:{x-request-id};ts:{ts};"
 *   - data.id vem da query string; se for alfanumérico, vai em minúsculas.
 *   - partes ausentes (ex.: sem x-request-id) são omitidas do manifesto.
 * HMAC-SHA256 com a "assinatura secreta" do painel de Webhooks, em hex.
 */
export function verifyMercadoPagoSignature(input: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
  secret: string;
  /** tolerância para o ts (anti-replay). 0 desliga. */
  maxAgeMs?: number;
  now?: number;
}): { ok: true } | { ok: false; reason: string } {
  if (!input.xSignature) return { ok: false, reason: "sem x-signature" };
  let ts: string | undefined;
  let v1: string | undefined;
  for (const part of input.xSignature.split(",")) {
    const [k, v] = part.split("=", 2).map((s) => s?.trim());
    if (k === "ts") ts = v;
    else if (k === "v1") v1 = v;
  }
  if (!ts || !v1) return { ok: false, reason: "x-signature malformado" };

  let manifest = "";
  if (input.dataId) manifest += `id:${/^[a-z0-9]+$/i.test(input.dataId) ? input.dataId.toLowerCase() : input.dataId};`;
  if (input.xRequestId) manifest += `request-id:${input.xRequestId};`;
  manifest += `ts:${ts};`;

  const expected = createHmac("sha256", input.secret).update(manifest).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(v1.toLowerCase(), "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: "assinatura inválida" };

  const maxAge = input.maxAgeMs ?? 0;
  if (maxAge > 0) {
    // ts do Mercado Pago vem em milissegundos em algumas contas e em segundos em outras
    const n = Number(ts);
    const tsMs = n < 1e12 ? n * 1000 : n;
    if (Math.abs((input.now ?? Date.now()) - tsMs) > maxAge) return { ok: false, reason: "ts fora da janela" };
  }
  return { ok: true };
}
