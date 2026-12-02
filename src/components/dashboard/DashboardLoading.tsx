import type { Lang } from "@/lib/lang";

/**
 * Aparece na hora em que se clica num link do painel, enquanto o servidor monta a página.
 * Sem isso, o clique parecia não ter feito nada até a página nova chegar.
 */
export function DashboardLoading({ lang }: { lang: Lang }) {
  return (
    <section aria-busy="true" aria-live="polite" className="dash-loading">
      <div className="app-head">
        <p className="eyebrow">{lang === "en" ? "Dashboard" : "Painel"}</p>
        <p className="sub">{lang === "en" ? "Loading…" : "Carregando…"}</p>
      </div>
      <div className="dash-skel" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </section>
  );
}
