import { ImageResponse } from "next/og";
import { SITE_HOST } from "@/lib/site";
import { GUIAS, getGuia } from "@/content/guias";

/** Prévia do link de cada guia (WhatsApp, LinkedIn, X) com o título do próprio guia. */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Guia de SEO da Hedoseo";

export function generateStaticParams() {
  return GUIAS.map((g) => ({ slug: g.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const guia = getGuia((await params).slug);
  const title = guia?.title ?? "Guias de SEO em português";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#141311",
          color: "#ebe5d8",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 26, letterSpacing: 6, color: "#9c9587" }}>
          <span style={{ color: "#c2a878", fontWeight: 700 }}>HEDOSEO</span>
          <span>·</span>
          <span>GUIA DE SEO</span>
        </div>
        <div style={{ display: "flex", fontSize: title.length > 48 ? 64 : 76, lineHeight: 1.12, fontWeight: 700, maxWidth: 1040 }}>{title}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28, color: "#9c9587" }}>
          <span>{SITE_HOST}</span>
          <span style={{ color: "#141311", background: "#c2a878", padding: "14px 28px", borderRadius: 999 }}>Auditoria grátis do seu site</span>
        </div>
      </div>
    ),
    size,
  );
}
