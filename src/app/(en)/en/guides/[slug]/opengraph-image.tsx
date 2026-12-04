import { ImageResponse } from "next/og";
import { SITE_HOST } from "@/lib/site";
import { GUIDES_EN, getGuide } from "@/content/guides-en";

/** Link preview of each English guide (WhatsApp, LinkedIn, X, Reddit), with the guide's own title. Same look as the Portuguese one. */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Hedoseo SEO guide";

export function generateStaticParams() {
  return GUIDES_EN.map((g) => ({ slug: g.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const guide = getGuide((await params).slug);
  const title = guide?.title ?? "SEO guides";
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
          <span>SEO GUIDE</span>
        </div>
        <div style={{ display: "flex", fontSize: title.length > 48 ? 64 : 76, lineHeight: 1.12, fontWeight: 700, maxWidth: 1040 }}>{title}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28, color: "#9c9587" }}>
          <span>{SITE_HOST}</span>
          <span style={{ color: "#141311", background: "#c2a878", padding: "14px 28px", borderRadius: 999 }}>Free audit of your site</span>
        </div>
      </div>
    ),
    size,
  );
}
