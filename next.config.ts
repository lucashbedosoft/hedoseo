import type { NextConfig } from "next";

/**
 * A landing (public/landing.html) é HTML estático com design próprio. Ela é servida em "/"
 * pelo mesmo app Next, assim o formulário chama /api/audit/free na mesma origem (sem CORS).
 * Os cabeçalhos abaixo vieram do vercel.json da landing antiga.
 */
const nextConfig: NextConfig = {
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/landing.html" }], afterFiles: [], fallback: [] };
  },
  async redirects() {
    return [
      { source: "/landing.html", destination: "/", permanent: true },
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
      {
        // fontes da home: o nome muda se o arquivo mudar, então podem ficar em cache por um ano
        source: "/fonts/(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
