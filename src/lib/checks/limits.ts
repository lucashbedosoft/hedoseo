/**
 * Limites numéricos usados nos checks e nos textos (português e inglês).
 * Ficam aqui, sem dependências, para o en.ts poder importar sem criar ciclo com types.ts.
 */

/** Limites usuais (aprox. o que o Google exibe nos resultados). */
export const LIMITS = { titleMin: 15, titleMax: 60, descMin: 70, descMax: 160, thinWords: 200 };

export const PERF_LIMITS = { ttfbMs: 800, htmlBytes: 300 * 1024 };

/** Quantos links do /llms.txt testamos no máximo (cada um é uma requisição a mais). */
export const LLMS_TXT_MAX_LINKS = 10;

/** Palavras mínimas logo abaixo de um subtítulo em forma de pergunta para contar como resposta. */
export const ANSWER_MIN_WORDS = 20;
