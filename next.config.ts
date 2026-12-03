import type { NextConfig } from "next";

/**
 * A home é HTML estático com design próprio: public/landing.html em "/" e public/landing-en.html em "/en".
 * Ela é servida pelo mesmo app Next, assim o formulário chama /api/audit/free na mesma origem (sem CORS).
 *
 * As demais páginas ficam em duas árvores com layout raiz próprio: src/app/(pt) (português, URLs sem prefixo)
 * e src/app/(en)/en (inglês). globalNotFound dá um 404 com layout para endereços fora das duas.
 */

/**
 * Política de segurança de conteúdo, por enquanto só em modo de relatório (Report-Only): o navegador
 * não bloqueia nada, só avisa no console e em /api/csp-report o que seria bloqueado.
 * Tudo o que o site carrega vem da própria origem: as fontes são servidas daqui, o Supabase só é chamado
 * pelo servidor e o checkout da Kiwify é um link comum (navegação não passa pela CSP).
 * 'unsafe-inline' em scripts e estilos é necessário hoje: a home (public/landing*.html) tem scripts e
 * estilos inline, e o Next injeta scripts inline sem nonce nas páginas estáticas.
 * Em desenvolvimento o Next usa eval (recarga rápida), por isso 'unsafe-eval' só lá.
 */
const isDev = process.env.NODE_ENV === "development";
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "report-uri /api/csp-report",
].join("; ");

const nextConfig: NextConfig = {
  experimental: { globalNotFound: true },
  // Sem "X-Powered-By: Next.js": não diz a quem visita qual software roda o site.
  poweredByHeader: false,
  /*
   * Título, descrição, canonical, hreflang e Open Graph sempre no <head> do HTML, para qualquer visitante.
   * Por padrão o Next 15.5 manda esses metadados depois do </head> nas páginas dinâmicas (/precos,
   * /entrar...) para navegadores e para o próprio Googlebot, e só os põe no <head> para uma lista de
   * robôs (redditbot, Twitterbot...). O Lighthouse e o validador da W3C acusam erro nesse caso.
   * Esta regex casa com qualquer User-Agent não vazio; os nossos metadados são fixos, então não há espera.
   */
  htmlLimitedBots: /.*/,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/landing.html" },
        { source: "/en", destination: "/landing-en.html" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      { source: "/landing.html", destination: "/", permanent: true },
      { source: "/landing-en.html", destination: "/en", permanent: true },
      // a imagem de compartilhamento virou JPG (60 KB em vez de 370 KB); links antigos continuam funcionando
      { source: "/og.png", destination: "/og.jpg", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Content-Security-Policy-Report-Only", value: CONTENT_SECURITY_POLICY },
        ],
      },
      {
        source: "/(og.jpg|og-en.jpg|favicon.svg|favicon.ico|logo.png|apple-touch-icon.png)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
