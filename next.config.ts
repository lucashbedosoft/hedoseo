import type { NextConfig } from "next";

/**
 * A home é HTML estático com design próprio: public/landing.html em "/" e public/landing-en.html em "/en".
 * Ela é servida pelo mesmo app Next, assim o formulário chama /api/audit/free na mesma origem (sem CORS).
 *
 * As demais páginas ficam em duas árvores com layout raiz próprio: src/app/(pt) (português, URLs sem prefixo)
 * e src/app/(en)/en (inglês). globalNotFound dá um 404 com layout para endereços fora das duas.
 */
const nextConfig: NextConfig = {
  experimental: { globalNotFound: true },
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
        ],
      },
      {
        source: "/(og.jpg|favicon.svg|favicon.ico|logo.png|apple-touch-icon.png)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
