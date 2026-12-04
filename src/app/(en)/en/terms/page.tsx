import type { Metadata } from "next";
import Link from "next/link";
import { Legal, Mail } from "@/components/site/Legal";
import { href, languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_HOST } from "@/lib/site";

const PATH = href("en", "terms");

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using Hedoseo: SEO audits, plans, payment, cancellation and responsibilities.",
  alternates: { canonical: PATH, languages: languageAlternatesEn(PATH) },
  openGraph: { ...ogBase("en"), url: PATH, title: "Terms of use | Hedoseo" },
};

export default function Terms() {
  return (
    <Legal lang="en" name="Terms of use" path="/en/terms" altHref={href("pt", "terms")} title={<>Terms of <em>use</em></>}>
      <p>
        These terms apply to anyone who uses the {SITE_HOST} website and Hedoseo&apos;s services. Hedoseo is run by an
        individual based in Brazil. By creating an account or running an audit, you agree to the terms below. Questions:{" "}
        <Mail />.
      </p>

      <h2>1. What Hedoseo does</h2>
      <p>
        Hedoseo visits the public pages of a website, points out technical SEO problems and suggests how to fix them, with
        code snippets, prompts for AI tools and an estimate of how much those problems may cost each month.
      </p>
      <p>
        The results are automated and meant as guidance. The cost estimate is a calculation based on assumptions, not a
        revenue promise. We don&apos;t guarantee any ranking on Google, Bing or any other search engine.
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>You must provide a valid email address and keep your password secret.</li>
        <li>You are responsible for everything done with your account.</li>
        <li>You must be 18 or older to use Hedoseo, or have permission from a parent or guardian.</li>
      </ul>

      <h2>3. Acceptable use</h2>
      <p>You may audit your own sites and those of clients who have authorized it. You may not:</p>
      <ul>
        <li>use Hedoseo to overload, attack or test the security of third-party sites;</li>
        <li>try to get around plan limits, for example by creating multiple free accounts;</li>
        <li>resell access to your account or copy the tool through automated means.</li>
      </ul>
      <p>Accounts that do any of this may be suspended.</p>

      <h2>4. Plans and payment</h2>
      <p>
        Plans, limits and prices are listed on the <Link href={href("en", "pricing")}>pricing page</Link>. The Free plan
        doesn&apos;t require a card. On this English site, paid plans are processed by Stripe and charged in US dollars (USD), with
        instant activation. The subscription renews automatically (every month, or once a year on the annual plan) until you
        cancel, and you can cancel at any time in the Stripe customer portal, which you can open from your dashboard.
        (Customers in Brazil pay in reais through Kiwify on the Portuguese site, under the terms published there.)
      </p>
      <p>
        If your card is in another currency, your card issuer sets the exchange rate and any fees. If a plan&apos;s price
        changes, we will email you at least 30 days in advance, and the new price only applies from your next renewal.
      </p>

      <h2>5. Cancellation and refunds</h2>
      <p>
        You can cancel at any time, from your dashboard (through the Stripe customer portal) or by writing to <Mail />. Your plan stays active until the end of
        the period you already paid for and then reverts to Free.
      </p>
      <p>
        Under Brazil&apos;s Consumer Protection Code, you can withdraw from your first purchase within 7 days and get your
        money back. Just ask by email within that period.
      </p>

      <h2>6. Availability</h2>
      <p>
        We work to keep Hedoseo online, but there may be downtime for maintenance or because of failures in services we
        rely on. Some sites block automated visits, and in those cases the audit may be incomplete.
      </p>

      <h2>7. Liability</h2>
      <p>
        Review every fix before applying it and keep a backup of your site. Hedoseo is not responsible for changes made to
        your site, by you or by an AI, based on its suggestions. Nothing in these terms limits rights that the law grants
        to consumers.
      </p>

      <h2>8. Your data</h2>
      <p>
        What we collect and why is explained in the <Link href={href("en", "privacy")}>Privacy policy</Link>.
      </p>

      <h2>9. Changes to these terms</h2>
      <p>
        If these terms change, the date at the top of the page changes too. Account holders are notified of significant
        changes by email.
      </p>

      <h2>10. Governing law and jurisdiction</h2>
      <p>
        These terms are governed by Brazilian law. Disputes will be heard in the courts of the consumer&apos;s place of
        residence.
      </p>
    </Legal>
  );
}
