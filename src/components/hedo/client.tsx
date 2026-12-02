"use client";

import { useEffect, useRef, useState } from "react";
import { EXAMPLE_PROMPTS } from "@/app/(pt)/precos/examplePrompts";

/**
 * Faz os blocos marcados com data-fx entrarem com a rolagem, como na home.
 * Sem JS ou com "reduzir movimento", tudo aparece direto.
 */
export function Reveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    root.classList.add("js");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    root.querySelectorAll("[data-fx]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="hp">
      {children}
    </div>
  );
}

/** Abas com o prompt de exemplo por ferramenta, e o botão de copiar. */
export function PromptTabs() {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const prompt = EXAMPLE_PROMPTS[active];
  return (
    <>
      <div className="ptabs" role="tablist" aria-label="Para qual ferramenta">
        {EXAMPLE_PROMPTS.map((p, i) => (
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
          {copied ? "Copiado" : "Copiar prompt"}
        </button>
      </div>
    </>
  );
}
