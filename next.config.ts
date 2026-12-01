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
    return [{ source: "/landing.html", destination: "/", permanent: true }];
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
        source: "/(og.png|favicon.svg|logo.png|apple-touch-icon.png)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
    ];
  },
};

export default nextConfig;
