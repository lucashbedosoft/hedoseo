import { Fraunces, Hanken_Grotesk } from "next/font/google";

// Mesmo sistema visual da home: Fraunces nos títulos, Hanken Grotesk no texto.
export const display = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--hp-display" });
export const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--hp-body" });
export const fontVars = `${display.variable} ${body.variable}`;
