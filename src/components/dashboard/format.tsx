import type { Lang } from "@/lib/lang";

export const fmtDate = (iso: string, lang: Lang = "pt") =>
  new Date(iso).toLocaleString(lang === "en" ? "en-US" : "pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export const hostOf = (url: string) => new URL(url).host;

/** Classe de tom da nota no sistema visual (good, mid ou bad): as mesmas faixas do relatório. */
export { scoreTone } from "@/lib/report-meta";

export function Delta({ value }: { value: number | null }) {
  if (value === null || value === 0) return null;
  return <span className={`delta ${value > 0 ? "up" : "down"}`}>{value > 0 ? `+${value}` : value}</span>;
}
