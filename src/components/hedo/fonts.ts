import { Inter } from "next/font/google";

// Uma fonte só, sem serifa, para o site inteiro (títulos e texto).
const body = Inter({ subsets: ["latin"], variable: "--hp-body", display: "swap" });

/** Classe que liga a fonte do sistema visual (use num elemento acima do .hp). */
export const hedoFonts = body.variable;
