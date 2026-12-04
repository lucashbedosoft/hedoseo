import type { Metadata } from "next";
import Link from "next/link";
import { Legal, Mail } from "@/components/site/Legal";
import { href, languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";

const PATH = href("en", "privacy");

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "What data Hedoseo collects, why, who it is shared with and how to request access or deletion under Brazil's LGPD.",
  alternates: { canonical: PATH, languages: languageAlternatesEn(PATH) },
  openGraph: { ...ogBase("en"), url: PATH, title: "Privacy policy | Hedoseo" },
};

export default function Privacy() {
  return (
    <Legal lang="en" name="Privacy policy" path="/en/privacy" altHref={href("pt", "privacy")} title={<>Privacy <em>policy</em></>}>
      <p>
        This policy explains what personal data Hedoseo processes and why, in accordance with Brazil&apos;s General Data
        Protection Law (LGPD, Law 13.709/2018). Hedoseo is run by an individual based in Brazil, who is the data
        controller. For any privacy matter, contact <Mail />.
      </p>

      <h2>1. What we collect</h2>
      <ul>
        <li>
          <strong>Account:</strong> email address and password. The password is stored encrypted by Supabase, and we
          have no access to it.
        </li>
        <li>
          <strong>Audits:</strong> the addresses of the sites you analyze and the results, to build your history and run
          the weekly re-audit.
        </li>
        <li>
          <strong>Free audit:</strong> if you leave your email after the analysis, we keep the email, the analyzed site
          and the score, to send you the summary and talk to you about Hedoseo. To stop receiving emails, reply to any of
          them with &quot;STOP&quot;.
        </li>
        <li>
          <strong>Subscription:</strong> plan, payment status and Stripe identifiers (customer and subscription).
          Payments are processed by Stripe, which handles your card details, billing details such as name, email and
          billing address, and the payment history and fraud-prevention data needed to charge you. Card details never
          pass through our servers; we only receive the status of the payment.
        </li>
        <li>
          <strong>Technical data:</strong> IP address and access logs, used for security and to prevent abuse. Hedoseo
          does not use advertising cookies or third-party tracking tools.
        </li>
      </ul>

      <h2>2. How we use it</h2>
      <ul>
        <li>to provide the service you signed up for (legal basis: performance of a contract);</li>
        <li>to send emails about your account, audit alerts and billing notices (performance of a contract);</li>
        <li>to send the free audit summary to whoever left their email and tell them about Hedoseo (consent);</li>
        <li>to prevent fraud and abuse, such as excessive audits (legitimate interest);</li>
        <li>
          to meet legal obligations, such as keeping access logs for 6 months as required by Brazil&apos;s Internet Civil
          Rights Framework (Marco Civil da Internet).
        </li>
      </ul>
      <p>We do not sell personal data, and we do not use your data for advertising.</p>

      <h2>3. Cookies</h2>
      <p>
        We only use the cookies needed to keep you signed in. Without them, login doesn&apos;t work. There are no
        analytics or advertising cookies.
      </p>

      <h2>4. Who we share it with</h2>
      <p>Only with the services that make Hedoseo work, and only what each one needs:</p>
      <ul>
        <li>Vercel: website hosting;</li>
        <li>Supabase: login and database;</li>
        <li>Stripe: payments in US dollars (card), subscription billing and the customer portal;</li>
        <li>Resend: sending emails.</li>
      </ul>
      <p>
        Some of these services store data outside Brazil, with the safeguards required by the LGPD. We may also hand data
        over to authorities when the law requires it.
      </p>

      <h2>5. How long we keep it</h2>
      <p>
        Account and audit data are kept for as long as the account exists. If you ask for deletion, we delete it within 30
        days, except for what the law requires us to keep longer, such as payment records.
      </p>

      <h2>6. Your rights</h2>
      <p>
        At any time, you can ask for: confirmation that we process your data, access to it, correction, deletion,
        portability, information about who we share it with, and withdrawal of consent. Write to <Mail /> from the email
        address on your account. We reply within 15 days. You can also file a complaint with Brazil&apos;s National Data
        Protection Authority (ANPD).
      </p>

      <h2>7. Security</h2>
      <p>
        The site uses HTTPS, passwords are stored encrypted, and database access is restricted to the server. If an
        incident occurs that could put you at risk, we will notify you and the ANPD.
      </p>

      <h2>8. Changes</h2>
      <p>
        If this policy changes, the date at the top changes too, and significant changes are announced by email. See also
        the <Link href={href("en", "terms")}>Terms of use</Link>.
      </p>
    </Legal>
  );
}
