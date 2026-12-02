import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Renova a sessão do Supabase a cada requisição e protege /painel. */
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const enDash = path === "/en/dashboard" || path.startsWith("/en/dashboard/");
  if (!data.user && (path.startsWith("/painel") || enDash)) {
    const login = request.nextUrl.clone();
    login.pathname = enDash ? "/en/login" : "/entrar";
    login.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  // Só nas páginas e APIs que usam a sessão. A home, os guias, o sitemap e os arquivos estáticos
  // não precisam esperar a consulta ao Supabase a cada visita.
  matcher: [
    "/painel/:path*",
    "/admin/:path*",
    "/entrar/:path*",
    "/auth/:path*",
    "/precos/:path*",
    "/auditoria/:path*",
    "/assinatura/:path*",
    "/en/dashboard/:path*",
    "/en/login/:path*",
    "/en/pricing/:path*",
    "/en/audit/:path*",
    "/en/subscription/:path*",
    "/api/((?!cron).*)",
  ],
};
