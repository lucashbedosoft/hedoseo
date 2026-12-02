import { NextResponse } from "next/server";
import { z } from "zod";
import { auditErrorResponse, withTimeout } from "@/lib/audit-errors";
import { normalizeInputUrl } from "@/lib/crawler/url";
import { quickAudit } from "@/lib/quick-scan";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Teto da análise grátis: depois disso explicamos que o site está lento, em vez de deixar a tela girando. */
const FREE_AUDIT_TIMEOUT_MS = 25_000;

/** Análise grátis da home: rápida, sem cadastro; devolve a prévia (FreeAuditPreview) com o checklist. */
const Body = z.object({ url: z.string().min(1).max(2048) });

/** [SUPOSIÇÃO] 5 auditorias grátis por IP a cada 10 minutos. */
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Envie { url: string } no corpo da requisição", code: "invalid_url", title: "Endereço inválido" },
      { status: 400 },
    );
  }
  try {
    normalizeInputUrl(parsed.data.url);
  } catch {
    return NextResponse.json(
      { error: "Digite um endereço válido, por exemplo seusite.com.br", code: "invalid_url", title: "Endereço inválido" },
      { status: 400 },
    );
  }
  const rl = limiter(clientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Você fez muitas análises seguidas. Tente de novo em ${Math.ceil(rl.retryAfterSec / 60)} min.`,
        code: "rate_limited",
        title: "Limite de análises grátis atingido",
        hint: "Crie uma conta grátis para ter mais análises e o histórico do seu site.",
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }
  try {
    return NextResponse.json(await withTimeout(quickAudit(parsed.data.url), FREE_AUDIT_TIMEOUT_MS));
  } catch (err) {
    return auditErrorResponse(err, "audit/free");
  }
}
