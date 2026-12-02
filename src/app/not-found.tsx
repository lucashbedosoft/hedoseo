import type { Metadata } from "next";
import Link from "next/link";
import { Arrow, Shell } from "@/components/site/Shell";
import { GUIAS } from "@/content/guias";

export const metadata: Metadata = { title: "Página não encontrada", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <Shell>
      <main id="conteudo" tabIndex={-1} className="plain">
        <div className="wrap">
          <p className="eyebrow">Erro 404</p>
          <h1>
            Esta página <em>não existe.</em>
          </h1>
          <p className="lead-p">
            O endereço pode ter mudado ou foi digitado com algum erro. Os caminhos abaixo levam ao que a Hedoseo tem.
          </p>
          <div className="actions">
            <Link className="btn btn-solid" href="/auditoria">
              Analisar meu site grátis <Arrow />
            </Link>
            <Link className="btn btn-ghost" href="/">
              Ir para o início
            </Link>
          </div>
          <ul className="links" aria-label="Guias de SEO">
            {GUIAS.map((g) => (
              <li key={g.slug}>
                <Link href={`/guia/${g.slug}`}>{g.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </Shell>
  );
}
