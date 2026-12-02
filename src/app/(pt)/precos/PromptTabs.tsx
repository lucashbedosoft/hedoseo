"use client";

import { useState } from "react";
import type { Lang } from "@/lib/lang";
import { EXAMPLE_PROMPTS, EXAMPLE_PROMPTS_EN } from "./examplePrompts";

const T = {
  pt: { tabs: "Para qual ferramenta", copied: "Copiado", copy: "Copiar prompt" },
  en: { tabs: "Which tool", copied: "Copied", copy: "Copy prompt" },
};

/** Abas com o prompt de exemplo por ferramenta, e o botão de copiar, no idioma da página. */
export function PromptTabs({ lang = "pt" }: { lang?: Lang }) {
  const prompts = lang === "en" ? EXAMPLE_PROMPTS_EN : EXAMPLE_PROMPTS;
  const t = T[lang];
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const prompt = prompts[active];
  return (
    <>
      <div className="ptabs" role="tablist" aria-label={t.tabs}>
        {prompts.map((p, i) => (
          <button
            key={p.key}
            type="button"
            role="tab"
            id={`ptab-${p.key}`}
            aria-selected={i === active}
            aria-controls="ptab-panel"
            onClick={() => {
              setActive(i);
              setCopied(false);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="pbox">
        <pre id="ptab-panel" role="tabpanel" aria-labelledby={`ptab-${prompt.key}`} tabIndex={0}>
          {prompt.text}
        </pre>
        <button
          className="pcopy"
          type="button"
          onClick={() => navigator.clipboard?.writeText(prompt.text).then(() => setCopied(true))}
        >
          {copied ? t.copied : t.copy}
        </button>
      </div>
    </>
  );
}
