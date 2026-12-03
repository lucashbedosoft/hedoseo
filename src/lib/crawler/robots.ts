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

  // BOM no início do arquivo (comum em robots.txt salvo no Windows) não faz parte da primeira linha
  for (const rawLine of exists ? body.replace(/^\uFEFF/, "").split(/\r?\n/) : []) {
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

  return { url, status, exists, body: exists ? body : "", sitemaps, rules: group?.rules ?? [], groups };
}

function ruleToRegex(path: string): RegExp {
  const anchored = path.endsWith("$");
  const p = anchored ? path.slice(0, -1) : path;
  const escaped = p.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}${anchored ? "$" : ""}`);
}

/** Regras que valem para um robô específico (ex: "gptbot"), caindo para o grupo "*". */
export function rulesFor(robots: RobotsInfo, agent: string): { allow: boolean; path: string }[] {
  const a = agent.toLowerCase();
  const groups = robots.groups ?? [];
  return (
    groups.find((g) => g.agents.includes(a))?.rules ?? groups.find((g) => g.agents.includes("*"))?.rules ?? []
  );
}

/** O robô tem um grupo só dele no robots.txt (não está só herdando o "*"). */
export function hasOwnGroup(robots: RobotsInfo, agent: string): boolean {
  return (robots.groups ?? []).some((g) => g.agents.includes(agent.toLowerCase()));
}

export function isAllowedByRobots(robots: RobotsInfo, url: string, rules = robots.rules): boolean {
  const rule = decidingRule(robots, url, rules);
  return rule ? rule.allow : true;
}

/**
 * A regra do robots.txt que decide se a URL pode ser rastreada (a de maior prefixo; no empate,
 * Allow vence), ou null se nenhuma casa. Serve para mostrar ao usuário a linha exata que bloqueia.
 */
export function decidingRule(
  robots: RobotsInfo,
  url: string,
  rules = robots.rules,
): { allow: boolean; path: string } | null {
  const u = new URL(url);
  const target = u.pathname + u.search;
  let best: { allow: boolean; path: string } | null = null;
  for (const r of rules) {
    if (ruleToRegex(r.path).test(target)) {
      if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
    }
  }
  return best;
}
