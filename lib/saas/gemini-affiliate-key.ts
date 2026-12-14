import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const GEMINI_BYOK_MODEL = "gemini-2.5-flash";

export const HUNTER_QUOTA_MESSAGE =
  "Sua chave gratuita atingiu o limite temporário de requisições do Google. Aguarde 60 segundos e tente novamente.";

export const HUNTER_KEY_INVALID_MESSAGE =
  "A chave é inválida. Confira o código copiado no Google AI Studio e tente de novo.";

function encryptionSecret(): string {
  return (
    process.env.GEMINI_KEY_SECRET ||
    process.env.PAINEL_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
}

function encryptionKey(): Buffer {
  const secret = encryptionSecret();
  if (!secret) {
    throw new Error("Criptografia da chave Gemini indisponível no servidor.");
  }
  return scryptSync(secret, "myn-gemini-affiliate-key", 32);
}

export function encryptGeminiKey(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${Buffer.concat([iv, tag, data]).toString("base64url")}`;
}

export function decryptGeminiKey(payload: string): string {
  const raw = String(payload || "");
  if (!raw.startsWith("v1:")) return "";
  const buf = Buffer.from(raw.slice(3), "base64url");
  if (buf.length < 12 + 16 + 1) return "";
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    "utf8",
  );
}

export function maskGeminiKey(key: string): string {
  const value = key.trim();
  const tail = value.slice(-4);
  return `AIza${"•".repeat(12)}${tail}`;
}

export function looksLikeGeminiKey(key: string): boolean {
  const value = key.trim();
  return value.startsWith("AIza") && value.length >= 20 && value.length <= 200;
}

export function classifyGeminiFailure(err: unknown): "quota" | "invalid" | "other" {
  const message = err instanceof Error ? err.message : String(err || "");
  if (/quota|resource_exhausted|429|rate limit|exceeded/i.test(message)) {
    return "quota";
  }
  if (
    /api[_ ]?key|API_KEY_INVALID|unauthenticated|permission denied|invalid|401|403/i.test(
      message,
    )
  ) {
    return "invalid";
  }
  return "other";
}

export async function readAffiliateGeminiKey(
  userId: string,
): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("afiliados")
    .select("gemini_api_key_enc")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  const enc = String(
    (data as { gemini_api_key_enc?: string }).gemini_api_key_enc || "",
  ).trim();
  if (!enc) return null;
  try {
    const plain = decryptGeminiKey(enc).trim();
    return plain || null;
  } catch {
    return null;
  }
}

export async function affiliateGeminiKeyStatus(userId: string): Promise<{
  ativa: boolean;
  mascara: string | null;
}> {
  const plain = await readAffiliateGeminiKey(userId);
  if (!plain) return { ativa: false, mascara: null };
  return { ativa: true, mascara: maskGeminiKey(plain) };
}

export async function saveAffiliateGeminiKey(
  userId: string,
  plain: string,
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("afiliados")
    .update({
      gemini_api_key_enc: encryptGeminiKey(plain.trim()),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function clearAffiliateGeminiKey(userId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("afiliados")
    .update({
      gemini_api_key_enc: "",
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/** Chamada mínima. Só quem recebe sucesso deve gravar a chave. */
export async function testGeminiKey(plain: string): Promise<void> {
  const ai = new GoogleGenAI({ apiKey: plain.trim() });
  await ai.models.generateContent({
    model: GEMINI_BYOK_MODEL,
    contents: "Responda apenas ok",
    config: { temperature: 0, maxOutputTokens: 16 },
  });
}
