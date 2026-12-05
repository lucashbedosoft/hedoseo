import type { CrawlResult, PageData } from "./crawler/types";
import type { InternalLinkGraph, LinkGraphEdge, LinkGraphNode } from "./report-types";

const MAX_GRAPH_NODES = 40;
const MAX_GRAPH_EDGES = 160;

function pathOf(raw: string): string {
  try {
    const u = new URL(raw);
    return (u.pathname || "/") + (u.search || "");
  } catch {
    return raw;
  }
}

export function buildInternalLinkGraph(crawl: CrawlResult): InternalLinkGraph | undefined {
  const htmlPages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  if (htmlPages.length < 2) return undefined;

  const byUrl = new Map<string, PageData>();
  for (const p of htmlPages) {
    byUrl.set(p.url, p);
    byUrl.set(p.fetch.url, p);
  }

  const adj = new Map<string, Set<string>>();
  const inCount = new Map<string, number>();
  for (const p of htmlPages) {
    adj.set(p.url, new Set());
    inCount.set(p.url, 0);
  }

  for (const p of htmlPages) {
    const out = adj.get(p.url)!;
    for (const l of p.links) {
      if (!l.internal) continue;
      const target = byUrl.get(l.url);
      if (!target || target.url === p.url) continue;
      if (!out.has(target.url)) {
        out.add(target.url);
        inCount.set(target.url, (inCount.get(target.url) ?? 0) + 1);
      }
    }
  }

  const home = htmlPages.find((p) => p.depth === 0) ?? htmlPages[0];
  const depth = new Map<string, number>([[home.url, 0]]);
  const queue = [home.url];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const d = depth.get(cur)!;
    for (const next of adj.get(cur) ?? []) {
      if (!depth.has(next)) {
        depth.set(next, d + 1);
        queue.push(next);
      }
    }
  }

  let maxDepth = 0;
  let orphanCount = 0;
  const allNodes: LinkGraphNode[] = htmlPages.map((p) => {
    const d = depth.get(p.url);
    const inlinks = inCount.get(p.url) ?? 0;
    const outlinks = adj.get(p.url)?.size ?? 0;
    const orphan = p.url !== home.url && (d === undefined || inlinks === 0);
    if (d !== undefined && d > maxDepth) maxDepth = d;
    if (orphan) orphanCount += 1;
    return {
      url: p.url,
      path: pathOf(p.url),
      depth: d ?? 99,
      inlinks,
      outlinks,
      ...(orphan && { orphan: true }),
    };
  });

  const sorted = allNodes.slice().sort((a, b) => {
    if (a.url === home.url) return -1;
    if (b.url === home.url) return 1;
    if (Boolean(a.orphan) !== Boolean(b.orphan)) return a.orphan ? -1 : 1;
    return b.inlinks - a.inlinks || a.depth - b.depth;
  });

  const nodes = sorted.slice(0, MAX_GRAPH_NODES);
  const kept = new Set(nodes.map((n) => n.url));
  const edges: LinkGraphEdge[] = [];
  let totalEdges = 0;

  for (const [from, targets] of adj.entries()) {
    totalEdges += targets.size;
    if (!kept.has(from)) continue;
    for (const to of targets) {
      if (!kept.has(to)) continue;
      if (edges.length < MAX_GRAPH_EDGES) edges.push({ from, to });
    }
  }

  return {
    totalPages: htmlPages.length,
    totalEdges,
    maxDepth,
    orphanCount,
    nodes,
    edges,
  };
}
