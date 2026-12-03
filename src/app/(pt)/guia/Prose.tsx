import Link from "next/link";
import { Fragment } from "react";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";

/** Converte **negrito** e [texto](/link) dentro de uma linha. */
function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = link[2];
      // a home é HTML estático: <a> comum evita o 404 do <Link>
      if (href === "/" || href.startsWith("/#") || href === "/en" || href.startsWith("/en#") || /^https?:/.test(href))
        return <a key={i} href={href}>{link[1]}</a>;
      return (
        <Link key={i} href={href}>
          {link[1]}
        </Link>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Âncora de um subtítulo: "## 1. Rastreamento: o Google..." vira "rastreamento-o-google...". */
const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/^\d+\.\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

/** Minutos de leitura (cerca de 200 palavras por minuto, arredondado para cima). */
export function readingMinutes(body: string): number {
  const words = body.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

const T = {
  pt: {
    toc: "Neste guia",
    ctaText: "Quer ver esses problemas no seu site? A auditoria grátis verifica tudo isso em cerca de um minuto, sem cadastro.",
    cta: "Analisar meu site",
  },
  en: {
    toc: "In this guide",
    ctaText: "Want to see these issues on your own site? The free audit checks all of this in about a minute, with no sign-up.",
    cta: "Audit my site",
  },
};

/** Guias com pelo menos tantos subtítulos ganham o sumário. */
const TOC_MIN = 4;

/**
 * Renderiza o corpo de um guia: parágrafos, "## " subtítulos (com âncora) e "- " listas.
 * Guias longos ganham um sumário no topo; todos ganham um convite à auditoria no meio do texto.
 */
export function Prose({ body, lang = "pt" }: { body: string; lang?: Lang }) {
  const t = T[lang];
  const blocks = body.trim().split(/\n\s*\n/);
  const heads = blocks.map((b, i) => (b.startsWith("## ") ? i : -1)).filter((i) => i >= 0);
  // o convite entra antes do subtítulo mais perto da metade do texto
  const midAt = heads.length >= 2 ? heads[Math.floor(heads.length / 2)] : -1;
  const ids = new Map(heads.map((i) => [i, slugify(blocks[i].slice(3))]));
  return (
    <>
      {heads.length >= TOC_MIN && (
        <nav className="g-toc" aria-labelledby="toc-title">
          <p id="toc-title" className="vlabel">
            {t.toc}
          </p>
          <ol>
            {heads.map((i) => (
              <li key={i}>
                <a href={`#${ids.get(i)}`}>{blocks[i].slice(3).replace(/^\d+\.\s*/, "")}</a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="prose">
        {blocks.map((block, i) => {
          const cta =
            i === midAt ? (
              <aside key={`cta-${i}`} className="g-cta-mid">
                <p>{t.ctaText}</p>
                <Link href={href(lang, "audit")}>{t.cta}</Link>
              </aside>
            ) : null;
          let el: React.ReactNode;
          if (block.startsWith("## "))
            el = (
              <h2 key={i} id={ids.get(i)}>
                {block.slice(3)}
              </h2>
            );
          else {
            const lines = block.split("\n");
            el = lines.every((l) => l.startsWith("- ")) ? (
              <ul key={i}>
                {lines.map((l, j) => (
                  <li key={j}>{inline(l.slice(2))}</li>
                ))}
              </ul>
            ) : (
              <p key={i}>{inline(block)}</p>
            );
          }
          return cta ? [cta, el] : el;
        })}
      </div>
    </>
  );
}
