import { PIX_PERIOD_DAYS, PLANS } from "@/lib/billing/plans";

/** Página de preços provisória (a interface definitiva substitui). Lê os mesmos PLANS da cobrança. */
export default function Precos() {
  const fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-16 text-neutral-100">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-3xl font-semibold">Planos</h1>
        <p className="mt-2 text-neutral-400">
          Cartão renova todo mês. Pix libera {PIX_PERIOD_DAYS} dias por pagamento, sem renovação automática.
        </p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-3">
          {Object.values(PLANS).map((p) => (
            <li key={p.id} className="rounded-xl border border-neutral-800 p-6">
              <h2 className="text-xl font-semibold">{p.name}</h2>
              <p className="mt-2 text-3xl font-bold">
                {p.priceBRL === 0 ? "R$ 0" : fmt.format(p.priceBRL)}
                <span className="text-base font-normal text-neutral-500">/mês</span>
              </p>
              <ul className="mt-4 space-y-1 text-sm text-neutral-300">
                <li>{p.limits.auditsPerMonth} auditorias por mês</li>
                <li>até {p.limits.maxPagesPerAudit} páginas por auditoria</li>
                <li>{p.limits.maxSitesPerMonth === 1 ? "1 site" : `${p.limits.maxSitesPerMonth} sites`} por mês</li>
                {p.limits.whiteLabel && <li>relatórios com a sua marca</li>}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
