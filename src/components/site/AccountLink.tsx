"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * "Entrar" do cabeçalho das páginas estáticas (guias, termos, sobre). Elas são geradas no build e
 * não sabem quem está logado; aqui, já no navegador, o cookie de sessão do Supabase (que não é
 * httpOnly) diz se há uma sessão, e o link vira "Meus sites" sem ir ao servidor.
 * Uma sessão vencida ainda mostra "Meus sites": o painel manda para o login nesse caso.
 */
export function AccountLink({
  loginHref,
  dashboardHref,
  loginLabel,
  dashboardLabel,
  current,
}: {
  loginHref: string;
  dashboardHref: string;
  loginLabel: string;
  dashboardLabel: string;
  current?: "page";
}) {
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    setLoggedIn(/(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=[^;]/.test(document.cookie));
  }, []);
  return (
    <Link href={loggedIn ? dashboardHref : loginHref} aria-current={loggedIn ? undefined : current}>
      {loggedIn ? dashboardLabel : loginLabel}
    </Link>
  );
}
