import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Assinatura recebida", robots: { index: false, follow: false } };

/**
 * back_url do checkout de cartão do Mercado Pago. A confirmação real chega pelo webhook,
 * então esta página não muda nada: só avisa o cliente. [SUPOSIÇÃO] texto provisório.
 */
export default function RetornoAssinatura() {
  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-16 text-neutral-100">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-semibold">Recebemos sua assinatura</h1>
        <p className="mt-3 text-neutral-400">
          Assim que o Mercado Pago confirmar o pagamento, seu plano é liberado automaticamente. Isso costuma levar
          poucos minutos.
        </p>
        <Link href="/" className="mt-8 inline-block rounded-lg bg-white px-5 py-3 font-medium text-black">
          Voltar para o Hedoseo
        </Link>
      </div>
    </main>
  );
}
