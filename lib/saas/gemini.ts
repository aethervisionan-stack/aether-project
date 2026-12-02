import { GoogleGenAI } from "@google/genai";
import type { ConteudoSite, EstiloSite } from "./types";

const SYSTEM_PROMPT = `Você é um copywriter sênior especializado em sites de empresas locais brasileiras.
Responda APENAS com JSON válido (sem markdown), no formato:
{
  "headline": string,
  "subheadline": string,
  "sobreNos": string,
  "servicos": [{ "titulo": string, "descricao": string }],
  "diferenciais": [string, string, string],
  "ctaTexto": string
}
Regras:
- Tom comercial, claro e persuasivo em português do Brasil.
- servicos: 3 ou 4 itens.
- diferenciais: exatamente 3 itens curtos.
- Adapte o tom ao estilo visual informado.`;

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MODEL = process.env.GEMINI_SITE_MODEL?.trim() || "gemini-3.5-flash-lite";

function isPlaceholderKey(key: string | undefined): boolean {
  if (!key) return true;
  const k = key.trim();
  if (!k) return true;
  const upper = k.toUpperCase();
  if (upper === PLACEHOLDER_KEY) return true;
  if (upper.startsWith("COLE_AQUI")) return true;
  if (upper.includes("YOUR_") || upper.includes("REPLACE") || upper.includes("SUA_CHAVE")) {
    return true;
  }
  return false;
}

/** Strip markdown fences / prose so JSON.parse stays reliable. */
function extractJsonObject(raw: string): string {
  let text = raw.trim();

  // Remove BOM and zero-width chars that sometimes prefix model output
  text = text.replace(/^\uFEFF/, "").replace(/^[\u200B-\u200D\u2060]+/, "");

  // Prefer fenced ```json ... ``` / ``` ... ``` blocks when present
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    text = fenced[1].trim();
  } else {
    // Drop a leading fence line even if the closing fence is missing
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  }

  if (text.startsWith("{") && text.endsWith("}")) return text;

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return text.slice(start, end + 1).trim();
  }

  return text;
}

export async function generateSiteContent(input: {
  nomeEmpresa: string;
  cidade: string;
  estilo: EstiloSite;
  descricao: string;
}): Promise<ConteudoSite> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    throw new Error("Configure GEMINI_API_KEY em .env.local");
  }

  const ai = new GoogleGenAI({ apiKey: apiKey! });

  const userPayload = JSON.stringify({
    nomeEmpresa: input.nomeEmpresa,
    cidade: input.cidade,
    estilo: input.estilo,
    descricao: input.descricao,
  });

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [{ text: userPayload }],
      },
    ],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.7,
      maxOutputTokens: 2048,
      responseMimeType: "application/json",
    },
  });

  const raw = typeof response.text === "string" ? response.text.trim() : "";
  if (!raw) {
    throw new Error("Gemini retornou resposta vazia");
  }

  let parsed: ConteudoSite;
  try {
    parsed = JSON.parse(extractJsonObject(raw)) as ConteudoSite;
  } catch {
    throw new Error("Gemini retornou JSON inválido");
  }

  if (
    !parsed.headline ||
    !parsed.subheadline ||
    !parsed.sobreNos ||
    !Array.isArray(parsed.servicos) ||
    parsed.servicos.length < 3 ||
    !Array.isArray(parsed.diferenciais) ||
    parsed.diferenciais.length < 3 ||
    !parsed.ctaTexto
  ) {
    throw new Error("JSON do Gemini fora do formato esperado");
  }

  return {
    headline: String(parsed.headline),
    subheadline: String(parsed.subheadline),
    sobreNos: String(parsed.sobreNos),
    servicos: parsed.servicos.slice(0, 4).map((s) => ({
      titulo: String(s.titulo),
      descricao: String(s.descricao),
    })),
    diferenciais: parsed.diferenciais.slice(0, 3).map(String),
    ctaTexto: String(parsed.ctaTexto),
  };
}
