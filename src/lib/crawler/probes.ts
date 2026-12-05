import tls from "node:tls";
import { LLMS_TXT_MAX_LINKS } from "../checks/limits";
import { fetchUrl, type FetchOpts } from "./fetch";
import type { ProbeResult, SiteProbes } from "./types";
import { isSameSite } from "./url";

/**
 * Testes do site como um todo, feitos em paralelo ao rastreio (poucas requisições):
 * - a versão http:// redireciona para https?
 * - com e sem www levam ao mesmo endereço?
 * - uma URL inventada responde 404 (ou "404 falso" com 200)?
 * - existe /llms.txt (guia do site para IAs)? os links do próprio site listados nele estão no ar?
 * - quantos dias faltam para o certificado vencer?
 * - a raiz do domínio está no ar? (quando a auditoria começou num caminho, ex.: /blog/)
 */
export async function runProbes(origin: string, opts: FetchOpts, startUrl?: string): Promise<SiteProbes> {
  const u = new URL(origin);
  const isIp = /^[\d.]+$|^\[/.test(u.hostname) || u.hostname === "localhost";
  const probe = async (url: string, keepBody = false, wantCanonical = false): Promise<ProbeResult> => {
    const r = await fetchUrl(url, { ...opts, skipBody: !keepBody && !wantCanonical, timeoutMs: Math.min(opts.timeoutMs, 8000) });
    return {
      url,
      status: r.status,
      finalUrl: r.finalUrl,
      redirects: r.redirectChain.length,
      redirectChain: r.redirectChain,
      body: keepBody ? r.body.slice(0, 20_000) : undefined,
      ...(wantCanonical && { canonical: canonicalOf(r.body, r.finalUrl) }),
    };
  };
  // a auditoria começou num caminho (/blog/br/): a raiz do domínio também precisa estar no ar
  const start = startUrl ? new URL(startUrl) : null;
  const startsDeep = !!start && start.origin === origin && start.pathname !== "/";
  const altHost = u.hostname.startsWith("www.") ? u.hostname.slice(4) : `www.${u.hostname}`;
  const token = Math.random().toString(36).slice(2, 10);
  const [http, alt, notFound, llmsTxt, cert, root] = await Promise.all([
    u.protocol === "https:" ? probe(`http://${u.host}/`, false, true) : Promise.resolve(undefined),
    isIp ? Promise.resolve(undefined) : probe(`${u.protocol}//${altHost}${u.port ? `:${u.port}` : ""}/`),
    probe(`${origin}/hedoseo-pagina-inexistente-${token}`),
    probe(`${origin}/llms.txt`, true).then(async (r) => ({ r, links: await llmsTxtLinks(r, origin, opts) })),
    u.protocol === "https:" && !isIp ? certInfo(u.hostname, Number(u.port) || 443) : Promise.resolve(null),
    startsDeep ? probe(`${origin}/`) : Promise.resolve(undefined),
  ]);
  return {
    http,
    altHost: alt && alt.status !== 0 ? alt : undefined,
    notFound,
    llmsTxt: llmsTxt.r,
    ...(llmsTxt.links.length && { llmsTxtLinks: llmsTxt.links }),
    certDaysLeft: cert?.daysLeft ?? null,
    tlsVersion: cert?.protocol ?? null,
    certError: cert && !cert.authorized ? (cert.error ?? "certificado não confiável") : null,
    ...(root && { root }),
  };
}

/**
 * Links do próprio site listados no /llms.txt (no máximo LLMS_TXT_MAX_LINKS, em paralelo): status
 * final e noindex. fetchUrl passa pelo guard.ts, então endereço interno continua bloqueado.
 */
async function llmsTxtLinks(r: ProbeResult, origin: string, opts: FetchOpts): Promise<NonNullable<SiteProbes["llmsTxtLinks"]>> {
  if (r.status !== 200 || !r.body || /^\s*</.test(r.body)) return [];
  const urls = new Set<string>();
  for (const m of r.body.matchAll(/\]\(\s*<?([^)\s>]+)>?[^)]*\)|(https?:\/\/[^\s)<>"'\]]+)/g)) {
    try {
      const u = new URL(m[1] ?? m[2], r.finalUrl || origin);
      u.hash = "";
      if (/^https?:$/.test(u.protocol) && isSameSite(u.href, origin)) urls.add(u.href);
    } catch {
      // link inválido: o check de formato já cuida
    }
    if (urls.size >= LLMS_TXT_MAX_LINKS) break;
  }
  return Promise.all(
    [...urls].map(async (url) => {
      const f = await fetchUrl(url, { ...opts, timeoutMs: Math.min(opts.timeoutMs, 5000) });
      const meta = f.body.slice(0, 200_000).match(/<meta\b[^>]*\bname=["']?robots["']?[^>]*>/i)?.[0] ?? "";
      const noindex = /noindex|none/i.test(f.headers["x-robots-tag"] ?? "") || /content=["'][^"']*\b(noindex|none)\b/i.test(meta);
      return { url, status: f.status, noindex: f.status >= 200 && f.status < 300 && noindex };
    }),
  );
}

/** href da <link rel=canonical> no HTML (busca simples, sem montar o DOM), já resolvido. */
function canonicalOf(html: string, base: string): string | null {
  const tag = html.slice(0, 400_000).match(/<link\b[^>]*\brel=["']?canonical["']?[^>]*>/i)?.[0];
  const href = tag?.match(/\bhref=["']([^"']+)["']/i)?.[1];
  if (!href) return null;
  try {
    return new URL(href.replace(/&amp;/g, "&"), base).href;
  } catch {
    return null;
  }
}

function certInfo(
  host: string,
  port: number,
): Promise<{ daysLeft: number; protocol: string | null; authorized: boolean; error: string | null } | null> {
  return new Promise((resolve) => {
    const socket = tls.connect({ host, port, servername: host, timeout: 5000, rejectUnauthorized: false }, () => {
      const cert = socket.getPeerCertificate();
      const protocol = socket.getProtocol();
      const authorized = socket.authorized;
      const error = socket.authorizationError ? String(socket.authorizationError) : null;
      socket.end();
      if (!cert?.valid_to) return resolve(null);
      resolve({ daysLeft: Math.floor((new Date(cert.valid_to).getTime() - Date.now()) / 86_400_000), protocol, authorized, error });
    });
    socket.on("error", () => resolve(null));
    socket.on("timeout", () => {
      socket.destroy();
      resolve(null);
    });
  });
}
