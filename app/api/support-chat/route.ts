import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  SUPPORT_CHAT_MODEL,
  SUPPORT_SYSTEM_INSTRUCTION,
  type SupportChatMessage,
} from "@/lib/saas/support-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MAX_HISTORY = 16;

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

function trimHistory(messages: SupportChatMessage[]): SupportChatMessage[] {
  return messages
    .filter(
      (m) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 4000),
    }))
    .slice(-MAX_HISTORY);
}

export async function POST(request: Request) {
  try {
    const { enforceAiRateLimit } = await import("@/lib/security/rateLimit");
    const limited = enforceAiRateLimit(request);
    if (limited) return limited;
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (isPlaceholderKey(apiKey)) {
      return NextResponse.json(
        {
          error:
            "Assistente indisponível: configure GEMINI_API_KEY no servidor.",
          code: "MISSING_API_KEY",
        },
        { status: 503 },
      );
    }

    let body: {
      messages?: SupportChatMessage[];
      currentPath?: string;
    } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json(
        { error: "JSON inválido.", code: "BAD_JSON" },
        { status: 400 },
      );
    }

    const history = trimHistory(body.messages || []);
    if (history.length === 0) {
      return NextResponse.json(
        { error: "Envie ao menos uma mensagem.", code: "EMPTY_MESSAGES" },
        { status: 400 },
      );
    }

    const currentPath = String(body.currentPath || "").slice(0, 200);
    const system = `${SUPPORT_SYSTEM_INSTRUCTION}\n\n## Contexto da sessão\nPágina atual do usuário: ${currentPath || "/"}.`;

    const ai = new GoogleGenAI({ apiKey: apiKey! });
    const contents = history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const response = await ai.models.generateContent({
      model: SUPPORT_CHAT_MODEL,
      contents,
      config: {
        systemInstruction: system,
        temperature: 0.55,
        maxOutputTokens: 700,
      },
    });

    const reply =
      typeof response.text === "string" ? response.text.trim() : "";
    if (!reply) {
      return NextResponse.json(
        {
          error: "Resposta vazia do modelo. Tente de novo.",
          code: "EMPTY_REPLY",
          reply:
            "Desculpe, não consegui montar a resposta agora. Pergunte de novo em instantes — posso explicar Site vs Loja, preços (R$ 300 subdomínio ou R$ 400 .com.br + R$ 70/mês após 30 dias) ou o Pix split.",
        },
        { status: 200 },
      );
    }

    return NextResponse.json({
      reply,
      model: SUPPORT_CHAT_MODEL,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "support_chat_failed";
    const lower = message.toLowerCase();
    if (
      lower.includes("quota") ||
      lower.includes("rate") ||
      lower.includes("429") ||
      lower.includes("resource_exhausted")
    ) {
      return NextResponse.json(
        {
          error: "Cota do Gemini esgotada. Tente em instantes.",
          code: "QUOTA",
          reply:
            "Estou temporariamente sem cota de IA. Enquanto isso: ativação R$ 300 (subdomínio) ou R$ 400 (.com.br) e depois R$ 70/mês após 30 dias; Loja Completa recebe Pix com 0% de comissão da plataforma.",
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      {
        error: message,
        code: "PROVIDER_ERROR",
        reply:
          "Tive um problema técnico ao consultar a IA. Posso adiantar: Site Catálogo finaliza no WhatsApp; Loja Completa cobra Pix no site; frete 99 pode ser automático após o pagamento.",
      },
      { status: 502 },
    );
  }
}
