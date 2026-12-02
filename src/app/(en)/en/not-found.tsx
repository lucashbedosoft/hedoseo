import type { Metadata } from "next";
import Link from "next/link";
import { Arrow, Shell } from "@/components/site/Shell";
import { GUIDES_EN, guidePathEn } from "@/content/guides-en";
import { href } from "@/lib/i18n";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <Shell lang="en">
      <main id="conteudo" tabIndex={-1} className="plain">
        <div className="wrap">
          <p className="eyebrow">Error 404</p>
          <h1>
            This page <em>doesn&apos;t exist.</em>
          </h1>
          <p className="lead-p">
            The address may have changed, or there may be a typo in it. The links below take you to what Hedoseo has.
          </p>
          <div className="actions">
            <Link className="btn btn-solid" href={href("en", "audit")}>
              Audit my site for free <Arrow />
            </Link>
            <Link className="btn btn-ghost" href={href("en", "home")}>
              Go to the home page
            </Link>
          </div>
          <ul className="links" aria-label="SEO guides">
            {GUIDES_EN.map((g) => (
              <li key={g.slug}>
                <Link href={guidePathEn(g.slug)}>{g.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </Shell>
  );
}
