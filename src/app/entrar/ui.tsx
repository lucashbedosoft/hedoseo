import Link from "next/link";

export const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

/** Cabeçalho e rodapé iguais aos de /precos. */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="hp auth">
      <header className="top">
        <Link className="logo" href="/" aria-label="Hedoseo, início">
          <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" strokeWidth="2" />
            <circle cx="21.5" cy="5" r="2.2" fill="#c2a878" />
          </svg>
          <span>
            <b>HEDOSEO</b>
            <small lang="en">SEO PLATFORM</small>
          </span>
        </Link>
        <nav className="nav" aria-label="Principal">
          <Link className="hide-m" href="/">
            Início
          </Link>
          <Link href="/precos">Planos</Link>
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
            <Link href="/">Início</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function Notice({ erro, info }: { erro?: string; info?: string }) {
  if (erro)
    return (
      <p className="notice err" role="alert">
        {erro}
      </p>
    );
  if (info)
    return (
      <p className="notice ok" role="status">
        {info}
      </p>
    );
  return null;
}
