import type { AuditComparison } from "./history/compare";
import type { Lang } from "./lang";

/**
 * Envio de e-mail pela API HTTP do Resend [SUPOSIÇÃO: provedor].
 * Sem RESEND_API_KEY o envio é pulado e logado (útil em dev).
 */
export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ALERT_EMAIL_FROM ?? "Hedoseo <alertas@hedoseo.com.br>";
  if (!key) {
    console.warn(`[email] RESEND_API_KEY ausente, e-mail para ${msg.to} não enviado: ${msg.subject}`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
  });
  if (!res.ok) {
    console.error(`[email] Resend respondeu ${res.status}: ${await res.text().catch(() => "")}`);
    return false;
  }
  return true;
}

/** "1 página", "3 páginas" */
const paginas = (n: number) => `${n} ${n === 1 ? "página" : "páginas"}`;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Monta o e-mail de alerta da reauditoria semanal. Pura, testável. */
export function buildAlertEmail(params: { siteUrl: string; comparison: AuditComparison; historyUrl: string; lang?: Lang }) {
  if (params.lang === "en") return buildAlertEmailEn(params);
  const { siteUrl, comparison: c, historyUrl } = params;
  const host = new URL(siteUrl).host;
  const delta = c.scoreDelta > 0 ? `+${c.scoreDelta}` : String(c.scoreDelta);
  const newCritical = c.newIssues.filter((i) => i.severity === "critical");
  const ai = c.aiRegressions ?? [];
  const subject =
    newCritical.length > 0
      ? `${host}: ${newCritical.length === 1 ? "1 problema crítico novo" : `${newCritical.length} problemas críticos novos`}`
      : ai.length > 0
        ? `${host}: uma mudança no site atrapalha ChatGPT e Perplexity de citar você`
        : `${host}: nota de SEO caiu para ${c.currentScore} (${delta})`;

  const lines = [
    `Reauditoria semanal de ${host}`,
    `Nota: ${c.previousScore} → ${c.currentScore} (${delta})`,
    "",
    ...(ai.length
      ? ["Visibilidade em IAs (ChatGPT, Perplexity, Gemini) piorou:", ...ai.map((i) => `- ${i.title}`), ""]
      : []),
    ...(c.newIssues.length
      ? ["Problemas novos:", ...c.newIssues.map((i) => `- [${i.severity}] ${i.title} (${paginas(i.affectedUrls.length)})`)]
      : []),
    ...(c.worsenedIssues.length
      ? ["", "Pioraram:", ...c.worsenedIssues.map((w) => `- ${w.issue.title}: ${w.previousCount} → ${paginas(w.issue.affectedUrls.length)}`)]
      : []),
    ...(c.resolvedIssues.length ? ["", `Resolvidos: ${c.resolvedIssues.length}`] : []),
    "",
    `Ver histórico: ${historyUrl}`,
  ];

  const li = (s: string) => `<li>${esc(s)}</li>`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px">
<h2 style="margin:0 0 8px">Reauditoria semanal de ${esc(host)}</h2>
<p style="font-size:18px">Nota: <b>${c.previousScore} → ${c.currentScore}</b> (${esc(delta)})</p>
${ai.length ? `<h3>Visibilidade em IAs piorou</h3><p>Uma mudança recente no site atrapalha ChatGPT, Perplexity e Gemini de ler ou citar suas páginas:</p><ul>${ai.map((i) => li(i.title)).join("")}</ul>` : ""}
${c.newIssues.length ? `<h3>Problemas novos</h3><ul>${c.newIssues.map((i) => li(`[${i.severity}] ${i.title} (${paginas(i.affectedUrls.length)})`)).join("")}</ul>` : ""}
${c.worsenedIssues.length ? `<h3>Pioraram</h3><ul>${c.worsenedIssues.map((w) => li(`${w.issue.title}: ${w.previousCount} → ${paginas(w.issue.affectedUrls.length)}`)).join("")}</ul>` : ""}
${c.resolvedIssues.length ? `<p>Resolvidos desde a última auditoria: ${c.resolvedIssues.length}</p>` : ""}
<p><a href="${esc(historyUrl)}">Ver histórico completo</a></p>
<p style="color:#888;font-size:12px">Você recebe este alerta porque ativou alertas para este site no Hedoseo.</p>
</div>`;
  return { subject, html, text: lines.join("\n") };
}

const pages = (n: number) => `${n} ${n === 1 ? "page" : "pages"}`;

/** O mesmo e-mail em inglês (contas do site em /en). */
function buildAlertEmailEn(params: { siteUrl: string; comparison: AuditComparison; historyUrl: string }) {
  const { siteUrl, comparison: c, historyUrl } = params;
  const host = new URL(siteUrl).host;
  const delta = c.scoreDelta > 0 ? `+${c.scoreDelta}` : String(c.scoreDelta);
  const newCritical = c.newIssues.filter((i) => i.severity === "critical");
  const ai = c.aiRegressions ?? [];
  const subject =
    newCritical.length > 0
      ? `${host}: ${newCritical.length} new critical ${newCritical.length === 1 ? "problem" : "problems"}`
      : ai.length > 0
        ? `${host}: a change on your site is keeping ChatGPT and Perplexity from citing you`
        : `${host}: SEO score dropped to ${c.currentScore} (${delta})`;

  const lines = [
    `Weekly re-audit of ${host}`,
    `Score: ${c.previousScore} → ${c.currentScore} (${delta})`,
    "",
    ...(ai.length
      ? ["Visibility in AI tools (ChatGPT, Perplexity, Gemini) got worse:", ...ai.map((i) => `- ${i.title}`), ""]
      : []),
    ...(c.newIssues.length
      ? ["New problems:", ...c.newIssues.map((i) => `- [${i.severity}] ${i.title} (${pages(i.affectedUrls.length)})`)]
      : []),
    ...(c.worsenedIssues.length
      ? ["", "Got worse:", ...c.worsenedIssues.map((w) => `- ${w.issue.title}: ${w.previousCount} → ${pages(w.issue.affectedUrls.length)}`)]
      : []),
    ...(c.resolvedIssues.length ? ["", `Fixed: ${c.resolvedIssues.length}`] : []),
    "",
    `View history: ${historyUrl}`,
  ];

  const li = (s: string) => `<li>${esc(s)}</li>`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px">
<h2 style="margin:0 0 8px">Weekly re-audit of ${esc(host)}</h2>
<p style="font-size:18px">Score: <b>${c.previousScore} → ${c.currentScore}</b> (${esc(delta)})</p>
${ai.length ? `<h3>Visibility in AI tools got worse</h3><p>A recent change on your site is keeping ChatGPT, Perplexity and Gemini from reading or citing your pages:</p><ul>${ai.map((i) => li(i.title)).join("")}</ul>` : ""}
${c.newIssues.length ? `<h3>New problems</h3><ul>${c.newIssues.map((i) => li(`[${i.severity}] ${i.title} (${pages(i.affectedUrls.length)})`)).join("")}</ul>` : ""}
${c.worsenedIssues.length ? `<h3>Got worse</h3><ul>${c.worsenedIssues.map((w) => li(`${w.issue.title}: ${w.previousCount} → ${pages(w.issue.affectedUrls.length)}`)).join("")}</ul>` : ""}
${c.resolvedIssues.length ? `<p>Fixed since the last audit: ${c.resolvedIssues.length}</p>` : ""}
<p><a href="${esc(historyUrl)}">View full history</a></p>
<p style="color:#888;font-size:12px">You're getting this alert because you turned on alerts for this site in Hedoseo.</p>
</div>`;
  return { subject, html, text: lines.join("\n") };
}
