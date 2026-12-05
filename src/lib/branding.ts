export interface AgencyBrand {
  name: string;
  contact: string;
  logo: string | null;
}

export const EMPTY_BRAND: AgencyBrand = { name: "", contact: "", logo: null };
export const MAX_LOGO_BYTES = 120 * 1024;

const DATA_URI_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;

function hasValidImageMagicBytes(mime: string, buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (mime === "png") {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === "jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function validateBrandInput(
  raw: unknown,
): { ok: true; brand: AgencyBrand } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Dados inválidos" };
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === "string" ? obj.name.trim().slice(0, 80) : "";
  const contact = typeof obj.contact === "string" ? obj.contact.trim().slice(0, 120) : "";
  const rawLogo = obj.logo;

  if (rawLogo === null || rawLogo === undefined || rawLogo === "") {
    return { ok: true, brand: { name, contact, logo: null } };
  }
  if (typeof rawLogo !== "string") {
    return { ok: false, error: "Logo inválido" };
  }
  const m = DATA_URI_RE.exec(rawLogo.trim());
  if (!m) {
    return { ok: false, error: "Use PNG, JPEG ou WebP em base64" };
  }
  const buf = Buffer.from(m[2], "base64");
  if (buf.length === 0 || buf.length > MAX_LOGO_BYTES) {
    return { ok: false, error: "Logo excede 120 KB" };
  }
  if (!hasValidImageMagicBytes(m[1], buf)) {
    return { ok: false, error: "Arquivo de imagem inválido" };
  }
  return { ok: true, brand: { name, contact, logo: rawLogo.trim() } };
}
