import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const GEMINI_BYOK_MODEL = "gemini-2.5-flash";

export const HUNTER_QUOTA_MESSAGE =
  "Pausa rápida para respeitar o limite gratuito do Google. Aguarde alguns segundos e tente de novo.";

export const GEMINI_KEY_EMPTY =
  "Por favor, cole sua chave da API antes de salvar.";

export const GEMINI_KEY_FORMAT =
  "Formato inválido. A chave do Google AI Studio sempre começa com 'AIza...'. Verifique se copiou o código completo.";

export const GEMINI_KEY_INVALID =
  "Chave inválida. Verifique se você copiou todos os caracteres corretamente no Google AI Studio.";

export const GEMINI_KEY_DENIED =
  "Acesso negado. Gere uma nova chave selecionando 'Create API key in new project' no Google AI Studio.";

export const GEMINI_KEY_QUOTA =
  "Chave válida, mas atingiu o limite momentâneo de requisições gratuitas por minuto. Aguarde 30 segundos e tente novamente.";

export const GEMINI_KEY_NETWORK =
  "Falha de conexão com os servidores do Google. Verifique sua internet e tente novamente.";

export const GEMINI_KEY_SUCCESS =
  "Conexão confirmada! Seu Modo Hunter Ilimitado está ativado.";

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
  const tail = key.trim().slice(-4);
  return `${"•".repeat(12)}${tail}`;
}

export function looksLikeGeminiKey(key: string): boolean {
  const value = key.trim();
  return /^AIza[A-Za-z0-9_-]{26,}$/.test(value) && value.length <= 200;
}

export function geminiKeyTestFailure(err: unknown): { status: number; error: string } {
  const message = (err instanceof Error ? err.message : String(err || "")).replace(
    /AIza[A-Za-z0-9_-]+/g,
    "AIza…",
  );
  if (
    message === "GEMINI_NETWORK" ||
    /abort|timeout|fetch failed|network|ECONN|ENOTFOUND/i.test(message)
  ) {
    return { status: 504, error: GEMINI_KEY_NETWORK };
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(message)) {
    return { status: 429, error: GEMINI_KEY_QUOTA };
  }
  if (/403|PERMISSION_DENIED/i.test(message)) {
    return { status: 403, error: GEMINI_KEY_DENIED };
  }
  if (/400|API_KEY_INVALID|invalid/i.test(message)) {
    return { status: 400, error: GEMINI_KEY_INVALID };
  }
  return { status: 400, error: GEMINI_KEY_INVALID };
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

/** Lista os modelos com a chave. Não grava nada e não devolve o corpo cru. */
export async function testGeminiKey(plain: string): Promise<void> {
  const key = plain.trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=1`;
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch {
    throw new Error("GEMINI_NETWORK");
  }
  if (res.ok) return;
  const body = (await res.text().catch(() => "")).slice(0, 240);
  throw new Error(`GEMINI_HTTP_${res.status} ${body}`);
}
