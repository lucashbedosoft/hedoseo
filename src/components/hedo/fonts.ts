import { Fraunces, Hanken_Grotesk } from "next/font/google";

// As mesmas fontes da home (public/landing.html): Fraunces nos títulos, Hanken Grotesk no texto.
const display = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--hp-display" });
const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--hp-body" });

/** Classe que liga as fontes do sistema visual (use num elemento acima do .hp). */
export const hedoFonts = `${display.variable} ${body.variable}`;
