import { NextResponse } from "next/server";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Recebe os avisos da Content-Security-Policy-Report-Only (ver next.config.ts) e registra uma linha no log
 * do servidor. Não guarda nada em banco. Serve para ver o que a CSP bloquearia antes de ligar o bloqueio.
 */
const limiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });
const MAX_BYTES = 8_000;

/** Texto curto e numa linha só: o relatório vem de fora e não pode quebrar ou poluir o log. */
const clean = (raw: unknown, max: number) =>
  String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .slice(0, max);

/** Endereço sem query string nem fragmento (podem ter token). Valores como "inline" e "eval" passam como estão. */
function pathOnly(raw: unknown): string {
  if (typeof raw !== "string" || !raw) return "";
  try {
    const u = new URL(raw);
    return clean(`${u.origin}${u.pathname}`, 200);
  } catch {
    return clean(raw, 40);
  }
}

/** Formato antigo (report-uri: { "csp-report": {...} }) e o novo (Reporting API: [{ type, body }]). */
function summarizeCspReport(payload: unknown): string | null {
  const items = Array.isArray(payload)
    ? payload.map((r) => (r as { body?: unknown })?.body)
    : [(payload as Record<string, unknown> | null)?.["csp-report"]];
  const lines = items
    .filter((b): b is Record<string, unknown> => !!b && typeof b === "object")
    .map((b) => {
      const directive = clean(b["effective-directive"] ?? b.effectiveDirective ?? b["violated-directive"] ?? "?", 40);
      const blocked = pathOnly(b["blocked-uri"] ?? b.blockedURL);
      const page = pathOnly(b["document-uri"] ?? b.documentURL);
      return `${directive} ${blocked || "-"} em ${page || "-"}`;
    });
  return lines.length ? lines.slice(0, 5).join(" | ") : null;
}

export async function POST(req: Request) {
  if (!limiter(clientIp(req)).allowed) return new NextResponse(null, { status: 204 });
  const text = await req.text().catch(() => "");
  if (!text || text.length > MAX_BYTES) return new NextResponse(null, { status: 204 });
  let payload: unknown = null;
  try {
    payload = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 204 });
  }
  const summary = summarizeCspReport(payload);
  if (summary) console.warn(`[csp-report-only] ${summary}`);
  return new NextResponse(null, { status: 204 });
}
