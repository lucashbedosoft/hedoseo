"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Globe, Loader2 } from "lucide-react";
import { normalizeUrl } from "@/lib/run-audit";

interface Props {
  onSubmit: (url: string) => void;
  loading?: boolean;
}

export function UrlForm({ onSubmit, loading }: Props) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = normalizeUrl(value);
    if (!url) {
      setError("Digite um domínio válido, ex: seusite.com.br");
      return;
    }
    setError(null);
    onSubmit(url);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-xl">
      <motion.div
        whileFocus={{ scale: 1.01 }}
        className="group relative rounded-2xl p-[1px] bg-gradient-to-r from-violet-500/60 via-cyan-400/40 to-fuchsia-500/60 shadow-[0_0_60px_-15px_rgba(124,92,255,0.7)]"
      >
        <div className="flex items-center gap-3 rounded-2xl bg-[#0a0916]/90 px-4 py-2 backdrop-blur-xl">
          <Globe className="h-5 w-5 shrink-0 text-violet-300/80" />
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="seusite.com.br"
            aria-label="URL do site"
            autoComplete="url"
            inputMode="url"
            className="min-w-0 flex-1 bg-transparent py-3 text-base text-white placeholder:text-white/30 outline-none sm:text-lg"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 active:scale-95 disabled:opacity-60 sm:px-5"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            <span className="hidden sm:inline">Analisar</span>
          </button>
        </div>
      </motion.div>
      {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
    </form>
  );
}
