"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Gauge, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { UrlForm } from "@/components/report/UrlForm";
import { ScanProgress } from "@/components/report/ScanProgress";
import { Dashboard } from "@/components/report/Dashboard";
import { runAudit } from "@/lib/run-audit";
import { scoreColor } from "@/lib/report-meta";
import type { AuditReport } from "@/lib/report-types";

const BackgroundScene = dynamic(() => import("@/components/ui3d/BackgroundScene"), { ssr: false });

type State =
  | { phase: "idle"; error?: string }
  | { phase: "scanning"; url: string }
  | { phase: "report"; report: AuditReport; isMock: boolean };

const FEATURES = [
  { icon: Layers, label: "Rastreabilidade e indexação" },
  { icon: Gauge, label: "Core Web Vitals" },
  { icon: ShieldCheck, label: "HTTPS e segurança" },
  { icon: Sparkles, label: "Dados estruturados" },
];

export default function Home() {
  const [state, setState] = useState<State>({ phase: "idle" });

  async function start(url: string) {
    setState({ phase: "scanning", url });
    try {
      const { report, isMock } = await runAudit(url);
      setState({ phase: "report", report, isMock });
    } catch (err) {
      setState({ phase: "idle", error: err instanceof Error ? err.message : "Falha ao analisar" });
    }
  }

  const accent = state.phase === "report" ? scoreColor(state.report.score) : "#7c5cff";

  return (
    <main className="relative min-h-dvh overflow-x-hidden">
      <BackgroundScene mode={state.phase} accent={accent} />

      <nav className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <button onClick={() => setState({ phase: "idle" })} className="flex items-center gap-2">
          <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500 via-cyan-400 to-fuchsia-500 shadow-[0_0_24px_rgba(124,92,255,0.7)]" />
          <span className="font-display text-lg font-semibold tracking-tight text-white">Hedoseo</span>
        </button>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/precos" className="text-white/60 hover:text-white">Planos</Link>
          <Link href="/painel" className="glass rounded-full px-3 py-1 text-white/80 hover:text-white">Meus sites</Link>
        </div>
      </nav>

      <AnimatePresence mode="wait">
        {state.phase !== "report" ? (
          <motion.section
            key="hero"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -30, filter: "blur(8px)" }}
            transition={{ duration: 0.5 }}
            className="relative z-10 mx-auto flex min-h-[calc(100dvh-80px)] max-w-6xl flex-col justify-end px-4 pb-12 pt-[38vh] text-center sm:px-6 lg:items-start lg:justify-center lg:pt-0 lg:pb-16 lg:text-left"
          >
            <AnimatePresence mode="wait">
              {state.phase === "idle" ? (
                <motion.div
                  key="form"
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col items-center lg:max-w-[560px] lg:items-start"
                >
                  <span className="glass mb-6 rounded-full px-4 py-1.5 text-xs uppercase tracking-[0.25em] text-cyan-200/80">
                    Auditoria SEO técnica
                  </span>
                  <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl">
                    Encontre <span className="text-gradient">todos</span> os problemas do seu site.
                  </h1>
                  <p className="mt-5 max-w-xl text-base text-white/55 sm:text-lg">
                    Rastreamos cada página e mostramos o que impede o Google de te encontrar, em ordem de impacto.
                  </p>
                  <div className="mt-10 flex w-full justify-center lg:justify-start">
                    <UrlForm onSubmit={start} />
                  </div>
                  {state.error && <p className="mt-3 text-sm text-rose-400">{state.error}</p>}
                  <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-3 text-left text-sm text-white/45">
                    {FEATURES.map((f) => (
                      <li key={f.label} className="flex items-center gap-2">
                        <f.icon className="h-4 w-4 text-violet-300/70" />
                        {f.label}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ) : (
                <ScanProgress key="scan" url={state.url} />
              )}
            </AnimatePresence>
          </motion.section>
        ) : (
          <div key="report" className="relative z-10">
            <Dashboard report={state.report} isMock={state.isMock} onReset={() => setState({ phase: "idle" })} />
          </div>
        )}
      </AnimatePresence>
    </main>
  );
}
