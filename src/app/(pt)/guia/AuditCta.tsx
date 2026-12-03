import Link from "next/link";
import { Arrow } from "@/components/site/Shell";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";

export function AuditCta({ lang = "pt" }: { lang?: Lang }) {
  if (lang === "en")
    return (
      <aside className="g-cta">
        <p className="t">
          See your site&apos;s technical SEO errors <em>in about a minute.</em>
        </p>
        <p className="d">
          The free Hedoseo audit checks indexing, titles, links, speed and structured data, with no sign-up, and shows
          you what to fix first.
        </p>
        <Link className="btn btn-solid" href={href("en", "audit")}>
          Audit my site for free <Arrow />
        </Link>
      </aside>
    );
  return (
    <aside className="g-cta">
      <p className="t">
        Veja os erros de SEO técnico do seu site <em>em cerca de um minuto.</em>
      </p>
      <p className="d">
        A auditoria grátis da Hedoseo verifica indexação, títulos, links, velocidade e dados estruturados, sem cadastro,
        e mostra o que corrigir primeiro.
      </p>
      <Link className="btn btn-solid" href="/auditoria">
        Analisar meu site grátis <Arrow />
      </Link>
    </aside>
  );
}
