import { NextResponse } from "next/server";
import {
  SUPPORT_TTS_MODEL,
  SUPPORT_TTS_VOICE,
  ensureWavBase64,
  pcmToWav,
  prepareSpeakText,
} from "@/lib/saas/support-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MAX_CHARS = 3500;

function isPlaceholderKey(key: string | undefined): boolean {
  if (!key) return true;
  const k = key.trim();
  if (!k) return true;
  const upper = k.toUpperCase();
  if (upper === PLACEHOLDER_KEY) return true;
  if (upper.startsWith("COLE_AQUI")) return true;
  if (
    upper.includes("YOUR_") ||
    upper.includes("REPLACE") ||
    upper.includes("SUA_CHAVE")
  ) {
    return true;
  }
  return false;
}

function fallbackJson(code: string, error: string, status: number) {
  return NextResponse.json(
    {
      fallback: true as const,
      code,
      error,
      hint: "online_google_ptbr_only",
      preferredVoice: "Google português do Brasil",
      lang: "pt-BR",
      unavailableMessage: "Áudio temporariamente indisponível",
    },
    { status },
  );
}

/**
 * Gemini TTS via REST (snake_case speech_config).
 * @google/genai currently sends camelCase speechConfig which the API rejects.
 */
async function synthesizeGemini(text: string, apiKey: string) {
  const model = SUPPORT_TTS_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `Leia em português do Brasil, tom claro e acolhedor de suporte comercial:\n\n${text}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speech_config: {
          voice_config: {
            prebuilt_voice_config: { voice_name: SUPPORT_TTS_VOICE },
          },
        },
      },
    }),
  });

  const json = (await res.json()) as {
    error?: { message?: string; code?: number };
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
          inline_data?: { data?: string; mime_type?: string };
        }>;
      };
    }>;
  };

  if (!res.ok) {
    throw new Error(
      json.error?.message || `gemini_tts_http_${res.status}`,
    );
  }

  const part = json.candidates?.[0]?.content?.parts?.[0];
  const rawB64 =
    part?.inlineData?.data?.trim() || part?.inline_data?.data?.trim() || "";
  if (!rawB64) {
    return null;
  }

  return {
    audioBase64: ensureWavBase64(rawB64, 24000),
    mimeType: "audio/wav" as const,
    voice: SUPPORT_TTS_VOICE,
    model: SUPPORT_TTS_MODEL,
    provider: "gemini" as const,
  };
}

/** Optional secondary: OpenAI tts-1 nova → WAV. */
async function synthesizeOpenAI(text: string, apiKey: string) {
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "tts-1",
      voice: "nova",
      input: text,
      response_format: "wav",
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`openai_tts_${res.status}:${errText.slice(0, 200)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const wav = pcmToWav(buf, 24000);
  return {
    audioBase64: wav.toString("base64"),
    mimeType: "audio/wav" as const,
    voice: "nova",
    model: "tts-1",
    provider: "openai" as const,
  };
}

export async function POST(request: Request) {
  const { enforceAiRateLimit } = await import("@/lib/security/rateLimit");
  const limited = enforceAiRateLimit(request);
  if (limited) return limited;
  let body: { text?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return fallbackJson("BAD_JSON", "JSON inválido.", 400);
  }

  const plain = prepareSpeakText(String(body.text || "")).slice(0, MAX_CHARS);
  if (!plain) {
    return fallbackJson("EMPTY_TEXT", "Texto vazio para TTS.", 400);
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const errors: string[] = [];

  if (!isPlaceholderKey(geminiKey)) {
    try {
      const gemini = await synthesizeGemini(plain, geminiKey!);
      if (gemini) {
        return NextResponse.json({
          fallback: false as const,
          ...gemini,
        });
      }
      errors.push("EMPTY_AUDIO");
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "gemini_failed");
    }
  } else {
    errors.push("MISSING_GEMINI_KEY");
  }

  if (openaiKey && !isPlaceholderKey(openaiKey)) {
    try {
      const openai = await synthesizeOpenAI(plain, openaiKey);
      return NextResponse.json({
        fallback: false as const,
        ...openai,
      });
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "openai_failed");
    }
  }

  const joined = errors.join(" | ") || "no_provider";
  const lower = joined.toLowerCase();
  if (
    lower.includes("quota") ||
    lower.includes("rate") ||
    lower.includes("429") ||
    lower.includes("resource_exhausted")
  ) {
    return fallbackJson("QUOTA", joined, 429);
  }
  if (errors.includes("MISSING_GEMINI_KEY") && !openaiKey) {
    return fallbackJson(
      "MISSING_API_KEY",
      "Configure GEMINI_API_KEY (Aoede) ou OPENAI_API_KEY (tts-1 nova).",
      503,
    );
  }
  return fallbackJson("PROVIDER_ERROR", joined, 502);
}
