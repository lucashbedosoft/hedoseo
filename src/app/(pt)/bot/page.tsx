import type { Metadata } from "next";
import { BOT_PATH } from "@/content/bot";
import { languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { BotView } from "./BotView";

export const metadata: Metadata = {
  title: "Hedoseo-Bot: o robô da auditoria de SEO",
  description:
    "O que é o Hedoseo-Bot, quando ele visita um site, quantas páginas abre, como respeita o robots.txt e como bloquear pelo User-agent.",
  alternates: { canonical: BOT_PATH.pt, languages: languageAlternates(BOT_PATH.pt) },
  openGraph: { ...ogBase("pt"), url: BOT_PATH.pt, title: "Hedoseo-Bot: o robô da Hedoseo" },
};

/** Endereço que vai no User-Agent do crawler (src/lib/crawler/types.ts). */
export default function Bot() {
  return <BotView lang="pt" />;
}
