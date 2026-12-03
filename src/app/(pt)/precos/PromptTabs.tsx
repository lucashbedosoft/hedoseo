"use client";

import { useRef, useState } from "react";
import type { Lang } from "@/lib/lang";
import { EXAMPLE_PROMPTS, EXAMPLE_PROMPTS_EN } from "./examplePrompts";

const T = {
  pt: { tabs: "Para qual ferramenta", copied: "Copiado", copy: "Copiar prompt", copiedLive: "Prompt copiado" },
  en: { tabs: "Which tool", copied: "Copied", copy: "Copy prompt", copiedLive: "Prompt copied" },
};

/**
 * Abas com o prompt de exemplo por ferramenta (padrão de abas do WAI-ARIA: setas, Home e End trocam de
 * aba) e o botão de copiar, fora da área do texto para não cobri-lo.
 */
export function PromptTabs({ lang = "pt" }: { lang?: Lang }) {
  const prompts = lang === "en" ? EXAMPLE_PROMPTS_EN : EXAMPLE_PROMPTS;
  const t = T[lang];
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const prompt = prompts[active];

  const select = (i: number) => {
    const next = (i + prompts.length) % prompts.length;
    setActive(next);
    setCopied(false);
    tabs.current[next]?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: prompts.length - 1 };
    if (e.key in keys) {
      e.preventDefault();
      select(keys[e.key]);
    }
  };

  return (
    <>
      <div className="ptabs" role="tablist" aria-label={t.tabs} onKeyDown={onKey}>
        {prompts.map((p, i) => (
          <button
            key={p.key}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`ptab-${p.key}`}
            aria-selected={i === active}
            aria-controls="ptab-panel"
            tabIndex={i === active ? 0 : -1}
            onClick={() => select(i)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="codebox" id="ptab-panel" role="tabpanel" aria-labelledby={`ptab-${prompt.key}`}>
        <div className="codebox-head">
          <span>{prompt.label}</span>
          <span className="cb-actions">
            <button
              className="cb-btn"
              type="button"
              onClick={() => navigator.clipboard?.writeText(prompt.text).then(() => setCopied(true))}
            >
              {copied ? t.copied : t.copy}
            </button>
          </span>
        </div>
        <pre tabIndex={0}>{prompt.text}</pre>
        <span className="sr-only" role="status">
          {copied ? t.copiedLive : ""}
        </span>
      </div>
    </>
  );
}
