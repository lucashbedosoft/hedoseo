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
            O endereço pode ter mudado ou foi digitado com algum erro. Se você veio analisar um site, dá para começar daqui mesmo.
          </p>
          <form className="nf-form" action="/auditoria" method="get" role="search" aria-label="Analisar um site">
            <label htmlFor="nf-url" className="vlabel">
              Quer analisar um site? Cole o endereço
            </label>
            <div className="nf-field">
              <input id="nf-url" name="url" type="text" inputMode="url" autoComplete="url" placeholder="seusite.com.br" required />
              <button type="submit" className="btn btn-solid">
                Analisar grátis <Arrow />
              </button>
            </div>
          </form>
          <div className="actions">
            <a className="btn btn-ghost" href="/">
              Ir para o início
            </a>
            <Link className="btn btn-ghost" href="/precos">
              Ver planos
            </Link>
          </div>
          <h2 className="nf-h2">Leia também</h2>
          <ul className="links">
            {GUIAS.map((g) => (
              <li key={g.slug}>
                <Link href={`/guia/${g.slug}`}>{g.title}</Link>
              </li>
            ))}
            <li>
              <Link href="/sobre">Sobre a Hedoseo e como a auditoria funciona</Link>
            </li>
          </ul>
        </div>
      </main>
    </Shell>
  );
}
