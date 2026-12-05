import { randomBytes } from "node:crypto";
import type { Lang } from "../lang";

const TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;

export function generateShareToken(): string {
  return randomBytes(24).toString("base64url");
}

export function isValidShareToken(token: string): boolean {
  return TOKEN_RE.test(token);
}

export function publicReportPath(token: string, lang: Lang): string {
  return lang === "en" ? `/en/report/${token}` : `/relatorio/${token}`;
}
