import { timingSafeEqual } from "node:crypto";

/** Confere "Authorization: Bearer $CRON_SECRET" em tempo constante. Sem segredo configurado, recusa tudo. */
export function isCronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  const got = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  return got.length === expected.length && timingSafeEqual(got, expected);
}
