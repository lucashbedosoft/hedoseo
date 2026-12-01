import { Fraunces, Hanken_Grotesk } from "next/font/google";
import "../precos/precos.css";
import "./entrar.css";

// Mesmo sistema visual da home e de /precos: Fraunces nos títulos, Hanken Grotesk no texto.
const display = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--hp-display" });
const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--hp-body" });

export default function EntrarLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`${display.variable} ${body.variable}`}>{children}</div>;
}
