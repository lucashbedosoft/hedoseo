export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export const hostOf = (url: string) => new URL(url).host;

export function scoreColor(score: number) {
  return score >= 80 ? "text-emerald-400" : score >= 50 ? "text-amber-300" : "text-red-400";
}

export function Delta({ value }: { value: number | null }) {
  if (value === null || value === 0) return null;
  return <span className={value > 0 ? "text-emerald-400" : "text-red-400"}>{value > 0 ? `+${value}` : value}</span>;
}
