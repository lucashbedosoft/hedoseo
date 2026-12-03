import { englishNotFoundHtml } from "./not-found-html";

/*
 * Qualquer /en/... sem página responde aqui: 404 em inglês, com o HTML completo já no servidor
 * (ver o comentário em not-found-html.ts). Páginas em inglês que chamam notFound() continuam usando
 * src/app/(en)/en/not-found.tsx.
 */
const html = englishNotFoundHtml();

export function GET() {
  return new Response(html, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
