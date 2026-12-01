import type { Metadata } from "next";
import Link from "next/link";
import { GUIAS } from "@/content/guias";
import { AuditCta, SiteHeader } from "./SiteHeader";

export const metadata: Metadata = {
  title: "Guias de SEO em português",
  description:
    "Guias práticos de SEO: como fazer auditoria de SEO, analisar o SEO de um site, checklist de SEO técnico e as melhores ferramentas de SEO.",
  alternates: { canonical: "/guia" },
};

export default function GuiasIndex() {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-4xl font-semibold">Guias de SEO</h1>
        <p className="mt-3 text-lg text-neutral-400">
          Tudo o que você precisa para o seu site aparecer no Google e no Bing, explicado sem enrolação.
        </p>
        <ul className="mt-10 space-y-4">
          {GUIAS.map((g) => (
            <li key={g.slug}>
              <Link
                href={`/guia/${g.slug}`}
                className="block rounded-xl border border-neutral-800 p-6 transition hover:border-neutral-600"
              >
                <h2 className="text-xl font-semibold">{g.title}</h2>
                <p className="mt-2 text-neutral-400">{g.description}</p>
              </Link>
            </li>
          ))}
        </ul>
        <AuditCta />
      </main>
    </div>
  );
}
