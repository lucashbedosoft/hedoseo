import type { Metadata } from "next";
import { Shell } from "@/components/site/Shell";
import { ReturnStatus } from "./ReturnStatus";

export const metadata: Metadata = { title: "Assinatura recebida", robots: { index: false, follow: false } };

/**
 * Página de volta do checkout. A confirmação real chega pelo webhook da Kiwify; aqui o navegador
 * consulta o plano a cada 5 s e orienta a usar o mesmo e-mail da compra.
 */
export default function RetornoAssinatura() {
  return (
    <Shell altHref="/en/subscription/return" paper>
      <main id="conteudo" tabIndex={-1} className="plain paper">
        <div className="wrap">
          <p className="eyebrow">Assinatura</p>
          <h1>
            Recebemos o seu <em>pedido.</em>
          </h1>
          <p className="lead-p">
            Assim que a Kiwify confirmar o pagamento, o plano é liberado sozinho na conta com o mesmo e-mail da compra.
            Isso costuma levar poucos minutos.
          </p>
          <ReturnStatus lang="pt" />
        </div>
      </main>
    </Shell>
  );
}
