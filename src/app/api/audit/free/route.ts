import { NextResponse } from "next/server";
import { z } from "zod";
import { runAudit } from "@/lib/audit";
import { normalizeInputUrl } from "@/lib/crawler/url";
import { toFreePreview } from "@/lib/free-preview";
import { track } from "@/lib/metrics/track";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Auditoria grátis da landing: devolve só a prévia (FreeAuditPreview), nunca o relatório inteiro. */
const Body = z.object({ url: z.string().min(1).max(2048) });

/** [SUPOSIÇÃO] 5 auditorias grátis por IP a cada 10 minutos. */
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Envie { url: string } no corpo da requisição" }, { status: 400 });
  }
  try {
    normalizeInputUrl(parsed.data.url);
  } catch {
    return NextResponse.json({ error: "URL inválida" }, { status: 400 });
  }
  const rl = limiter(clientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Você fez muitas análises seguidas. Tente de novo em alguns minutos." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }
  try {
    const report = await runAudit(parsed.data.url);
    await track("audit_free");
    return NextResponse.json(toFreePreview(report));
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/Não foi possível acessar/.test(message)) {
      return NextResponse.json({ error: "Não conseguimos acessar esse site. Confira o endereço e se ele está no ar." }, { status: 422 });
    }
    if (/não permitido|rede privada/.test(message)) {
      return NextResponse.json({ error: "Esse endereço não pode ser analisado." }, { status: 422 });
    }
    console.error("[audit/free] falhou", err);
    return NextResponse.json({ error: "Não conseguimos concluir a análise agora. Tente de novo em instantes." }, { status: 500 });
  }
}
