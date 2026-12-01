"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

const STEPS = [
  "Resolvendo DNS e HTTPS",
  "Lendo robots.txt e sitemap",
  "Rastreando páginas",
  "Checando indexação e canonicals",
  "Medindo performance",
  "Validando dados estruturados",
  "Montando o relatório",
];

export function ScanProgress({ url }: { url: string }) {
  // A análise real leva de 5 a 45 s: as etapas avançam devagar e a última
  // fica ativa até o relatório chegar. O cronômetro mostra que nada travou.
  const [step, setStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const steps = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2800);
    const clock = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => {
      clearInterval(steps);
      clearInterval(clock);
    };
  }, []);
  const host = url.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="glass mx-auto w-full max-w-md rounded-3xl p-6 text-left lg:mx-0"
    >
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-[0.25em] text-cyan-300/80">Escaneando</p>
        <p className="font-mono text-xs tabular-nums text-white/40">{elapsed}s</p>
      </div>
      <p className="mt-1 truncate font-display text-xl text-white">{host}</p>
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/5">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400"
          animate={{ width: `${Math.min(95, ((step + 1) / STEPS.length) * 100)}%` }}
          transition={{ ease: "easeOut", duration: 2.4 }}
        />
      </div>
      <ul className="mt-5 space-y-2 text-sm">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={`flex items-center gap-2 transition-colors duration-300 ${
              i < step ? "text-white/50" : i === step ? "text-white" : "text-white/20"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                i < step ? "bg-emerald-400" : i === step ? "bg-cyan-300 animate-pulse" : "bg-white/20"
              }`}
            />
            {s}
          </li>
        ))}
      </ul>
      <p className="mt-5 text-xs text-white/35">Isso pode levar até 45 segundos em sites maiores.</p>
    </motion.div>
  );
}
