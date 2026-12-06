import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  MENTOR_IA_MODEL,
  MENTOR_IA_SYSTEM_INSTRUCTION,
  type MentorIAMessage,
} from "@/lib/saas/mentor-ia-partners";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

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

function trimHistory(messages: MentorIAMessage[]): MentorIAMessage[] {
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
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (isPlaceholderKey(apiKey)) {
      return NextResponse.json(
        {
          error:
            "Mentor IA indisponível: configure GEMINI_API_KEY no servidor.",
          code: "MISSING_API_KEY",
        },
        { status: 503 },
      );
    }

    let body: { messages?: MentorIAMessage[] } = {};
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

    const ai = new GoogleGenAI({ apiKey: apiKey! });
    const contents = history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const response = await ai.models.generateContent({
      model: MENTOR_IA_MODEL,
      contents,
      config: {
        systemInstruction: MENTOR_IA_SYSTEM_INSTRUCTION,
        temperature: 0.55,
        maxOutputTokens: 900,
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
            "Não consegui montar a resposta agora. Enquanto isso: use Prévia Rápida (~30s) no primeiro contato e Prévia Detalhada com logo para fechar; subdomínio a partir de R$ 69,90 e .com.br a partir de R$ 120 + R$ 70/mês após 30 dias. Comissão recorrente R$ 20/mês por loja ativa.",
        },
        { status: 200 },
      );
    }

    return NextResponse.json({
      reply,
      model: MENTOR_IA_MODEL,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "mentor_ia_failed";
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
            "Estou sem cota de IA no momento. Playbook rápido: Radar → Prévia → WhatsApp; objeção iFood = economia + canal próprio; VIP sobe com ativações (VIP 3 = 15 vendas).",
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      {
        error: message,
        code: "PROVIDER_ERROR",
        reply:
          "Problema técnico ao consultar a IA. Lembrete: Prévia Rápida em 30s, Detalhada com logo/paleta, indicação 10% (R$ 15) e VIP até R$ 20k no nível 7.",
      },
      { status: 502 },
    );
  }
}
