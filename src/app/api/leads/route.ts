import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Cadastro de interesse vindo da prévia grátis.
 * [SUPOSIÇÃO] Ainda não há banco: o lead só é registrado no log do servidor (Vercel Logs).
 * Quando existir banco/contas, gravar aqui e enviar o relatório completo por e-mail.
 */
const Body = z.object({
  email: z.email().max(254),
  url: z.string().max(2048).optional(),
});

const limiter = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Digite um e-mail válido" }, { status: 400 });
  if (!limiter(clientIp(req)).allowed) {
    return NextResponse.json({ error: "Muitas tentativas. Tente de novo em alguns minutos." }, { status: 429 });
  }
  console.info(
    JSON.stringify({ event: "lead", email: parsed.data.email.toLowerCase(), url: parsed.data.url ?? null, at: new Date().toISOString() }),
  );
  return NextResponse.json({ ok: true });
}
