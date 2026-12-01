import { NextResponse } from "next/server";
import { z } from "zod";
import { runAudit } from "@/lib/audit";
import { normalizeInputUrl } from "@/lib/crawler/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Vercel: o crawl tem orçamento de 45s; damos folga para os checks. */
export const maxDuration = 60;

const Body = z.object({ url: z.string().min(1).max(2048) });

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
  try {
    const report = await runAudit(parsed.data.url);
    return NextResponse.json(report);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    const status = /não permitido|rede privada|Não foi possível acessar/.test(message) ? 422 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
