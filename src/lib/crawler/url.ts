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

// ---------- endereços privados, comparação de URLs e idioma (motor v3) ----------

/**
 * Áreas que devem mesmo ficar fora do Google: login, conta, carrinho, checkout, administração,
 * agradecimento. Vale para o caminho inteiro (ex.: "/minha-conta/pedidos", "/login?next=").
 * Usada pelos checks de indexação (noindex nessas páginas é o certo).
 */
export const PRIVATE_PATH =
  /\/(entrar|login|logout|sair|signin|sign-in|signout|sign-out|cadastro|registr|conta|minha-conta|my-account|account|painel|dashboard|admin|wp-admin|wp-login|carrinho|cart|checkout|checkouts|finalizar|obrigado|thank-you|senha|password|auth|oauth|members)(\/|$|\?|-|\.php)/i;

/**
 * Segmentos de caminho que são áreas de login, conta, carrinho ou administração. O robô não
 * rastreia essas páginas nem testa links para elas: não são páginas para o Google e costumam
 * responder com redirecionamento para o login, 401 ou 403.
 * Aqui o segmento precisa ser exatamente a palavra ("/conta", "/wp-login.php"), para não pegar
 * páginas públicas como "/conta-digital" ou "/painel-solar".
 */
const PRIVATE_SEGMENTS = new Set([
  "login", "entrar", "signin", "sign-in", "logout", "sair", "signout", "sign-out",
  "account", "accounts", "my-account", "conta", "minha-conta", "customer",
  "cart", "carrinho", "checkout", "checkouts", "finalizar", "finalizar-compra",
  "admin", "wp-admin", "wp-login", "administrator",
  "auth", "oauth", "members", "painel", "dashboard",
  // endereços internos da Cloudflare (proteção de e-mail, desafios): não são páginas do site
  "cdn-cgi",
]);

/** O endereço é de login, conta, carrinho, checkout ou administração (ver PRIVATE_SEGMENTS). */
export function isPrivatePath(url: string): boolean {
  try {
    return new URL(url).pathname
      .split("/")
      .filter(Boolean)
      .some((seg) => PRIVATE_SEGMENTS.has(decodePath(seg).toLowerCase().replace(/\.(php|aspx?|html?)$/, "")));
  } catch {
    return false;
  }
}

/** Decodifica %XX de um caminho sem quebrar com sequências inválidas. */
export function decodePath(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/**
 * Forma canônica de uma URL para comparar endereços: o que o navegador usaria (acentos viram
 * %C3%A3, host em minúsculas, "https://site.com" ganha a barra), sem o #fragmento.
 * Devolve null se não for uma URL http(s) válida.
 */
export function normalizeUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    u.hash = "";
    return u.href;
  } catch {
    return null;
  }
}

/** Primeiro segmento do caminho ("/produtos/tenis" -> "produtos"): aproxima o "modelo" da página. */
export function pathTemplate(url: string): string {
  try {
    const segs = new URL(url).pathname.split("/").filter(Boolean);
    // código de idioma no início (/en-US/docs, /pt-br/blog) não diz o modelo: usa o seguinte
    if (segs.length > 1 && LOCALE_SEGMENT.test(segs[0])) return `${segs[0].toLowerCase()}/${segs[1].toLowerCase()}`;
    return (segs[0] ?? "").toLowerCase();
  } catch {
    return "";
  }
}

/** Código de idioma como segmento de caminho: "en", "pt-br", "en-US", "es-419", "zh_Hans". */
const LOCALE_SEGMENT = /^[a-z]{2}([-_]([a-z]{2}|\d{3}|[a-z]{4}))?$/i;
const LOCALE_PARAM = /^(hl|lang|language|locale|lng|idioma)$/i;

/**
 * Salto de redirecionamento que só escolhe o idioma: mesma página ganhando, perdendo ou trocando
 * ?hl=pt-br (ou lang, locale), ou com o código de idioma entrando ou saindo da frente do caminho
 * (/ -> /en-US/, /docs -> /pt-BR/docs, /pt-br/docs -> /docs quando não há tradução).
 * É negociação de idioma (o certo para sites multilíngues), não problema de SEO.
 */
export function isLocaleHop(from: string, to: string): boolean {
  try {
    const a = new URL(from);
    const b = new URL(to);
    if (a.host.replace(/^www\./, "") !== b.host.replace(/^www\./, "")) return false;
    const pa = a.pathname.replace(/\/$/, "");
    const pb = b.pathname.replace(/\/$/, "");
    if (pa === pb) {
      // mesmo caminho: só os parâmetros de idioma podem mudar
      const keys = new Set([...a.searchParams.keys(), ...b.searchParams.keys()]);
      const changed = [...keys].filter((k) => a.searchParams.getAll(k).join() !== b.searchParams.getAll(k).join());
      return changed.length > 0 && changed.every((k) => LOCALE_PARAM.test(k));
    }
    if (a.search !== b.search) return false;
    // código de idioma entrou ou saiu da frente do caminho
    const strip = (p: string) => {
      const segs = p.split("/").filter(Boolean);
      return segs.length && LOCALE_SEGMENT.test(segs[0]) ? `/${segs.slice(1).join("/")}`.replace(/\/$/, "") : null;
    };
    const sa = strip(pa);
    const sb = strip(pb);
    return sb === pa || sa === pb || (sa !== null && sa === sb);
  } catch {
    return false;
  }
}

/** A cadeia de redirecionamentos (até a URL final) é só negociação de idioma. */
export function isLocaleRedirect(chain: { url: string }[], finalUrl: string): boolean {
  if (!chain.length) return false;
  const stops = [...chain.map((h) => h.url), finalUrl];
  return stops.slice(1).every((to, i) => isLocaleHop(stops[i], to));
}

/**
 * O redirecionamento passa duas vezes pelo mesmo endereço e termina numa página: é teste A/B ou
 * cookie de sessão (Hostinger: /ai-builder -> /ai-builder/1 -> /ai-builder, sorteado a cada visita),
 * não loop. Quem tem cookie (navegador) cai direto na página.
 */
export function isRoundTripRedirect(f: { url: string; finalUrl: string; status: number; redirectChain: { url: string }[] }): boolean {
  if (!f.redirectChain.length || f.status < 200 || f.status >= 300) return false;
  const key = (u: string) => u.replace(/\/+$/, "");
  const stops = [...f.redirectChain.map((h) => key(h.url)), key(f.finalUrl)];
  return new Set(stops).size !== stops.length;
}

/**
 * A página é uma variante de teste A/B: a canonical dela aponta para a original, e a original
 * redireciona (sorteio) de volta para ela. É o formato que o Google pede para testes A/B.
 */
export function isAbVariant(pageUrl: string, target: { finalUrl: string; status: number; redirectChain: { url: string; status: number }[] } | null | undefined): boolean {
  if (!target?.redirectChain.length) return false;
  const key = (u: string) => u.replace(/\/+$/, "");
  const me = key(pageUrl);
  return key(target.finalUrl) === me || target.redirectChain.some((h) => key(h.url) === me);
}

/**
 * Sorteio de teste A/B entre variantes numeradas do mesmo endereço (Hostinger:
 * /email-profissional -> /email-profissional/2 -> /email-profissional/1), só com 302/307.
 */
export function isAbShuffle(start: string, chain: { url: string; status: number }[], finalUrl: string): boolean {
  if (!chain.length || chain.some((h) => h.status !== 302 && h.status !== 307)) return false;
  const base = start.replace(/\/+$/, "");
  return [...chain.map((h) => h.url), finalUrl].every((u) => {
    const k = u.replace(/\/+$/, "");
    return k === base || (k.startsWith(`${base}/`) && /^\d{1,2}$/.test(k.slice(base.length + 1)));
  });
}

/** Saltos da cadeia que não são negociação de idioma. */
export function realRedirectHops(chain: { url: string; status: number }[], finalUrl: string) {
  const stops = [...chain.map((h) => h.url), finalUrl];
  return chain.filter((h, i) => !isLocaleHop(h.url, stops[i + 1]));
}
