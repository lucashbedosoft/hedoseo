import Link from "next/link";

type Active = "planos" | "auditoria" | "painel" | null;

/** Cabeçalho das páginas do app, igual ao da home. Fica por cima do painel .hero. */
export function SiteTop({ active, loggedIn }: { active: Active; loggedIn: boolean }) {
  const cur = (k: Active) => (active === k ? ({ "aria-current": "page" } as const) : {});
  return (
    <header className="top">
      {/* "/" é a landing estática (public/landing.html): <a> comum evita o 404 do prefetch do Next */}
      <a className="logo" href="/" aria-label="Hedoseo, início">
        <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
          <path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" strokeWidth="2" />
          <circle cx="21.5" cy="5" r="2.2" fill="#c2a878" />
        </svg>
        <b>HEDOSEO</b>
      </a>
      <nav className="nav" aria-label="Principal">
        <a className="hide-m" href="/">
          Início
        </a>
        <Link className="hide-m" href="/auditoria" {...cur("auditoria")}>
          Auditoria
        </Link>
        <Link className="hide-m" href="/guia">
          Guias
        </Link>
        <Link href="/precos" {...cur("planos")}>
          Planos
        </Link>
        <Link href={loggedIn ? "/painel" : "/entrar"} {...cur("painel")}>
          {loggedIn ? "Meus sites" : "Entrar"}
        </Link>
      </nav>
      <Link className="corner" href="/auditoria">
        <span>Analisar grátis</span>
      </Link>
    </header>
  );
}

export function SiteFoot() {
  return (
    <footer>
      <div className="wrap">
        <span>© 2026 Hedoseo</span>
        <nav aria-label="Links do rodapé">
          <Link href="/auditoria">Auditoria de SEO grátis</Link>
          <Link href="/precos">Planos</Link>
          <Link href="/guia">Guias de SEO</Link>
          <Link href="/sobre">Sobre</Link>
          <a href="/">Início</a>
        </nav>
      </div>
    </footer>
  );
}

/** Pontos e linhas de fundo do topo, no espírito da malha da home (estático, sem JS). */
export function Constellation() {
  const pts: [number, number][] = [
    [820, 90], [940, 150], [1060, 70], [1180, 160], [1300, 100], [1390, 220], [870, 260], [1000, 300],
    [1130, 260], [1260, 330], [1380, 400], [900, 430], [1040, 470], [1170, 420], [1320, 520], [960, 600],
    [1100, 620], [1240, 660], [1400, 640], [780, 520],
  ];
  const links: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 6], [1, 7], [6, 7], [7, 8], [3, 8], [8, 9], [9, 10], [5, 10],
    [6, 11], [11, 12], [7, 12], [12, 13], [8, 13], [13, 14], [9, 14], [11, 15], [15, 16], [12, 16], [16, 17],
    [14, 17], [17, 18], [19, 11], [19, 15],
  ];
  return (
    <svg className="constellation" viewBox="0 0 1440 760" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      {links.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} />
      ))}
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 5 === 2 ? 2.6 : 1.6} className={i % 5 === 2 ? "b" : undefined} />
      ))}
    </svg>
  );
}

export const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);
export const Dash = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 12h10" />
  </svg>
);
export const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/** Dados estruturados (schema.org) da página. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
