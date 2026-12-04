import { NextResponse } from "next/server";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { getSessionUser } from "@/lib/billing/session";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { createStripeCheckoutSession, publicBaseUrl } from "@/lib/billing/stripe-sessions";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });

const Body = z.object({
  plan: z.enum(["starter", "pro", "agency"]),
  interval: z.enum(["month", "year"]).default("month"),
  /** só para quem não está logado: o plano é liberado no e-mail do pagamento */
  email: z.string().trim().max(254).pipe(z.email()).optional(),
});

/**
 * Cria o Checkout do Stripe (assinatura em dólar) e devolve o link. Com login, o id do usuário vai como
 * client_reference_id; sem login, o e-mail digitado. Sem Stripe configurado: 503, e a página mostra o erro (a Kiwify cobra em reais, não serve ao site em inglês).
 */
export async function POST(req: Request) {
  if (!isStripeConfigured()) return NextResponse.json({ error: "Stripe não configurado" }, { status: 503 });
  if (!limiter(clientIp(req)).allowed) return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Send { plan, interval?, email? } with a valid email." }, { status: 400 });
  try {
    const user = await getSessionUser();
    const account = user ? await getBilling().requireAccount(req, user) : null;
    const email = account?.email ?? parsed.data.email?.toLowerCase() ?? null;
    if (!email) return NextResponse.json({ error: "Enter your email to continue." }, { status: 400 });
    const session = await createStripeCheckoutSession({
      plan: parsed.data.plan,
      interval: parsed.data.interval,
      accountId: account?.id ?? null,
      email,
      baseUrl: publicBaseUrl(req),
    });
    return NextResponse.json({ url: session.url, provider: "stripe" });
  } catch (err) {
    return billingErrorResponse(err, "en");
  }
}
