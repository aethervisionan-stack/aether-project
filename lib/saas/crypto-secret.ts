import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIX = "enc:v1:";

function encryptionKey(): Buffer {
  const raw =
    String(process.env.UBER_DIRECT_ENCRYPTION_KEY || "").trim() ||
    String(process.env.PAINEL_SESSION_SECRET || "").trim() ||
    String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim() ||
    "mystore-uber-direct-dev-fallback-key";
  return createHash("sha256").update(raw).digest();
}

/** AES-256-GCM encrypt. Returns `enc:v1:<iv>.<tag>.<ciphertext>` (base64url). */
export function encryptSecret(plain: string): string {
  const text = String(plain || "");
  if (!text) return "";
  if (text.startsWith(PREFIX)) return text;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

/** Decrypt value produced by encryptSecret; plain legacy values pass through. */
export function decryptSecret(stored: string): string {
  const text = String(stored || "");
  if (!text) return "";
  if (!text.startsWith(PREFIX)) return text;
  const body = text.slice(PREFIX.length);
  const [ivB64, tagB64, dataB64] = body.split(".");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Segredo criptografado inválido.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivB64, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return dec.toString("utf8");
}

/** Mask secret for API/UI: keep last 4 chars. */
export function maskSecret(secret: string | null | undefined): string {
  const s = String(secret || "");
  if (!s) return "";
  if (s.startsWith(PREFIX)) return "••••••••••••";
  if (s.length <= 4) return "••••";
  return `${"•".repeat(Math.min(12, s.length - 4))}${s.slice(-4)}`;
}

export function isEncryptedSecret(value: string | null | undefined): boolean {
  return String(value || "").startsWith(PREFIX);
}

/** True when client sent a masked placeholder (do not overwrite stored secret). */
export function isMaskedSecretPlaceholder(value: string | null | undefined): boolean {
  const s = String(value || "").trim();
  if (!s) return false;
  return /^[•*]+.{0,4}$/.test(s) || s.includes("••••");
}
