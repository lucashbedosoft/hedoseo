import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-neutral-900">
      <nav className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 text-sm">
        <Link href="/" className="font-semibold text-neutral-100">Hedoseo</Link>
        <div className="flex gap-5 text-neutral-400">
          <Link href="/guia" className="hover:text-neutral-200">Guias</Link>
          <Link href="/precos" className="hover:text-neutral-200">Planos</Link>
          <Link href="/auditoria" className="text-neutral-100 hover:text-white">Auditoria grátis</Link>
        </div>
      </nav>
    </header>
  );
}

export function AuditCta() {
  return (
    <aside className="mt-14 rounded-xl border border-neutral-800 bg-neutral-900 p-6">
      <p className="text-xl font-semibold text-neutral-100">Veja os erros de SEO do seu site em 1 minuto</p>
      <p className="mt-2 text-neutral-400">
        A auditoria grátis da Hedoseo verifica indexação, títulos, links, velocidade e dados estruturados, e mostra o que
        corrigir primeiro.
      </p>
      <Link href="/auditoria" className="mt-5 inline-block rounded-lg bg-white px-5 py-3 font-medium text-black">
        Analisar meu site grátis
      </Link>
    </aside>
  );
}
