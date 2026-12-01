import Link from "next/link";
import { Fragment } from "react";

/** Converte **negrito** e [texto](/link) dentro de uma linha. */
function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={i} className="text-neutral-100">{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link)
      return (
        <Link key={i} href={link[2]} className="text-sky-300 underline underline-offset-2 hover:text-sky-200">
          {link[1]}
        </Link>
      );
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Renderiza o corpo de um guia: parágrafos, "## " subtítulos e "- " listas. */
export function Prose({ body }: { body: string }) {
  const blocks = body.trim().split(/\n\s*\n/);
  return (
    <div className="space-y-5 text-lg leading-relaxed text-neutral-300">
      {blocks.map((block, i) => {
        if (block.startsWith("## "))
          return (
            <h2 key={i} className="pt-6 text-2xl font-semibold text-neutral-100">
              {block.slice(3)}
            </h2>
          );
        const lines = block.split("\n");
        if (lines.every((l) => l.startsWith("- ")))
          return (
            <ul key={i} className="list-disc space-y-2 pl-6">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.slice(2))}</li>
              ))}
            </ul>
          );
        return <p key={i}>{inline(block)}</p>;
      })}
    </div>
  );
}
