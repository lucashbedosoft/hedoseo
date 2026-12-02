import type { Lang } from "../lang";
import type { FetchResult } from "./types";

/**
 * Por que não deu para analisar o site. Cada código tem uma explicação para o usuário
 * (sem jargão) e o motivo técnico (para quem é dev). A API nunca devolve erro 500 cru:
 * qualquer falha ao abrir a página inicial vira um SiteAccessError.
 */
export type AccessErrorCode =
  | "timeout"
  | "dns"
  | "refused"
  | "reset"
  | "tls"
  | "redirect_loop"
  | "private_host"
  | "blocked"
  | "auth_required"
  | "not_found"
  | "client_error"
  | "server_error"
  | "not_html"
  | "unreachable";

export interface AccessErrorExplanation {
  title: string;
  /** o que aconteceu, em português simples */
  message: string;
  /** o que fazer */
  hint: string;
}

const EXPLAIN: Record<AccessErrorCode, AccessErrorExplanation> = {
  timeout: {
    title: "O site demorou demais para responder",
    message: "Esperamos alguns segundos e o servidor não respondeu. Pode estar sobrecarregado, lento ou fora do ar.",
    hint: "Abra o site no navegador. Se carregar, tente a análise de novo em instantes. Lentidão assim também prejudica o Google e as IAs, que desistem de páginas lentas.",
  },
  dns: {
    title: "Esse domínio não foi encontrado",
    message: "O endereço não aponta para nenhum servidor (o DNS não respondeu ou o domínio não existe).",
    hint: "Confira se o endereço está escrito certo. Se o domínio é novo, o DNS pode levar algumas horas para propagar.",
  },
  refused: {
    title: "O servidor recusou a conexão",
    message: "Chegamos ao servidor, mas ele não aceitou a conexão na porta do site.",
    hint: "O servidor pode estar desligado ou o site não está publicado nesse endereço. Confira com a sua hospedagem.",
  },
  reset: {
    title: "A conexão foi derrubada pelo servidor",
    message: "O servidor abriu a conexão e a encerrou no meio. Isso costuma ser um firewall barrando robôs ou um servidor instável.",
    hint: "Se o site usa Cloudflare, Sucuri ou outro firewall, libere robôs de verificação. O Google e as IAs podem estar sendo barrados do mesmo jeito.",
  },
  tls: {
    title: "O certificado de segurança (HTTPS) tem um problema",
    message: "O certificado SSL do site está vencido, é autoassinado ou não corresponde ao domínio. Navegadores mostram um alerta de \"site não seguro\".",
    hint: "Renove ou reinstale o certificado na hospedagem (Let's Encrypt é grátis). Enquanto isso, o Google tende a rebaixar o site.",
  },
  redirect_loop: {
    title: "O site entra em loop de redirecionamento",
    message: "A página inicial redireciona para outra que redireciona de volta, sem fim. Navegadores mostram \"too many redirects\".",
    hint: "Revise as regras de redirecionamento (http→https, com/sem www) no servidor, no CDN ou no plugin de SEO.",
  },
  private_host: {
    title: "Esse endereço não pode ser analisado",
    message: "O endereço aponta para uma rede interna (localhost ou IP privado). Só analisamos sites públicos na internet.",
    hint: "Use o endereço público do site, o mesmo que os visitantes digitam.",
  },
  blocked: {
    title: "O site bloqueou a nossa análise",
    message: "Um firewall ou proteção anti-robô (Cloudflare, Akamai, Sucuri ou similar) respondeu com um bloqueio ou um desafio de verificação em vez da página.",
    hint: "Se o site é seu, libere o nosso robô na proteção: no Cloudflare, em Security > WAF > Custom rules, crie uma regra \"User Agent contém Hedoseo-Bot\" com a ação Skip; em outros firewalls, coloque Hedoseo-Bot na lista de robôs permitidos. Depois analise de novo. Confira também se a proteção não barra o Googlebot e os robôs de IA (GPTBot, PerplexityBot, ClaudeBot): se barrar, o site some das buscas e das respostas das IAs.",
  },
  auth_required: {
    title: "O site pede login para abrir",
    message: "A página inicial exige usuário e senha (HTTP 401). Nem nós, nem o Google, conseguimos ver o conteúdo.",
    hint: "Se o site ainda está em desenvolvimento, analise depois de publicar. Se já está no ar, remova a senha da página inicial.",
  },
  not_found: {
    title: "A página inicial não existe (erro 404)",
    message: "O servidor respondeu, mas disse que não há página nesse endereço.",
    hint: "Confira o endereço. Se esse é o domínio certo, a página inicial está quebrada, e isso é grave para o Google.",
  },
  client_error: {
    title: "O servidor recusou a requisição",
    message: "A página inicial respondeu com um erro (4xx) em vez do conteúdo.",
    hint: "Abra o site no navegador para conferir. Se abrir normalmente, o servidor pode estar tratando robôs de forma diferente.",
  },
  server_error: {
    title: "O servidor do site está com erro",
    message: "A página inicial respondeu com erro interno (5xx). O site está fora do ar ou quebrado neste momento.",
    hint: "Verifique os logs da hospedagem. Se o erro persistir por dias, o Google começa a tirar as páginas do índice.",
  },
  not_html: {
    title: "O endereço não é uma página de site",
    message: "O endereço devolveu um arquivo (PDF, imagem, JSON...) em vez de uma página HTML.",
    hint: "Cole o endereço da página inicial do site, por exemplo seusite.com.br.",
  },
  unreachable: {
    title: "Não conseguimos acessar esse site",
    message: "A conexão falhou antes de recebermos qualquer resposta do servidor.",
    hint: "Confira se o endereço está certo e se o site abre no navegador.",
  },
};

/** As mesmas explicações em inglês (site em /en). */
const EXPLAIN_EN: Record<AccessErrorCode, AccessErrorExplanation> = {
  timeout: {
    title: "The site took too long to respond",
    message: "We waited a few seconds and the server didn't respond. It may be overloaded, slow or down.",
    hint: "Open the site in your browser. If it loads, try the check again in a moment. Slowness like this also hurts you with Google and AI tools, which give up on slow pages.",
  },
  dns: {
    title: "This domain wasn't found",
    message: "The address doesn't point to any server (DNS didn't respond or the domain doesn't exist).",
    hint: "Check that the address is spelled correctly. If the domain is new, DNS can take a few hours to propagate.",
  },
  refused: {
    title: "The server refused the connection",
    message: "We reached the server, but it didn't accept the connection on the site's port.",
    hint: "The server may be off, or the site isn't published at this address. Check with your hosting provider.",
  },
  reset: {
    title: "The server dropped the connection",
    message: "The server opened the connection and then cut it off midway. This is usually a firewall blocking bots or an unstable server.",
    hint: "If the site uses Cloudflare, Sucuri or another firewall, allow verification bots. Google and AI tools may be getting blocked the same way.",
  },
  tls: {
    title: "There's a problem with the security certificate (HTTPS)",
    message: "The site's SSL certificate is expired, self-signed or doesn't match the domain. Browsers show a \"not secure\" warning.",
    hint: "Renew or reinstall the certificate with your hosting provider (Let's Encrypt is free). Until then, Google tends to rank the site lower.",
  },
  redirect_loop: {
    title: "The site is stuck in a redirect loop",
    message: "The homepage redirects to another page that redirects back, endlessly. Browsers show \"too many redirects\".",
    hint: "Review the redirect rules (http→https, with/without www) on the server, the CDN or the SEO plugin.",
  },
  private_host: {
    title: "This address can't be checked",
    message: "The address points to an internal network (localhost or a private IP). We only check public sites on the internet.",
    hint: "Use the site's public address, the same one visitors type in.",
  },
  blocked: {
    title: "The site blocked our check",
    message: "A firewall or bot protection (Cloudflare, Akamai, Sucuri or similar) responded with a block or a verification challenge instead of the page.",
    hint: "If it's your site, allow our bot through the protection: in Cloudflare, go to Security > WAF > Custom rules and create a rule \"User Agent contains Hedoseo-Bot\" with the Skip action; in other firewalls, add Hedoseo-Bot to the allowed bots. Then run the check again. Also make sure the protection doesn't block Googlebot and AI crawlers (GPTBot, PerplexityBot, ClaudeBot): if it does, the site disappears from search results and AI answers.",
  },
  auth_required: {
    title: "The site requires a login",
    message: "The homepage asks for a username and password (HTTP 401). Neither we nor Google can see the content.",
    hint: "If the site is still in development, check it after it goes live. If it's already live, remove the password from the homepage.",
  },
  not_found: {
    title: "The homepage doesn't exist (404 error)",
    message: "The server responded, but said there's no page at this address.",
    hint: "Check the address. If this is the right domain, the homepage is broken, and that's serious for Google.",
  },
  client_error: {
    title: "The server rejected the request",
    message: "The homepage responded with an error (4xx) instead of the content.",
    hint: "Open the site in your browser to check. If it opens normally, the server may be treating bots differently.",
  },
  server_error: {
    title: "The site's server has an error",
    message: "The homepage responded with an internal error (5xx). The site is down or broken right now.",
    hint: "Check your hosting logs. If the error lasts for days, Google starts dropping the pages from its index.",
  },
  not_html: {
    title: "The address isn't a web page",
    message: "The address returned a file (PDF, image, JSON...) instead of an HTML page.",
    hint: "Paste the address of the site's homepage, for example yoursite.com.",
  },
  unreachable: {
    title: "We couldn't reach this site",
    message: "The connection failed before we got any response from the server.",
    hint: "Check that the address is correct and that the site opens in your browser.",
  },
};

/** Explicação de um código de erro no idioma pedido. */
export function accessErrorText(code: AccessErrorCode, lang: Lang = "pt"): AccessErrorExplanation {
  return (lang === "en" ? EXPLAIN_EN : EXPLAIN)[code];
}

export class SiteAccessError extends Error {
  readonly code: AccessErrorCode;
  readonly title: string;
  readonly hint: string;
  /** motivo técnico (status HTTP, código do erro de rede) */
  readonly technical: string;

  constructor(code: AccessErrorCode, technical: string) {
    const e = EXPLAIN[code];
    super(e.message);
    this.name = "SiteAccessError";
    this.code = code;
    this.title = e.title;
    this.hint = e.hint;
    this.technical = technical;
  }

  /** Corpo de resposta da API (sem stack, sem detalhes internos). Sem idioma = português. */
  toJSON(lang?: Lang) {
    if (lang === "en") return { ...explainAccessError(this, lang), code: this.code, technical: technicalText(this.technical, lang) };
    return { error: this.message, code: this.code, title: this.title, hint: this.hint, technical: this.technical };
  }
}

/**
 * Texto do erro para o usuário no idioma pedido. O erro é criado no fundo do crawler,
 * sem saber o idioma, e guarda o português; a API chama isto para responder em inglês.
 */
export function explainAccessError(err: SiteAccessError, lang: Lang = "pt"): { error: string; title: string; hint: string } {
  if (lang !== "en") return { error: err.message, title: err.title, hint: err.hint };
  const e = EXPLAIN_EN[err.code] ?? EXPLAIN_EN.unreachable;
  return { error: e.message, title: e.title, hint: e.hint };
}

/** Trechos em português que entram no motivo técnico (abaixo e em audit-errors.ts) e a versão em inglês. */
const TECHNICAL_EN: [RegExp, string][] = [
  [/^erro de rede/, "network error"],
  [/ com página de verificação anti-robô/, " with a bot-check page"],
  [/, página de desafio anti-robô/, ", bot challenge page"],
  [/\(servidor: /, "(server: "],
  [/^a análise passou de (\d+) s$/, "the check took longer than $1 s"],
];

/** Motivo técnico no idioma pedido (status HTTP e códigos de rede ficam iguais). */
export function technicalText(technical: string, lang: Lang = "pt"): string {
  if (lang !== "en") return technical;
  return TECHNICAL_EN.reduce((t, [re, en]) => t.replace(re, en), technical);
}

const TLS_CODES = /^(CERT_|ERR_TLS_|ERR_SSL_|UNABLE_TO_|DEPTH_ZERO_SELF_SIGNED|SELF_SIGNED_CERT|HOSTNAME_MISMATCH|EPROTO$)/;

/** Erro de rede (status 0) -> código. */
export function classifyNetworkError(errorCode: string | undefined): AccessErrorCode {
  const c = errorCode ?? "";
  if (c === "TIMEOUT" || c === "ETIMEDOUT" || (c.startsWith("UND_ERR_") && c.includes("TIMEOUT"))) return "timeout";
  if (c === "ENOTFOUND" || c === "EAI_AGAIN" || c === "EAI_NONAME") return "dns";
  if (c === "ECONNREFUSED") return "refused";
  if (c === "ECONNRESET" || c === "EPIPE" || c === "UND_ERR_SOCKET" || c === "ECONNABORTED") return "reset";
  if (TLS_CODES.test(c)) return "tls";
  if (c === "REDIRECT_LOOP") return "redirect_loop";
  if (c === "PRIVATE_HOST") return "private_host";
  return "unreachable";
}

/** Página de desafio/bloqueio de firewall (Cloudflare, Akamai, Sucuri, Imperva, DataDome...). */
export function looksLikeBotWall(res: Pick<FetchResult, "headers" | "body" | "status">): boolean {
  const h = res.headers;
  if (h["cf-mitigated"] === "challenge") return true;
  if (h["x-datadome"] || h["x-sucuri-block"]) return true;
  const body = res.body.slice(0, 20_000);
  return /Just a moment\.\.\.|cf-challenge|challenge-platform|Attention Required! \| Cloudflare|_Incapsula_Resource|Access Denied<\/h1>|Sucuri WebSite Firewall|captcha-delivery|Checking your browser|DDoS protection by/i.test(
    body,
  );
}

/**
 * Confere a resposta da página inicial. Devolve o erro (ou null se dá para analisar).
 * Bloqueio, 4xx, 5xx e conteúdo que não é HTML na página inicial gerariam uma nota falsa,
 * então paramos com uma explicação em vez de pontuar a página de erro.
 */
export function startPageError(res: FetchResult): SiteAccessError | null {
  if (res.status === 0) {
    const code = classifyNetworkError(res.errorCode);
    return new SiteAccessError(code, `${res.errorCode ?? "erro de rede"}${res.error ? `: ${res.error}` : ""}`);
  }
  const s = res.status;
  const server = res.headers["server"] ? ` (servidor: ${res.headers["server"]})` : "";
  if (s >= 200 && s < 300) {
    if (looksLikeBotWall(res)) return new SiteAccessError("blocked", `HTTP ${s} com página de verificação anti-robô${server}`);
    const type = res.headers["content-type"] ?? "";
    if (type && !/html|xml/i.test(type)) return new SiteAccessError("not_html", `Content-Type: ${type}`);
    return null;
  }
  if (s === 401) return new SiteAccessError("auth_required", `HTTP 401${server}`);
  if (s === 403 || s === 429 || ((s === 503 || s === 406) && looksLikeBotWall(res))) {
    return new SiteAccessError("blocked", `HTTP ${s}${server}${looksLikeBotWall(res) ? ", página de desafio anti-robô" : ""}`);
  }
  if (s === 404 || s === 410) return new SiteAccessError("not_found", `HTTP ${s}`);
  if (s >= 500) return new SiteAccessError("server_error", `HTTP ${s}${server}`);
  if (s >= 400) return new SiteAccessError("client_error", `HTTP ${s}${server}`);
  return null;
}
