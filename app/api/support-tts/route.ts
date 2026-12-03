import { GoogleGenAI, Modality } from "@google/genai";
import { NextResponse } from "next/server";
import {
  SUPPORT_TTS_MODEL,
  SUPPORT_TTS_VOICE,
  ensureWavBase64,
  stripMarkdownForSpeech,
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

function fallbackJson(
  code: string,
  error: string,
  status: number,
) {
  return NextResponse.json(
    {
      fallback: true as const,
      code,
      error,
      hint: "speechSynthesis",
      preferredVoice: "Ara",
      lang: "pt-BR",
    },
    { status },
  );
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (isPlaceholderKey(apiKey)) {
      return fallbackJson(
        "MISSING_API_KEY",
        "Configure GEMINI_API_KEY para TTS Gemini (Aoede).",
        503,
      );
    }

    let body: { text?: string } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return fallbackJson("BAD_JSON", "JSON inválido.", 400);
    }

    const plain = stripMarkdownForSpeech(String(body.text || "")).slice(
      0,
      MAX_CHARS,
    );
    if (!plain) {
      return fallbackJson("EMPTY_TEXT", "Texto vazio para TTS.", 400);
    }

    const ai = new GoogleGenAI({ apiKey: apiKey! });
    const response = await ai.models.generateContent({
      model: SUPPORT_TTS_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Leia em português do Brasil, tom claro e acolhedor de suporte comercial:\n\n${plain}`,
            },
          ],
        },
      ],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: SUPPORT_TTS_VOICE },
          },
          languageCode: "pt-BR",
        },
      },
    });

    const inline =
      response.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data,
      )?.inlineData;

    const rawB64 =
      typeof inline?.data === "string" ? inline.data.trim() : "";
    if (!rawB64) {
      return fallbackJson(
        "EMPTY_AUDIO",
        "Gemini TTS não retornou áudio.",
        502,
      );
    }

    const audioBase64 = ensureWavBase64(rawB64);
    return NextResponse.json({
      fallback: false as const,
      audioBase64,
      mimeType: "audio/wav",
      voice: SUPPORT_TTS_VOICE,
      model: SUPPORT_TTS_MODEL,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "support_tts_failed";
    const lower = message.toLowerCase();
    if (
      lower.includes("quota") ||
      lower.includes("rate") ||
      lower.includes("429") ||
      lower.includes("resource_exhausted")
    ) {
      return fallbackJson("QUOTA", message, 429);
    }
    return fallbackJson("PROVIDER_ERROR", message, 502);
  }
}
