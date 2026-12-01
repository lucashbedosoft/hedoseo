"use client";

import { motion } from "framer-motion";
import type { CategoryScore } from "@/lib/report-types";
import { CATEGORY_LABEL, scoreColor } from "@/lib/report-meta";

export function CategoryGrid({ categories }: { categories: CategoryScore[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {categories.map((c, i) => {
        const color = scoreColor(c.score);
        return (
          <motion.div
            key={c.category}
            initial={{ opacity: 0, y: 16, rotateX: -20 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ delay: 0.3 + i * 0.05, type: "spring", stiffness: 120, damping: 16 }}
            whileHover={{ y: -4, rotateX: 6, rotateY: -6 }}
            style={{ transformPerspective: 800 }}
            className="glass rounded-2xl p-4"
          >
            <p className="truncate text-xs text-white/50">{CATEGORY_LABEL[c.category]}</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums" style={{ color }}>
              {c.score}
            </p>
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/5">
              <motion.div
                className="h-full rounded-full"
                style={{ background: color, boxShadow: `0 0 12px ${color}` }}
                initial={{ width: 0 }}
                animate={{ width: `${c.score}%` }}
                transition={{ delay: 0.5 + i * 0.05, duration: 1, ease: "easeOut" }}
              />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
