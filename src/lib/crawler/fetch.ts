import { assertPublicHost } from "./guard";
import type { FetchResult, RedirectHop } from "./types";

const MAX_REDIRECTS = 10;
const MAX_BODY_BYTES = 5 * 1024 * 1024;

export interface FetchOpts {
  timeoutMs: number;
  userAgent: string;
  allowPrivateHosts: boolean;
  method?: "GET" | "HEAD";
  /** não baixa o corpo (só status/headers) */
  skipBody?: boolean;
}

function headersToObject(h: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  h.forEach((v, k) => (out[k.toLowerCase()] = v));
  return out;
}

async function readBodyLimited(res: Response): Promise<{ text: string; bytes: number }> {
  if (!res.body) return { text: "", bytes: 0 };
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BODY_BYTES) {
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  const buf = Buffer.concat(chunks);
  return { text: buf.toString("utf8"), bytes };
}

/**
 * Código técnico do erro de rede. O fetch do Node joga "fetch failed" e guarda o motivo
 * real em err.cause (ENOTFOUND, ECONNREFUSED, CERT_HAS_EXPIRED...).
 */
function errorCodeOf(err: unknown): string {
  if (!(err instanceof Error)) return "UNKNOWN";
  if (err.name === "AbortError" || err.name === "TimeoutError") return "TIMEOUT";
  if (/Redirecionamentos demais/.test(err.message)) return "REDIRECT_LOOP";
  if (/Host não permitido|rede privada/.test(err.message)) return "PRIVATE_HOST";
  const cause = (err as Error & { cause?: { code?: string; cause?: { code?: string } } }).cause;
  const code = (err as Error & { code?: string }).code ?? cause?.code ?? cause?.cause?.code;
  return typeof code === "string" ? code : "UNKNOWN";
}

/** Busca uma URL seguindo redirecionamentos manualmente para registrar a cadeia. */
export async function fetchUrl(url: string, opts: FetchOpts): Promise<FetchResult> {
  const chain: RedirectHop[] = [];
  const start = performance.now();
  let current = url;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);

  try {
    for (let i = 0; i <= MAX_REDIRECTS; i++) {
      if (!opts.allowPrivateHosts) await assertPublicHost(current);
      const res = await fetch(current, {
        method: opts.method ?? "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": opts.userAgent,
          accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
      });
      const ttfbMs = performance.now() - start;
      const location = res.headers.get("location");

      if (res.status >= 300 && res.status < 400 && location) {
        chain.push({ url: current, status: res.status });
        await res.body?.cancel();
        current = new URL(location, current).toString();
        continue;
      }

      const headers = headersToObject(res.headers);
      let body = "";
      let bytes = Number(headers["content-length"] ?? 0);
      if (!opts.skipBody && opts.method !== "HEAD") {
        const r = await readBodyLimited(res);
        body = r.text;
        bytes = r.bytes;
      } else {
        await res.body?.cancel();
      }
      return {
        url,
        finalUrl: current,
        status: res.status,
        redirectChain: chain,
        headers,
        body,
        bytes,
        ttfbMs: Math.round(ttfbMs),
        totalMs: Math.round(performance.now() - start),
      };
    }
    throw new Error("Redirecionamentos demais (loop?)");
  } catch (err) {
    const msg =
      err instanceof Error ? (err.name === "AbortError" ? "Tempo esgotado" : err.message) : String(err);
    return {
      errorCode: errorCodeOf(err),
      url,
      finalUrl: current,
      status: 0,
      redirectChain: chain,
      headers: {},
      body: "",
      bytes: 0,
      ttfbMs: 0,
      totalMs: Math.round(performance.now() - start),
      error: msg,
    };
  } finally {
    clearTimeout(timer);
  }
}
