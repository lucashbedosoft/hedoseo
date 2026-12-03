/*
 * Destinos de redirecionamento vindos de fora (?next=, campo escondido do formulário, link do e-mail).
 * Só aceita caminhos do próprio site, para o login não virar "redirecionamento aberto":
 * um link /entrar?next=//site-falso.com mandaria a pessoa, já logada, para outro site.
 */

const MAX_LEN = 2048;
// Caracteres de controle (inclui tab e quebra de linha, que o navegador descarta ao montar a URL).
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const BASE = "http://mesmo-site.invalid";

/** O texto e as versões decodificadas dele (até 3 vezes, para pegar %252F). null se o % estiver quebrado. */
function layers(s: string): string[] | null {
  const out = [s];
  let cur = s;
  for (let i = 0; i < 3; i++) {
    let dec: string;
    try {
      dec = decodeURIComponent(cur);
    } catch {
      return null;
    }
    if (dec === cur) break;
    out.push(dec);
    cur = dec;
  }
  return out;
}

/** Caminho (antes de ? ou #) começa com uma única "/" e não tem "//" nem "\". */
function pathOk(s: string): boolean {
  const path = s.split(/[?#]/, 1)[0];
  return path.startsWith("/") && !path.includes("//") && !path.includes("\\") && !SCHEME.test(path);
}

/**
 * Devolve `next` se for um caminho relativo deste site (ex.: "/painel", "/en/dashboard?x=1");
 * qualquer outra coisa vira `fallback`. Recusa: "//outro.com", "/\outro.com", "/%2F%2Foutro.com",
 * "/%5Coutro.com", "https://outro.com", "javascript:..." e caracteres de controle.
 */
export function safeNext(next: unknown, fallback: string): string {
  if (typeof next !== "string" || next.length === 0 || next.length > MAX_LEN) return fallback;
  const all = layers(next);
  if (!all) return fallback;
  for (const s of all) {
    if (CONTROL.test(s) || !pathOk(s)) return fallback;
  }
  // Última conferência: resolvido contra uma origem qualquer, continua na mesma origem.
  try {
    if (new URL(next, BASE).origin !== BASE) return fallback;
  } catch {
    return fallback;
  }
  return next;
}

/** true se o valor veio de safeNext sem cair no padrão (ou seja, foi pedido de propósito). */
export function isSafeNext(next: unknown): next is string {
  return safeNext(next, "") !== "";
}

/**
 * Endereço do site que a pessoa auditou (?url= no /entrar), para levá-la de volta à auditoria depois do
 * cadastro. Aceita "exemplo.com.br" ou "https://exemplo.com.br/pagina"; devolve a URL completa
 * (http ou https) ou null. Não é usado como destino de redirecionamento, só como parâmetro.
 */
export function safeSiteUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s || s.length > MAX_LEN || CONTROL.test(s) || /\s/.test(s)) return null;
  const withScheme = SCHEME.test(s) ? s : `https://${s}`;
  let u: URL;
  try {
    u = new URL(withScheme);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  // Precisa ter cara de domínio público: "exemplo.com", não "localhost" nem só "exemplo".
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname)) return null;
  return u.href;
}
