import { GoogleGenAI } from "@google/genai";
import {
  withContentDefaults,
  type ConteudoSite,
  type EstiloSite,
} from "./types";

const SYSTEM_PROMPT = `Você é um Senior Copywriter de agência digital premium, especializado em empresas locais brasileiras de alta conversão (Google + WhatsApp).

Responda APENAS com JSON válido (sem markdown e sem texto fora do JSON), no formato:
{
  "headline": string,
  "subheadline": string,
  "sobreNos": string,
  "servicos": [{ "titulo": string, "descricao": string }],
  "diferenciais": [string, string, string],
  "ctaTexto": string,
  "depoimentos": [
    { "nome": string, "cargo": string, "texto": string },
    { "nome": string, "cargo": string, "texto": string },
    { "nome": string, "cargo": string, "texto": string }
  ],
  "faq": [
    { "pergunta": string, "resposta": string },
    { "pergunta": string, "resposta": string },
    { "pergunta": string, "resposta": string },
    { "pergunta": string, "resposta": string }
  ],
  "corPrimaria": string,
  "corSecundaria": string
}

Regras:
- Tom comercial premium, claro e persuasivo em português do Brasil.
- headline impactante (máx. ~12 palavras); subheadline objetiva.
- servicos: 3 ou 4 itens alinhados ao nicho descrito.
- diferenciais: exatamente 3 itens curtos e concretos.
- depoimentos: exatamente 3, ficcionais porém realistas e alinhados ao nicho/cidade (sem celebridades).
- faq: exatamente 4 perguntas que um cliente local faria de verdade.
- corPrimaria e corSecundaria: hex (#RRGGBB) combinando o segmento + estilo visual informado.
  Evite roxo genérico; prefira paletas sofisticadas (teal, slate, navy, forest, champagne).
- Adapte o tom ao estilo visual: "Moderno Escuro", "Limpo Corporativo" ou "Acolhedor Local".
- Sem placeholders genéricos como "Empresa X" ou "Lorem ipsum".`;

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MODEL = process.env.GEMINI_SITE_MODEL?.trim() || "gemini-3.5-flash-lite";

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

/** Strip markdown fences / prose so JSON.parse stays reliable. */
function extractJsonObject(raw: string): string {
  let text = raw.trim();

  text = text.replace(/^\uFEFF/, "").replace(/^[\u200B-\u200D\u2060]+/, "");

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    text = fenced[1].trim();
  } else {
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
    instrucao:
      "Gere copy de site institucional premium para conversão via WhatsApp.",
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
      maxOutputTokens: 4096,
      responseMimeType: "application/json",
    },
  });

  const raw = typeof response.text === "string" ? response.text.trim() : "";
  if (!raw) {
    throw new Error("Gemini retornou resposta vazia");
  }

  let parsed: Partial<ConteudoSite>;
  try {
    parsed = JSON.parse(extractJsonObject(raw)) as Partial<ConteudoSite>;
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

  return withContentDefaults(parsed, {
    cidade: input.cidade,
    estilo: input.estilo,
  });
}
