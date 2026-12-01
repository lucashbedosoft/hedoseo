/** Roda uma auditoria pelo terminal: npm run audit -- https://exemplo.com */
import { runAudit } from "../src/lib/audit";

const url = process.argv[2];
if (!url) {
  console.error("Uso: npm run audit -- <url> [maxPages]");
  process.exit(1);
}
const maxPages = Number(process.argv.slice(3).find((a) => /^\d+$/.test(a)) ?? 30);
const t = Date.now();
// --no-guard: pula a checagem de DNS anti-SSRF (útil atrás de proxy sem DNS local). Nunca use no servidor.
runAudit(url, { maxPages, allowPrivateHosts: process.argv.includes("--no-guard") }).then((r) => {
  console.log(`\n${r.url}  nota ${r.score}/100  ${r.pagesCrawled} páginas  ${((Date.now() - t) / 1000).toFixed(1)}s\n`);
  for (const c of r.categories) console.log(`  ${c.category.padEnd(16)} ${c.score}`);
  console.log("");
  for (const i of r.issues) console.log(`  [${i.severity}] ${i.title} (${i.affectedUrls.length})`);
  if (process.argv.includes("--json")) console.log(JSON.stringify(r, null, 2));
});
