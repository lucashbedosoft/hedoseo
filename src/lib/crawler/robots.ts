import type { RobotsInfo } from "./types";

/**
 * Parser simplificado de robots.txt: escolhe o grupo do nosso user-agent ou "*"
 * e aplica a regra de maior prefixo (como o Google), com suporte a "*" e "$".
 */
export function parseRobots(url: string, status: number, body: string, userAgent: string): RobotsInfo {
  const exists = status >= 200 && status < 300;
  const sitemaps: string[] = [];
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let current: (typeof groups)[number] | null = null;
  let lastWasAgent = false;

  for (const rawLine of exists ? body.split(/\r?\n/) : []) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "sitemap") {
      if (value) sitemaps.push(value);
      continue;
    }
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (current && (key === "allow" || key === "disallow")) {
      if (key === "disallow" && value === "") continue; // "Disallow:" vazio = libera tudo
      current.rules.push({ allow: key === "allow", path: value });
    }
  }

  const token = userAgent.split("/")[0].toLowerCase();
  const group =
    groups.find((g) => g.agents.some((a) => a !== "*" && token.includes(a))) ??
    groups.find((g) => g.agents.includes("*"));

  return { url, status, exists, body: exists ? body : "", sitemaps, rules: group?.rules ?? [] };
}

function ruleToRegex(path: string): RegExp {
  const anchored = path.endsWith("$");
  const p = anchored ? path.slice(0, -1) : path;
  const escaped = p.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}${anchored ? "$" : ""}`);
}

export function isAllowedByRobots(robots: RobotsInfo, url: string): boolean {
  const u = new URL(url);
  const target = u.pathname + u.search;
  let best: { allow: boolean; len: number } | null = null;
  for (const r of robots.rules) {
    if (ruleToRegex(r.path).test(target)) {
      const len = r.path.length;
      if (!best || len > best.len || (len === best.len && r.allow)) best = { allow: r.allow, len };
    }
  }
  return best ? best.allow : true;
}
