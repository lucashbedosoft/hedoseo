import { NextResponse } from "next/server";
import { z } from "zod";
import { langOf } from "@/lib/lang";
import { leadSecret, verifyLeadToken } from "@/lib/leads";
import { saveLead } from "@/lib/leads-store";
import { track } from "@/lib/metrics/track";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Contato deixado depois da auditoria grátis. Grava no banco (hedoseo_leads) e, quando o
 * resumo assinado confere e o Resend está configurado, manda o relatório por e-mail.
 */
const Body = z.object({
  email: z.email().max(254),
  url: z.string().max(2048).optional(),
  token: z.string().max(8000).optional(),
  lang: z.string().optional(),
});

const MSG = {
  pt: { email: "Digite um e-mail válido", tooMany: "Muitas tentativas. Tente de novo em alguns minutos." },
  en: { email: "Enter a valid email", tooMany: "Too many attempts. Try again in a few minutes." },
} as const;

const limiter = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const lang = langOf((raw as { lang?: unknown } | null)?.lang);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: MSG[lang].email }, { status: 400 });
  if (!limiter(clientIp(req)).allowed) return NextResponse.json({ error: MSG[lang].tooMany }, { status: 429 });

  const summary = verifyLeadToken(parsed.data.token, leadSecret());
  const result = await saveLead({
    email: parsed.data.email.trim().toLowerCase(),
    url: parsed.data.url ?? null,
    lang: summary?.lang ?? lang,
    summary,
  });
  if (result.saved) await track("lead");
  return NextResponse.json({ ok: true, emailed: result.emailed });
}
