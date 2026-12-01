"use client";

/**
 * Página provisória para testar a API. A interface 3D (thread de UI) substitui este arquivo
 * e consome o mesmo POST /api/audit -> AuditReport (src/lib/report-types.ts).
 */
import Link from "next/link";
import { useState } from "react";
import type { AuditReport } from "@/lib/report-types";

const SEV_COLOR = { critical: "text-red-400", warning: "text-amber-300", notice: "text-sky-300" } as const;

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AuditReport | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setReport(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha na auditoria");
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-16 text-neutral-100">
      <div className="mx-auto max-w-3xl">
        <nav className="mb-10 flex justify-end text-sm">
          <Link href="/painel" className="text-neutral-400 hover:text-neutral-200">Meus sites →</Link>
        </nav>
        <h1 className="text-3xl font-semibold">HedosSEO</h1>
        <p className="mt-2 text-neutral-400">Auditoria técnica de SEO. Cole a URL do site.</p>
        <form onSubmit={onSubmit} className="mt-8 flex gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="exemplo.com.br"
            className="flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-3 outline-none focus:border-neutral-400"
          />
          <button disabled={loading || !url} className="rounded-lg bg-white px-5 py-3 font-medium text-black disabled:opacity-50">
            {loading ? "Analisando..." : "Analisar"}
          </button>
        </form>
        <p className="mt-3 text-sm text-neutral-500">
          <Link href="/entrar" className="underline">Entre</Link> para salvar o histórico e receber reauditoria semanal por e-mail.
        </p>
        {error && <p className="mt-6 text-red-400">{error}</p>}
        {report && (
          <section className="mt-10">
            <p className="text-5xl font-bold">{report.score}<span className="text-xl text-neutral-500">/100</span></p>
            <p className="text-neutral-400">{report.pagesCrawled} páginas analisadas</p>
            <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {report.categories.map((c) => (
                <li key={c.category} className="rounded-lg bg-neutral-900 p-3">
                  <p className="text-xs text-neutral-400">{c.category}</p>
                  <p className="text-xl font-semibold">{c.score}</p>
                </li>
              ))}
            </ul>
            <ul className="mt-8 space-y-4">
              {report.issues.map((i) => (
                <li key={i.id} className="rounded-lg border border-neutral-800 p-4">
                  <p className={`text-xs uppercase ${SEV_COLOR[i.severity]}`}>{i.severity} · {i.category}</p>
                  <p className="mt-1 font-medium">{i.title} ({i.affectedUrls.length})</p>
                  <p className="mt-1 text-sm text-neutral-400">{i.description}</p>
                  <p className="mt-2 text-sm text-neutral-300">→ {i.recommendation}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
