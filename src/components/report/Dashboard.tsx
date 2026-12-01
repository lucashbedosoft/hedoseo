"use client";

import { motion } from "framer-motion";
import { AlertOctagon, AlertTriangle, FileSearch, Info, RotateCcw } from "lucide-react";
import type { AuditReport } from "@/lib/report-types";
import { SEVERITY_META } from "@/lib/report-meta";
import { ScoreGauge } from "./ScoreGauge";
import { CategoryGrid } from "./CategoryGrid";
import { IssueList } from "./IssueList";

interface Props {
  report: AuditReport;
  isMock?: boolean;
  onReset: () => void;
}

export function Dashboard({ report, isMock, onReset }: Props) {
  const host = report.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const count = (s: keyof typeof SEVERITY_META) => report.issues.filter((i) => i.severity === s).length;
  const stats = [
    { label: "Páginas rastreadas", value: report.pagesCrawled, icon: FileSearch, color: "#a78bfa" },
    { label: "Críticos", value: count("critical"), icon: AlertOctagon, color: SEVERITY_META.critical.color },
    { label: "Atenção", value: count("warning"), icon: AlertTriangle, color: SEVERITY_META.warning.color },
    { label: "Avisos", value: count("notice"), icon: Info, color: SEVERITY_META.notice.color },
  ];

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="mx-auto w-full max-w-6xl px-4 pb-24 pt-8 sm:px-6"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.25em] text-cyan-300/80">Relatório técnico</p>
          <h1 className="mt-1 truncate font-display text-3xl font-semibold text-white sm:text-4xl">{host}</h1>
          <p className="mt-1 text-sm text-white/40">
            {new Date(report.scannedAt).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" })}
            {isMock && <span className="ml-2 rounded bg-amber-400/10 px-1.5 py-0.5 text-amber-300">dados de exemplo</span>}
          </p>
        </div>
        <button
          onClick={onReset}
          className="glass flex items-center gap-2 rounded-xl px-4 py-2 text-sm text-white/80 transition hover:text-white"
        >
          <RotateCcw className="h-4 w-4" /> Nova análise
        </button>
      </header>

      <div className="mt-8 grid gap-4 lg:grid-cols-[auto_1fr]">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 90, damping: 15 }}
          className="glass flex flex-col items-center justify-center rounded-3xl p-6"
        >
          <ScoreGauge score={report.score} />
          <p className="mt-3 text-xs uppercase tracking-[0.2em] text-white/40">Saúde SEO</p>
        </motion.div>

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.06 }}
                className="glass rounded-2xl p-4"
              >
                <s.icon className="h-4 w-4" style={{ color: s.color }} />
                <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-white">{s.value}</p>
                <p className="text-xs text-white/50">{s.label}</p>
              </motion.div>
            ))}
          </div>
          <CategoryGrid categories={report.categories} />
        </div>
      </div>

      <div className="mt-10">
        <h2 className="font-display text-xl font-semibold text-white">Problemas encontrados</h2>
        <p className="mb-4 text-sm text-white/40">Ordenados por impacto. Clique para ver como corrigir.</p>
        <IssueList issues={report.issues} />
      </div>
    </motion.section>
  );
}
