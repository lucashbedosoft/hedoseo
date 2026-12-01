"use client";

import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useState } from "react";
import { scoreColor, scoreLabel } from "@/lib/report-meta";

export function ScoreGauge({ score, size = 220 }: { score: number; size?: number }) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const mv = useMotionValue(0);
  const offset = useTransform(mv, (v) => c - (v / 100) * c);
  const [display, setDisplay] = useState(0);
  const color = scoreColor(score);

  useEffect(() => {
    const controls = animate(mv, score, { duration: 1.6, ease: [0.16, 1, 0.3, 1] });
    const unsub = mv.on("change", (v) => setDisplay(Math.round(v)));
    return () => {
      controls.stop();
      unsub();
    };
  }, [score, mv]);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <div
        className="absolute inset-6 rounded-full blur-2xl opacity-50"
        style={{ background: `radial-gradient(circle, ${color}55, transparent 70%)` }}
      />
      <svg width={size} height={size} className="relative -rotate-90 overflow-visible" style={{ filter: `drop-shadow(0 0 10px ${color}88)` }}>
        <defs>
          <linearGradient id="gauge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7c5cff" />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#gauge)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          style={{ strokeDashoffset: offset }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-6xl font-semibold tabular-nums text-white">{display}</span>
        <span className="mt-1 text-sm font-medium" style={{ color }}>
          {scoreLabel(score)}
        </span>
      </div>
    </div>
  );
}
