"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Lightbulb } from "lucide-react";
import { useMemo, useState } from "react";
import type { Issue, Severity } from "@/lib/report-types";
import { CATEGORY_LABEL, SEVERITY_META } from "@/lib/report-meta";

type Filter = Severity | "all";

export function IssueList({ issues }: { issues: Issue[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
    issues.forEach((i) => c[i.severity]++);
    return c;
  }, [issues]);

  const visible = useMemo(
    () =>
      issues
        .filter((i) => filter === "all" || i.severity === filter)
        .sort((a, b) => SEVERITY_META[a.severity].order - SEVERITY_META[b.severity].order),
    [issues, filter],
  );

  const tabs: { key: Filter; label: string; count: number; color?: string }[] = [
    { key: "all", label: "Todos", count: issues.length },
    ...(Object.keys(SEVERITY_META) as Severity[]).map((s) => ({
      key: s,
      label: SEVERITY_META[s].label,
      count: counts[s],
      color: SEVERITY_META[s].color,
    })),
  ];

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const active = filter === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setFilter(t.key)}
              className={`relative rounded-full px-4 py-2 text-sm transition ${
                active ? "text-white" : "text-white/50 hover:text-white/80"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="issue-tab"
                  className="absolute inset-0 rounded-full border border-white/15 bg-white/10"
                  transition={{ type: "spring", stiffness: 300, damping: 28 }}
                />
              )}
              <span className="relative flex items-center gap-2">
                {t.color && <span className="h-2 w-2 rounded-full" style={{ background: t.color, boxShadow: `0 0 8px ${t.color}` }} />}
                {t.label}
                <span className="tabular-nums text-white/40">{t.count}</span>
              </span>
            </button>
          );
        })}
      </div>

      <motion.ul layout className="mt-4 space-y-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((issue, i) => {
            const meta = SEVERITY_META[issue.severity];
            const isOpen = open === issue.id;
            return (
              <motion.li
                key={issue.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.03 } }}
                exit={{ opacity: 0, scale: 0.97 }}
                className="glass overflow-hidden rounded-2xl"
                style={{ borderLeft: `3px solid ${meta.color}` }}
              >
                <button
                  onClick={() => setOpen(isOpen ? null : issue.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-4 p-4 text-left"
                >
                  <span
                    className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: meta.color, background: `${meta.color}1a`, boxShadow: `0 0 18px -6px ${meta.glow}` }}
                  >
                    {meta.label}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-white">{issue.title}</span>
                    <span className="block text-xs text-white/40">
                      {CATEGORY_LABEL[issue.category]} · {issue.affectedUrls.length}{" "}
                      {issue.affectedUrls.length === 1 ? "página" : "páginas"}
                    </span>
                  </span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-white/40 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                    >
                      <div className="space-y-4 px-4 pb-4 text-sm">
                        <p className="text-white/70">{issue.description}</p>
                        <div className="flex gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-emerald-100/90">
                          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                          <p>{issue.recommendation}</p>
                        </div>
                        <div>
                          <p className="mb-2 text-xs uppercase tracking-wider text-white/40">Páginas afetadas</p>
                          <ul className="space-y-1 font-mono text-xs text-cyan-200/70">
                            {issue.affectedUrls.slice(0, 10).map((u) => (
                              <li key={u} className="truncate">{u}</li>
                            ))}
                            {issue.affectedUrls.length > 10 && (
                              <li className="text-white/40">+ {issue.affectedUrls.length - 10} outras</li>
                            )}
                          </ul>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}
