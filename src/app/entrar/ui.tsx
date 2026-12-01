import { Shell as SiteShell } from "@/components/site/Shell";

export { Arrow } from "@/components/site/Shell";

export const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

/** Cabeçalho e rodapé do site, com a classe da tela de login. */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell className="auth" current="entrar">
      {children}
    </SiteShell>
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
