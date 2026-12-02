import { NextResponse } from "next/server";
import { SiteAccessError } from "./crawler/access-error";
import type { Lang } from "./lang";

/** A análise passou do tempo máximo que a API espera. */
export class AuditTimeoutError extends SiteAccessError {
  constructor(seconds: number) {
    super("timeout", `a análise passou de ${seconds} s`);
  }
}

/** Corre a promessa contra um prazo; estoura com AuditTimeoutError. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AuditTimeoutError(Math.round(ms / 1000))), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/** Resposta para falha nossa (não do site analisado), nos dois idiomas. */
const INTERNAL_ERROR = {
  pt: {
    error: "Algo falhou do nosso lado ao montar o relatório. Já registramos o erro.",
    code: "internal",
    title: "Não conseguimos concluir a análise",
    hint: "Tente de novo em instantes. Se continuar, fale com a gente pelo e-mail do rodapé.",
  },
  en: {
    error: "Something went wrong on our end while building the report. We've logged the error.",
    code: "internal",
    title: "We couldn't finish the check",
    hint: "Try again in a moment. If it keeps happening, contact us at the email address in the footer.",
  },
} as const;

/**
 * Converte qualquer falha da auditoria numa resposta que a tela sabe mostrar.
 * Problema do site analisado -> 422 com explicação. Falha nossa -> 503 sem detalhes internos.
 * `lang` escolhe o idioma de error/title/hint; status e `code` não mudam.
 */
export function auditErrorResponse(err: unknown, scope: string, lang: Lang = "pt"): NextResponse {
  if (err instanceof SiteAccessError) {
    return NextResponse.json(err.toJSON(lang), { status: err.code === "timeout" ? 504 : 422 });
  }
  console.error(`[${scope}] falhou`, err);
  return NextResponse.json({ ...INTERNAL_ERROR[lang === "en" ? "en" : "pt"] }, { status: 503 });
}
