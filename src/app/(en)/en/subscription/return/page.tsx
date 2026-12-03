import type { Metadata } from "next";
import { Shell } from "@/components/site/Shell";
import { ReturnStatus } from "@/app/(pt)/assinatura/retorno/ReturnStatus";

export const metadata: Metadata = { title: "Subscription received", robots: { index: false, follow: false } };

/**
 * Return page of the checkout for English visitors. The real confirmation arrives via Kiwify's webhook;
 * here the browser checks the plan every 5 s and reminds the customer to use the same email.
 */
export default function SubscriptionReturn() {
  return (
    <Shell lang="en" altHref="/assinatura/retorno" paper>
      <main id="conteudo" tabIndex={-1} className="plain paper">
        <div className="wrap">
          <p className="eyebrow">Subscription</p>
          <h1>
            We got your <em>order.</em>
          </h1>
          <p className="lead-p">
            As soon as Kiwify confirms the payment, the plan unlocks on its own on the account with the same email as the
            purchase. This usually takes a few minutes. You&apos;re charged in Brazilian reais (BRL); your bank converts it.
          </p>
          <ReturnStatus lang="en" />
        </div>
      </main>
    </Shell>
  );
}
