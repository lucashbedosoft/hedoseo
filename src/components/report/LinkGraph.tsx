"use client";

import { useMemo, useState } from "react";
import type { Lang } from "@/lib/lang";
import type { InternalLinkGraph, LinkGraphNode } from "@/lib/report-types";

const COPY = {
  pt: {
    title: "Grafo de links internos",
    sub: "Como as páginas rastreadas se conectam a partir da inicial. Clique em uma página para ver os links que entram e saem.",
    pages: "páginas",
    links: "links internos",
    depth: "profundidade máx.",
    orphans: "órfãs",
    orphanCol: "Órfãs",
    depthLabel: (d: number) => (d === 0 ? "Inicial" : d >= 99 ? "Órfã" : `Nível ${d}`),
    inlinks: (n: number) => `${n} entrando`,
    outlinks: (n: number) => `${n} saindo`,
  },
  en: {
    title: "Internal link graph",
    sub: "How crawled pages connect starting from the home page. Click a node to highlight incoming and outgoing links.",
    pages: "pages",
    links: "internal links",
    depth: "max depth",
    orphans: "orphans",
    orphanCol: "Orphans",
    depthLabel: (d: number) => (d === 0 ? "Home" : d >= 99 ? "Orphan" : `Depth ${d}`),
    inlinks: (n: number) => `${n} incoming`,
    outlinks: (n: number) => `${n} outgoing`,
  },
} as const;

export function LinkGraph({ graph, lang }: { graph: InternalLinkGraph; lang: Lang }) {
  const t = COPY[lang];
  const [selected, setSelected] = useState<string | null>(graph.nodes[0]?.url ?? null);

  const layout = useMemo(() => {
    const colOf = (n: LinkGraphNode) => (n.orphan || n.depth >= 99 ? 4 : Math.min(3, n.depth));
    const cols: LinkGraphNode[][] = [[], [], [], [], []];
    for (const n of graph.nodes) cols[colOf(n)].push(n);

    const W = 720;
    const H = Math.max(220, Math.max(...cols.map((c) => c.length), 1) * 28 + 48);
    const colXs = [70, 215, 360, 505, 650];
    const pos = new Map<string, { x: number; y: number; r: number }>();

    cols.forEach((col, ci) => {
      const step = (H - 48) / Math.max(1, col.length);
      col.forEach((node, idx) => {
        const r = Math.min(12, Math.max(5, 4 + Math.sqrt(node.inlinks) * 1.8));
        pos.set(node.url, { x: colXs[ci], y: 34 + step * (idx + 0.5), r });
      });
    });

    return { W, H, colXs, cols, pos };
  }, [graph]);

  const activeNode = graph.nodes.find((n) => n.url === selected) ?? null;

  return (
    <section className="r-sec" aria-labelledby="link-graph-title">
      <div className="r-sec-head">
        <h2 id="link-graph-title">{t.title}</h2>
        <p className="r-sec-sub">{t.sub}</p>
      </div>
      <div className="lg-stats">
        <span><b>{graph.totalPages}</b> {t.pages}</span>
        <span><b>{graph.totalEdges}</b> {t.links}</span>
        <span><b>{graph.maxDepth}</b> {t.depth}</span>
        <span className={graph.orphanCount > 0 ? "bad" : undefined}><b>{graph.orphanCount}</b> {t.orphans}</span>
      </div>
      <div className="lg-wrap">
        <svg viewBox={`0 0 ${layout.W} ${layout.H}`} className="lg-svg" role="img" aria-label={t.title}>
          {["0", "1", "2", "3+", t.orphanCol].map((lbl, i) => (
            <text key={lbl} x={layout.colXs[i]} y={16} textAnchor="middle" className="lg-col-lbl">
              {lbl}
            </text>
          ))}
          {graph.edges.map((e, idx) => {
            const a = layout.pos.get(e.from);
            const b = layout.pos.get(e.to);
            if (!a || !b) return null;
            const hi = selected === e.from || selected === e.to;
            return (
              <line
                key={idx}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                className={hi ? "lg-edge hi" : "lg-edge"}
              />
            );
          })}
          {graph.nodes.map((n) => {
            const p = layout.pos.get(n.url);
            if (!p) return null;
            const isSel = selected === n.url;
            return (
              <g
                key={n.url}
                className={`lg-node${n.orphan ? " orphan" : ""}${isSel ? " sel" : ""}`}
                onClick={() => setSelected(n.url)}
                tabIndex={0}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    setSelected(n.url);
                  }
                }}
                role="button"
                aria-label={`${n.path} (${t.depthLabel(n.depth)})`}
              >
                <circle cx={p.x} cy={p.y} r={p.r} />
                <title>{`${n.path} · ${t.inlinks(n.inlinks)} · ${t.outlinks(n.outlinks)}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
      {activeNode && (
        <div className="lg-detail">
          <code>{activeNode.path}</code>
          <span>{t.depthLabel(activeNode.depth)}</span>
          <span>{t.inlinks(activeNode.inlinks)}</span>
          <span>{t.outlinks(activeNode.outlinks)}</span>
        </div>
      )}
    </section>
  );
}
