/** Normaliza uma URL de entrada do usuário ("exemplo.com" -> "https://exemplo.com/"). */
export function normalizeInputUrl(input: string): URL {
  let raw = input.trim();
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  const u = new URL(raw);
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("Apenas URLs http(s) são suportadas");
  }
  u.hash = "";
  return u;
}

/** Resolve href relativo e remove hash. Retorna null para mailto:, javascript:, etc. */
export function resolveHref(href: string, base: string): string | null {
  const h = href.trim();
  if (!h || h.startsWith("#")) return null;
  if (/^(mailto|tel|javascript|data|sms|ftp):/i.test(h)) return null;
  try {
    const u = new URL(h, base);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

/** Mesmo site = mesmo host, ignorando "www." (http e https contam como o mesmo site). */
export function isSameSite(url: string, origin: string): boolean {
  try {
    const strip = (h: string) => h.replace(/^www\./i, "").toLowerCase();
    return strip(new URL(url).hostname) === strip(new URL(origin).hostname);
  } catch {
    return false;
  }
}

/** Arquivos que não vale a pena baixar como página. */
export function looksLikeAsset(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|avif|svg|ico|pdf|zip|gz|mp4|mp3|webm|woff2?|ttf|css|js|json|xml|txt)(\?|$)/i.test(
    new URL(url).pathname,
  );
}
