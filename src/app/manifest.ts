import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hedoseo: auditoria de SEO",
    short_name: "Hedoseo",
    description: "Auditoria de SEO com a correção pronta para cada problema.",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#141311",
    theme_color: "#141311",
    icons: [
      { src: "/apple-touch-icon.png", sizes: "192x192", type: "image/png" },
      { src: "/logo.png", sizes: "512x512", type: "image/png" },
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
