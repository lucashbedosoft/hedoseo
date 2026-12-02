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

interface Explanation {
  title: string;
  /** o que aconteceu, em português simples */
  message: string;
  /** o que fazer */
  hint: string;
}

const EXPLAIN: Record<AccessErrorCode, Explanation> = {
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
    hint: "Isso não é necessariamente um erro, mas confira se essa proteção também não barra o Googlebot e os robôs de IA (GPTBot, PerplexityBot, ClaudeBot). Se barrar, o site some das buscas e das respostas das IAs.",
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

  /** Corpo de resposta da API (sem stack, sem detalhes internos). */
  toJSON() {
    return { error: this.message, code: this.code, title: this.title, hint: this.hint, technical: this.technical };
  }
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
