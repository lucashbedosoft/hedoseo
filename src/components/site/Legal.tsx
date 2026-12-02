import { Shell } from "./Shell";

export const CONTACT_EMAIL = "suporte@hedoseo.com.br";
export const LEGAL_UPDATED = "2026-12-01";

/** Moldura das páginas de Termos e Privacidade. */
export function Legal({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <Shell>
      <main id="conteudo" tabIndex={-1} className="g-main">
        <div className="wrap">
          <header className="g-head">
            <p className="eyebrow">Hedoseo</p>
            <h1>{title}</h1>
            <p className="g-date">Atualizado em 1 de dezembro de 2026</p>
          </header>
          <div className="prose">{children}</div>
        </div>
      </main>
    </Shell>
  );
}

export const Mail = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
