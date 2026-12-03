/**
 * Quem faz a Hedoseo. Preenchido pelo dono; enquanto `name` estiver vazio, as páginas /sobre e
 * /en/about não mostram a seção do fundador (nem inventam um nome ou uma foto).
 *
 * Para preencher:
 * - `photo`: coloque a imagem em public/ (ex.: public/fundador.jpg, quadrada, 400×400 ou maior) e
 *   escreva o caminho ("/fundador.jpg"). Vazio = sem foto.
 * - `links`: perfis públicos (LinkedIn, GitHub, X, site pessoal). Entram também no JSON-LD (sameAs).
 * - `bio`: 2 a 4 frases em primeira pessoa, nos dois idiomas. Ex.: o que você fazia antes e por
 *   que criou a ferramenta.
 */
export interface FounderLink {
  /** nome que aparece no link, ex.: "LinkedIn" */
  label: string;
  url: string;
}

export interface Founder {
  name: string;
  /** cargo/papel, nos dois idiomas, ex.: { pt: "Fundador e desenvolvedor", en: "Founder and developer" } */
  role: { pt: string; en: string };
  /** cidade e estado, ex.: "Curitiba, PR" */
  city: string;
  /** caminho da foto em public/, ex.: "/fundador.jpg" */
  photo: string;
  /** texto alternativo da foto, nos dois idiomas */
  photoAlt: { pt: string; en: string };
  bio: { pt: string; en: string };
  links: FounderLink[];
  /** razão social e CNPJ, se houver empresa (aparece no rodapé da seção) */
  company: { name: string; cnpj: string };
}

export const FOUNDER: Founder = {
  name: "",
  role: { pt: "", en: "" },
  city: "",
  photo: "",
  photoAlt: { pt: "", en: "" },
  bio: { pt: "", en: "" },
  links: [],
  company: { name: "", cnpj: "" },
};

/** A seção só aparece com pelo menos o nome e a bio preenchidos. */
export const hasFounder = (f: Founder = FOUNDER): boolean => !!f.name.trim() && !!f.bio.pt.trim() && !!f.bio.en.trim();

/** Links válidos (https) para mostrar e para o sameAs do JSON-LD. */
export const founderLinks = (f: Founder = FOUNDER): FounderLink[] =>
  f.links.filter((l) => l.label.trim() && /^https:\/\/[^\s]+$/.test(l.url));
