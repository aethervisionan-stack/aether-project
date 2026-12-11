import { GoogleGenAI } from "@google/genai";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MODELS = ["gemini-2.5-flash", "gemini-3.5-flash-lite"] as const;
const MAX_DESCRICAO = 140;

export type DescreverFotoInput = {
  imageBase64: string;
  mimeType?: string;
  nicho?: string;
  nomeAtual?: string;
};

export type DescreverFotoResult = {
  ok: true;
  nome: string;
  descricao: string;
  model: string;
};

export type DescreverFotoError = {
  ok: false;
  error: string;
  code?: string;
};

function isPlaceholderKey(key: string | undefined | null): boolean {
  const k = String(key || "").trim();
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

function stripDataUrl(input: string): { mime: string; base64: string } {
  const m = input.match(/^data:([^;]+);base64,(.+)$/i);
  if (m) return { mime: m[1], base64: m[2] };
  return { mime: "image/jpeg", base64: input.replace(/\s+/g, "") };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  let text = String(raw || "").trim();
  text = text.replace(/^\uFEFF/, "").replace(/^[\u200B-\u200D\u2060]+/, "");

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    text = fenced[1].trim();
  } else {
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  }

  if (!text.startsWith("{") || !text.endsWith("}")) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      text = text.slice(start, end + 1).trim();
    }
  }

  const parsed = JSON.parse(text) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("JSON inválido");
  }
  return parsed as Record<string, unknown>;
}

function buildPrompt(nicho?: string, nomeAtual?: string): string {
  const niche = String(nicho || "").trim() || "negócio local";
  const current = String(nomeAtual || "").trim();
  return [
    "Você analisa a foto de um produto/serviço de cardápio ou catálogo de um negócio brasileiro.",
    `Nicho do negócio: ${niche}.`,
    current ? `Nome atual informado (pode melhorar se genérico): ${current}.` : "",
    "Responda APENAS com um único objeto JSON válido, sem markdown e sem texto fora do JSON, no formato:",
    '{"nome":"string","descricao":"string"}',
    "Regras:",
    "- Idioma: português do Brasil (pt-BR), natural e comercial.",
    "- nome: curto, atrativo e específico do que aparece na foto (ex.: Smash Burger Duplo).",
    "- descricao: legenda de venda com no máximo 140 caracteres.",
    "- Não invente preços. Não use placeholders genéricos.",
    "- Se a foto for ambígua, escolha o nome/descrição mais plausível para o nicho.",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function descreverFotoProduto(
  input: DescreverFotoInput,
): Promise<DescreverFotoResult | DescreverFotoError> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    return {
      ok: false,
      error:
        "IA temporariamente indisponível. Sua foto já foi salva — preencha nome e descrição à mão.",
      code: "MISSING_API_KEY",
    };
  }

  const raw = String(input.imageBase64 || "").trim();
  if (!raw) {
    return { ok: false, error: "Informe imageBase64.", code: "MISSING_IMAGE" };
  }

  const stripped = stripDataUrl(raw);
  const mimeType =
    String(input.mimeType || "").trim() || stripped.mime || "image/jpeg";
  const base64 = stripped.base64;
  if (!base64 || base64.length < 32) {
    return { ok: false, error: "Imagem inválida.", code: "BAD_IMAGE" };
  }

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  let lastError: unknown = null;
  for (const model of MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              { text: buildPrompt(input.nicho, input.nomeAtual) },
              { inlineData: { mimeType, data: base64 } },
            ],
          },
        ],
        config: {
          temperature: 0.4,
          maxOutputTokens: 400,
          responseMimeType: "application/json",
        },
      });

      const rawText =
        typeof response.text === "string" ? response.text.trim() : "";
      if (!rawText) {
        lastError = new Error("empty");
        continue;
      }

      const parsed = extractJsonObject(rawText);
      const nome = String(parsed.nome || "").trim();
      let descricao = String(parsed.descricao || "").trim();
      if (!nome) {
        return {
          ok: false,
          error:
            "Não entendemos bem esta foto. Digite o nome do item ou envie outra imagem.",
          code: "BAD_PAYLOAD",
        };
      }
      if (descricao.length > MAX_DESCRICAO) {
        descricao = descricao.slice(0, MAX_DESCRICAO).trim();
      }

      return {
        ok: true,
        nome,
        descricao,
        model,
      };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err || "");
      const lower = msg.toLowerCase();
      const unavailable =
        lower.includes("no longer available") ||
        lower.includes("not found") ||
        lower.includes('"code":404') ||
        lower.includes("not_found");
      if (!unavailable) break;
    }
  }

  console.error(
    "[descrever-foto]",
    lastError instanceof Error ? lastError.message : lastError,
  );
  return {
    ok: false,
    error:
      "Não conseguimos analisar a foto agora. Sua imagem já está salva — edite nome e descrição quando quiser.",
    code: "GEMINI_ERROR",
  };
}
