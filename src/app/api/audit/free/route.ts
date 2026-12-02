import { NextResponse } from "next/server";
import { z } from "zod";
import { auditErrorResponse, withTimeout } from "@/lib/audit-errors";
import { SiteAccessError } from "@/lib/crawler/access-error";
import { normalizeInputUrl } from "@/lib/crawler/url";
import { track } from "@/lib/events";
import { langOf, type Lang } from "@/lib/lang";
import { quickAudit } from "@/lib/quick-scan";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Teto da análise grátis: depois disso explicamos que o site está lento, em vez de deixar a tela girando. */
const FREE_AUDIT_TIMEOUT_MS = 25_000;

/** Análise grátis da home: rápida, sem cadastro; devolve a prévia (FreeAuditPreview) com o checklist. */
const Body = z.object({
  url: z.string().min(1).max(2048),
  /** id aleatório do navegador, só para contar o funil (sem dados pessoais) */
  vid: z.string().max(64).optional(),
  /** idioma do relatório: "pt" (padrão) ou "en" */
  lang: z.string().max(8).optional(),
});

const MSG = {
  pt: {
    invalidBody: "Envie { url: string } no corpo da requisição",
    invalidUrl: "Digite um endereço válido, por exemplo seusite.com.br",
    invalidTitle: "Endereço inválido",
    limited: (min: number) => `Você fez muitas análises seguidas. Tente de novo em ${min} min.`,
    limitedTitle: "Limite de análises grátis atingido",
    limitedHint: "Crie uma conta grátis para ter mais análises e o histórico do seu site.",
  },
  en: {
    invalidBody: "Send { url: string } in the request body",
    invalidUrl: "Enter a valid address, for example yoursite.com",
    invalidTitle: "Invalid address",
    limited: (min: number) => `You ran too many audits in a row. Try again in ${min} min.`,
    limitedTitle: "Free audit limit reached",
    limitedHint: "Create a free account for more audits and your site's history.",
  },
} satisfies Record<Lang, unknown>;

/** [SUPOSIÇÃO] 5 auditorias grátis por IP a cada 10 minutos. */
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

export async function POST(req: Request) {
  const raw: unknown = await req.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  const lang = langOf((raw as { lang?: unknown } | null)?.lang);
  const m = MSG[lang];
  if (!parsed.success) {
    return NextResponse.json({ error: m.invalidBody, code: "invalid_url", title: m.invalidTitle }, { status: 400 });
  }
  try {
    normalizeInputUrl(parsed.data.url);
  } catch {
    return NextResponse.json({ error: m.invalidUrl, code: "invalid_url", title: m.invalidTitle }, { status: 400 });
  }
  const rl = limiter(clientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: m.limited(Math.ceil(rl.retryAfterSec / 60)),
        code: "rate_limited",
        title: m.limitedTitle,
        hint: m.limitedHint,
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }
  const visitorId = parsed.data.vid ?? null;
  try {
    const preview = await withTimeout(quickAudit(parsed.data.url, {}, lang), FREE_AUDIT_TIMEOUT_MS);
    await track("scan", {
      visitorId,
      host: new URL(preview.url).hostname,
      props: { score: preview.score, issues: preview.totals.issues, ms: preview.durationMs, lang },
    });
    return NextResponse.json(preview);
  } catch (err) {
    await track("scan_error", {
      visitorId,
      host: hostOf(parsed.data.url),
      props: { code: err instanceof SiteAccessError ? err.code : "internal" },
    });
    return auditErrorResponse(err, "audit/free", lang);
  }
}

function hostOf(input: string): string | null {
  try {
    return normalizeInputUrl(input).hostname;
  } catch {
    return null;
  }
}
