import Image from "next/image";
import { FOUNDER, founderLinks, hasFounder } from "@/lib/founder";
import type { Lang } from "@/lib/lang";

/** Seção "Quem faz" de /sobre e /en/about. Não aparece enquanto o dono não preencher src/lib/founder.ts. */
export function FounderCard({ lang }: { lang: Lang }) {
  if (!hasFounder()) return null;
  const f = FOUNDER;
  const links = founderLinks();
  const en = lang === "en";
  return (
    <section className="founder" aria-labelledby="founder-title">
      <h2 id="founder-title">{en ? "Who makes it" : "Quem faz"}</h2>
      <div className="founder-card">
        {f.photo && (
          <Image src={f.photo} alt={f.photoAlt[lang] || f.name} width={160} height={160} className="founder-photo" />
        )}
        <div>
          <p className="founder-name">{f.name}</p>
          <p className="founder-meta">{[f.role[lang], f.city].filter(Boolean).join(" · ")}</p>
          <p className="founder-bio">{f.bio[lang]}</p>
          {links.length > 0 && (
            <ul className="founder-links" aria-label={en ? `${f.name} on the web` : `${f.name} na internet`}>
              {links.map((l) => (
                <li key={l.url}>
                  <a href={l.url} rel="me noopener" target="_blank">
                    {l.label}
                    <span className="sr-only">{en ? " (opens in a new tab)" : " (abre em outra aba)"}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {f.company.name && f.company.cnpj && (
            <p className="founder-meta">
              {f.company.name} · CNPJ {f.company.cnpj}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Pessoa do JSON-LD (Organization.founder), ou undefined enquanto não houver dados. */
export function founderJsonLd(lang: Lang) {
  if (!hasFounder()) return undefined;
  const links = founderLinks().map((l) => l.url);
  return {
    "@type": "Person",
    name: FOUNDER.name,
    ...(FOUNDER.role[lang] && { jobTitle: FOUNDER.role[lang] }),
    ...(FOUNDER.city && { homeLocation: { "@type": "Place", name: FOUNDER.city } }),
    ...(links.length && { sameAs: links }),
  };
}
