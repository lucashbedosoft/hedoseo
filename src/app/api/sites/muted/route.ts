import { NextResponse } from "next/server";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { mutedHostOf } from "@/lib/billing/muted-site";
import { getSessionUser } from "@/lib/billing/session";
import { langOf } from "@/lib/lang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Id de verificação: letras, números e hífen, como "missing-title". */
const CheckId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/i);
const Site = z.string().trim().min(1).max(2048);
const Body = z.object({ site: Site, checkId: CheckId });
const Query = z.object({ site: Site });

/** Teto por site: impede encher a tabela com ids inventados (o motor tem uns 260 verificações). */
const MAX_MUTED_PER_SITE = 300;

const MSG = {
  pt: { limit: "Limite de avisos silenciados neste site atingido", body: "Envie { site, checkId } no corpo da requisição", query: "Envie ?site=exemplo.com.br", site: "Site inválido" },
  en: { limit: "Muted warnings limit reached for this site", body: "Send { site, checkId } in the request body", query: "Send ?site=example.com", site: "Invalid site" },
} as const;

type Lang = keyof typeof MSG;

function hostOrNull(site: string): string | null {
  try {
    return mutedHostOf(site);
  } catch {
    return null;
  }
}

/** Avisos silenciados da conta num site: { site, muted: ["missing-title", ...] }. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const lang: Lang = langOf(url.searchParams.get("lang"));
  const parsed = Query.safeParse({ site: url.searchParams.get("site") ?? undefined });
  if (!parsed.success) return NextResponse.json({ error: MSG[lang].query }, { status: 400 });
  const host = hostOrNull(parsed.data.site);
  if (!host) return NextResponse.json({ error: MSG[lang].site }, { status: 400 });
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    return NextResponse.json({ site: host, muted: await billing.listMuted(account.id, host) });
  } catch (err) {
    return billingErrorResponse(err, lang);
  }
}

async function change(req: Request, action: "mute" | "unmute") {
  const raw = await req.json().catch(() => null);
  const lang: Lang = langOf((raw as { lang?: unknown } | null)?.lang ?? new URL(req.url).searchParams.get("lang"));
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: MSG[lang].body }, { status: 400 });
  const host = hostOrNull(parsed.data.site);
  if (!host) return NextResponse.json({ error: MSG[lang].site }, { status: 400 });
  const checkId = parsed.data.checkId.toLowerCase();
  try {
    const billing = getBilling();
    const account = await billing.requireAccount(req, await getSessionUser());
    if (action === "mute") {
      const current = await billing.listMuted(account.id, host);
      if (!current.includes(checkId) && current.length >= MAX_MUTED_PER_SITE) {
        return NextResponse.json({ error: MSG[lang].limit }, { status: 409 });
      }
      await billing.muteIssue(account.id, host, checkId);
    } else {
      await billing.unmuteIssue(account.id, host, checkId);
    }
    return NextResponse.json({ site: host, muted: await billing.listMuted(account.id, host) });
  } catch (err) {
    return billingErrorResponse(err, lang);
  }
}

/** Silencia um aviso no site. Repetir não muda nada. */
export const POST = (req: Request) => change(req, "mute");
/** Volta a mostrar o aviso. Repetir não é erro. */
export const DELETE = (req: Request) => change(req, "unmute");
