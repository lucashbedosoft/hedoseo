import { after, NextResponse } from "next/server";
import { z } from "zod";
import { runAudit } from "@/lib/audit";
import { auditCacheKey, BusyError, createAuditCache } from "@/lib/audit-cache";
import { PLANS } from "@/lib/billing/plans";
import { auditErrorResponse } from "@/lib/audit-errors";
import { normalizeInputUrl } from "@/lib/crawler/url";
import { toFreePreview } from "@/lib/free-preview";
import { leadSecret, leadSummaryOf, signLeadSummary } from "@/lib/leads";
import { track } from "@/lib/metrics/track";
import { langOf } from "@/lib/lang";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Auditoria grátis da landing: devolve só a prévia (FreeAuditPreview), nunca o relatório inteiro. */
const Body = z.object({ url: z.string().min(1).max(2048), lang: z.string().optional() });

const MSG = {
  pt: {
    body: "Envie { url: string } no corpo da requisição",
    invalid: "URL inválida",
    tooMany: "Você fez muitas análises seguidas. Tente de novo em alguns minutos.",
    busy: "Estamos com muita procura agora. Tente de novo em cerca de 30 segundos.",
  },
  en: {
    body: "Send { url: string } in the request body",
    invalid: "Invalid URL",
    tooMany: "You ran too many checks in a row. Try again in a few minutes.",
    busy: "We are getting a lot of traffic right now. Please try again in about 30 seconds.",
  },
} as const;

/** [SUPOSIÇÃO] 5 auditorias grátis por IP a cada 10 minutos. */
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

/**
 * O mesmo site auditado de novo em 10 min sai do cache; pedidos iguais ao mesmo tempo dividem um rastreamento;
 * no máximo 6 rastreamentos novos por instância (acima disso, 503 com Retry-After em vez de derrubar a função).
 */
const cache = createAuditCache<ReturnType<typeof toFreePreview>>();

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const lang = langOf((raw as { lang?: unknown } | null)?.lang);
  const m = MSG[lang];
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: m.body }, { status: 400 });
  }
  try {
    normalizeInputUrl(parsed.data.url);
  } catch {
    return NextResponse.json({ error: m.invalid }, { status: 400 });
  }
  const rl = limiter(clientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: m.tooMany },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }
  try {
    const maxPages = PLANS.free.limits.maxPagesPerAudit;
    const { value: preview, source } = await cache.run(auditCacheKey(parsed.data.url, maxPages, lang), async () =>
      toFreePreview(await runAudit(parsed.data.url, { maxPages }, {}, lang)),
    );
    // A contagem do funil não segura a resposta.
    after(() => track("audit_free"));
    // Resumo assinado: volta no formulário de e-mail e vira o relatório enviado (ver lib/leads.ts).
    const secret = leadSecret();
    const headers = { "X-Audit-Cache": source, "Cache-Control": "no-store" };
    return NextResponse.json(
      secret ? { ...preview, leadToken: signLeadSummary(leadSummaryOf(preview), secret) } : preview,
      { headers },
    );
  } catch (err) {
    if (err instanceof BusyError) {
      return NextResponse.json({ error: m.busy }, { status: 503, headers: { "Retry-After": String(err.retryAfterSec) } });
    }
    return auditErrorResponse(err, "audit/free", lang);
  }
}
