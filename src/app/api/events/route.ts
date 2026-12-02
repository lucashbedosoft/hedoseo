import { NextResponse } from "next/server";
import { z } from "zod";
import { CLIENT_EVENTS, track, type EventName } from "@/lib/events";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Eventos do navegador (funil da home). Só os da lista CLIENT_EVENTS; o resto é gravado pelo servidor. */
const Body = z.object({
  name: z.enum(CLIENT_EVENTS as [EventName, ...EventName[]]),
  vid: z.string().max(64).optional(),
  host: z.string().max(253).optional(),
  props: z.record(z.string(), z.union([z.string().max(100), z.number(), z.boolean()])).optional(),
});

/** [SUPOSIÇÃO] 60 eventos por IP a cada 10 min: sobra para um visitante real e corta robô. */
const limiter = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "evento inválido" }, { status: 400 });
  if (!limiter(clientIp(req)).allowed) return new NextResponse(null, { status: 204 });
  const { name, vid, host, props } = parsed.data;
  await track(name, { visitorId: vid, host, props });
  return new NextResponse(null, { status: 204 });
}
