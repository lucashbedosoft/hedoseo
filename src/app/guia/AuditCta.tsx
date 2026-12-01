import Link from "next/link";
import { Arrow } from "@/components/site/Shell";

export function AuditCta() {
  return (
    <aside className="g-cta">
      <p className="t">
        Veja os erros de SEO do seu site <em>em 1 minuto.</em>
      </p>
      <p className="d">
        A auditoria grátis da Hedoseo verifica indexação, títulos, links, velocidade e dados estruturados, e mostra o que
        corrigir primeiro.
      </p>
      <Link className="btn btn-solid" href="/auditoria">
        Analisar meu site grátis <Arrow />
      </Link>
    </aside>
  );
}
