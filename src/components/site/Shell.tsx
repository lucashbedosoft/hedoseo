import Link from "next/link";
import { fontVars } from "./fonts";
import "@/components/hedo/hedo.css";
import "./site.css";

/*
 * Cabeçalho e rodapé das páginas fora da home (guias, login, 404, retorno da assinatura), no visual da home.
 * Links para "/" usam <a> comum: a home é HTML estático (public/landing.html) e o <Link> do Next
 * tentaria buscá-la como página React, o que dá 404 no console.
 */

export const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

type Current = "guia" | "precos" | "entrar";

export function Shell({
  children,
  className = "",
  current,
}: {
  children: React.ReactNode;
  className?: string;
  current?: Current;
}) {
  const here = (c: Current) => (current === c ? ("page" as const) : undefined);
  return (
    <div className={`${fontVars} hp ${className}`.trim()}>
      <a className="skip" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="top">
        <a className="logo" href="/">
          <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" strokeWidth="2" />
            <circle cx="21.5" cy="5" r="2.2" fill="#c2a878" />
          </svg>
          <b>HEDOSEO</b>
        </a>
        <nav className="nav" aria-label="Principal">
          <Link className="hide-m" href="/auditoria">
            Auditoria
          </Link>
          <Link className="hide-m" href="/guia" aria-current={here("guia")}>
            Guias
          </Link>
          <Link href="/precos" aria-current={here("precos")}>
            Planos
          </Link>
          <Link href="/entrar?next=%2Fpainel" aria-current={here("entrar")}>
            Entrar
          </Link>
        </nav>
        <Link className="corner" href="/auditoria">
          <span>Analisar grátis</span>
        </Link>
      </header>
      {children}
      <footer>
        <div className="wrap">
          <span>© 2026 Hedoseo</span>
          <nav aria-label="Links do rodapé">
            <Link href="/auditoria">Auditoria de SEO grátis</Link>
            <Link href="/precos">Planos</Link>
            <Link href="/guia">Guias de SEO</Link>
            <Link href="/sobre">Sobre</Link>
            <Link href="/termos">Termos</Link>
            <Link href="/privacidade">Privacidade</Link>
            <a href="/">Início</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
