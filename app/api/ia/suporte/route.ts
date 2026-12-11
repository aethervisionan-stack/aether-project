import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  MYN_SUPORTE_SYSTEM_PROMPT,
  SUPORTE_MODEL,
  SUPORTE_MODEL_FALLBACK,
  SUPORTE_TIMEOUT_MS,
  keywordFallbackReply,
  lastUserText,
  trimSuporteHistory,
  type SuporteMessage,
} from "@/lib/saas/suporte-ia";
import { enforceIpRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";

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

function friendlyJson(
  reply: string,
  extra: Record<string, unknown> = {},
): NextResponse {
  return NextResponse.json(
    {
      reply,
      model: SUPORTE_MODEL,
      ...extra,
    },
    { status: 200 },
  );
}

function extractText(response: unknown): string {
  if (!response || typeof response !== "object") return "";
  const r = response as {
    text?: unknown;
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  if (typeof r.text === "string" && r.text.trim()) return r.text.trim();
  const parts = r.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("")
      .trim();
  }
  return "";
}

function isModelUnavailable(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || "");
  const lower = msg.toLowerCase();
  return (
    lower.includes("no longer available") ||
    lower.includes("not found") ||
    lower.includes('"code":404') ||
    lower.includes("not_found")
  );
}

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
): Promise<{ ok: true; value: T } | { ok: false; reason: "timeout" | "error"; error?: unknown }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      promise
        .then((v) => ({ tag: "value" as const, v }))
        .catch((error: unknown) => ({ tag: "error" as const, error })),
      new Promise<{ tag: "timeout" }>((resolve) => {
        timer = setTimeout(() => resolve({ tag: "timeout" }), ms);
      }),
    ]);
    if (value.tag === "timeout") return { ok: false, reason: "timeout" };
    if (value.tag === "error") {
      return { ok: false, reason: "error", error: value.error };
    }
    return { ok: true, value: value.v };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateOnce(
  ai: GoogleGenAI,
  model: string,
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  system: string,
) {
  return ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction: system,
      temperature: 0.4,
      maxOutputTokens: 320,
    },
  });
}

export async function POST(request: Request) {
  let history: SuporteMessage[] = [];
  try {
    const limited = enforceIpRateLimit(request, "ia-suporte", {
      limit: 20,
      windowMs: 60_000,
    });
    if (limited) return limited;

    let body: {
      messages?: SuporteMessage[];
      contextPath?: string;
      currentPath?: string;
    } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return friendlyJson(
        keywordFallbackReply(
          "não entendi — fale comigo sobre preços, Pix, agenda ou parceria",
        ),
        { source: "fallback", code: "BAD_JSON" },
      );
    }

    history = trimSuporteHistory(body.messages || []);
    const userAsk = lastUserText(history);

    if (history.length === 0) {
      return friendlyJson(keywordFallbackReply("como começa"), {
        source: "fallback",
        code: "EMPTY_MESSAGES",
      });
    }

    // E2E-only: force keyword fallback without red errors (server must set E2E_SUPORTE_FORCE_FALLBACK=1).
    if (
      process.env.E2E_SUPORTE_FORCE_FALLBACK === "1" &&
      request.headers.get("x-e2e-force-fallback") === "1"
    ) {
      return friendlyJson(keywordFallbackReply(userAsk), {
        source: "fallback",
        code: "E2E_FORCE",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (isPlaceholderKey(apiKey)) {
      return friendlyJson(keywordFallbackReply(userAsk), {
        source: "fallback",
        code: "MISSING_API_KEY",
      });
    }

    const contextPath = String(
      body.contextPath || body.currentPath || "",
    ).slice(0, 200);
    const system = `${MYN_SUPORTE_SYSTEM_PROMPT}\n\n## Página atual\n${contextPath || "/"}.`;

    const ai = new GoogleGenAI({ apiKey: apiKey! });
    const contents = history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const modelsToTry = [SUPORTE_MODEL, SUPORTE_MODEL_FALLBACK].filter(
      (m, i, arr) => arr.indexOf(m) === i,
    );

    let lastError: unknown;
    for (const model of modelsToTry) {
      const raced = await withTimeout(
        generateOnce(ai, model, contents, system),
        SUPORTE_TIMEOUT_MS,
      );

      if (!raced.ok) {
        if (raced.reason === "timeout") {
          return friendlyJson(keywordFallbackReply(userAsk), {
            source: "fallback",
            code: "TIMEOUT",
            triedModel: model,
          });
        }
        lastError = raced.error;
        if (isModelUnavailable(raced.error) && model !== modelsToTry.at(-1)) {
          continue;
        }
        // Non-404 provider error → friendly keyword fallback (never red tech errors).
        return friendlyJson(keywordFallbackReply(userAsk), {
          source: "fallback",
          code: "PROVIDER_ERROR",
          triedModel: model,
        });
      }

      const reply = extractText(raced.value);
      if (!reply) {
        lastError = new Error("empty_reply");
        if (model !== modelsToTry.at(-1)) continue;
        return friendlyJson(keywordFallbackReply(userAsk), {
          source: "fallback",
          code: "EMPTY_REPLY",
          triedModel: model,
        });
      }

      return friendlyJson(reply, {
        source: "gemini",
        model,
      });
    }

    void lastError;
    return friendlyJson(keywordFallbackReply(userAsk), {
      source: "fallback",
      code: "PROVIDER_ERROR",
    });
  } catch {
    const userAsk = lastUserText(history);
    return friendlyJson(keywordFallbackReply(userAsk || "ajuda"), {
      source: "fallback",
      code: "PROVIDER_ERROR",
    });
  }
}
