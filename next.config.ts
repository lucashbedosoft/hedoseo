import type { NextConfig } from "next";

/** A home é a página React em src/app/page.tsx (a landing estática antiga foi removida). */
const nextConfig: NextConfig = {
  async redirects() {
    return [
      // endereço da landing estática antiga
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
    ];
  },
};

export default nextConfig;
