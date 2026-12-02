import { notFound } from "next/navigation";

/** Qualquer /en/... sem página cai no 404 em inglês (src/app/(en)/en/not-found.tsx), não no global em português. */
export default function EnCatchAll() {
  notFound();
}
