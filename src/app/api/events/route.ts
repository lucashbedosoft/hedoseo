import { NextResponse } from "next/server";
import { z } from "zod";
import { track } from "@/lib/metrics/track";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cliques do funil vindos do navegador (os de auditoria são registrados no servidor). */
const Body = z.object({
  event: z.enum(["unlock_click", "checkout_click"]),
  plan: z.enum(["starter", "pro", "agency"]).optional(),
  interval: z.enum(["month", "year"]).optional(),
  method: z.enum(["card", "pix"]).optional(),
});

const limiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

export async function POST(req: Request) {
  // sendBeacon manda como text/plain: lemos o texto e interpretamos como JSON
  const parsed = Body.safeParse(await req.text().then((t) => JSON.parse(t)).catch(() => null));
  if (!parsed.success || !limiter(clientIp(req)).allowed) return new NextResponse(null, { status: 204 });
  const { event, ...meta } = parsed.data;
  await track(event, meta);
  return new NextResponse(null, { status: 204 });
}
