import type { Metadata } from "next";
import Link from "next/link";
import { Arrow, Shell } from "@/components/site/Shell";

export const metadata: Metadata = { title: "Assinatura recebida", robots: { index: false, follow: false } };

/**
 * back_url do checkout de cartão do Mercado Pago. A confirmação real chega pelo webhook,
 * então esta página não muda nada: só avisa o cliente.
 */
export default function RetornoAssinatura() {
  return (
    <Shell altHref="/en/subscription/return">
      <main id="conteudo" tabIndex={-1} className="plain">
        <div className="wrap">
          <p className="eyebrow">Assinatura</p>
          <h1>
            Recebemos sua <em>assinatura.</em>
          </h1>
          <p className="lead-p">
            Assim que o Mercado Pago confirmar o pagamento, seu plano é liberado sozinho. Isso costuma levar poucos minutos.
          </p>
          <div className="actions">
            <Link className="btn btn-solid" href="/painel">
              Ir para o painel <Arrow />
            </Link>
            <Link className="btn btn-ghost" href="/auditoria">
              Fazer uma auditoria
            </Link>
          </div>
        </div>
      </main>
    </Shell>
  );
}
