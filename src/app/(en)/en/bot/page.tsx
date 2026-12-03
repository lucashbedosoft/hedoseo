import type { Metadata } from "next";
import { BOT_PATH } from "@/content/bot";
import { languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { BotView } from "@/app/(pt)/bot/BotView";

export const metadata: Metadata = {
  title: "Hedoseo-Bot: the SEO audit crawler",
  description:
    "What Hedoseo-Bot is, when it visits a site, how many pages it opens, how it follows robots.txt and how to block it by User-agent.",
  alternates: { canonical: BOT_PATH.en, languages: languageAlternatesEn(BOT_PATH.en) },
  openGraph: { ...ogBase("en"), url: BOT_PATH.en, title: "Hedoseo-Bot: the Hedoseo crawler" },
};

/** Crawler info page in English. Same content as /bot (see BotView.tsx). */
export default function Bot() {
  return <BotView lang="en" />;
}
