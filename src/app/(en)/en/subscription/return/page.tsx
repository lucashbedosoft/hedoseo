import type { Metadata } from "next";
import Link from "next/link";
import { Arrow, Shell } from "@/components/site/Shell";

export const metadata: Metadata = { title: "Subscription received", robots: { index: false, follow: false } };

/**
 * back_url of the Mercado Pago card checkout for English visitors. The real confirmation
 * arrives via webhook, so this page changes nothing: it only tells the customer what happens next.
 */
export default function SubscriptionReturn() {
  return (
    <Shell lang="en" altHref="/assinatura/retorno">
      <main id="conteudo" tabIndex={-1} className="plain">
        <div className="wrap">
          <p className="eyebrow">Subscription</p>
          <h1>
            We got your <em>subscription.</em>
          </h1>
          <p className="lead-p">
            As soon as Mercado Pago confirms the payment, your plan unlocks on its own. This usually takes a few minutes.
            Your card is charged in Brazilian reais (BRL); your bank converts it to your currency.
          </p>
          <div className="actions">
            <Link className="btn btn-solid" href="/en/dashboard">
              Go to dashboard <Arrow />
            </Link>
            <Link className="btn btn-ghost" href="/en/audit">
              Run an audit
            </Link>
          </div>
        </div>
      </main>
    </Shell>
  );
}
