import { GoogleGenAI } from "@google/genai";
import type {
  ArquiteturaSite,
  ModuloSite,
  ObjetivoSite,
  PaletaPreset,
} from "./personalization";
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
  "corSecundaria": string,
  "comoFunciona": [
    { "titulo": string, "descricao": string },
    { "titulo": string, "descricao": string },
    { "titulo": string, "descricao": string }
  ],
  "planos": [
    { "nome": string, "preco": string, "itens": [string], "destaque": boolean }
  ],
  "catalogo": [
    { "nome": string, "preco": string, "tag": string, "descricao": string }
  ],
  "numerosAutoridade": [
    { "label": string, "valor": string }
  ],
  "urgenciaTexto": string,
  "calculadora": {
    "titulo": string,
    "opcoes": [{ "label": string, "valorBase": string }]
  },
  "horarioFuncionamento": string,
  "enderecoSugestao": string
}

Regras:
- Tom comercial premium, claro e persuasivo em português do Brasil.
- Adapte headline, CTAs e estrutura ao OBJETIVO informado (orçamentos / agendamento / catálogo / portfólio).
- Adapte o tom visual à ARQUITETURA (editorial luxo / tech conversão / impacto local).
- Use a PALETA/COR informada: corPrimaria e corSecundaria em hex (#RRGGBB). Se o usuário mandou cor custom, respeite-a como primaria.
- Gere conteúdo rico para TODOS os módulos possíveis (mesmo se alguns não forem exibidos).
- servicos: 3 ou 4. diferenciais: 3. depoimentos: 3. faq: 4.
- catalogo: 3 a 6 itens com preços realistas em BRL (pode ser "Sob consulta").
- planos: 3 pacotes com itens.
- comoFunciona: exatamente 3 passos.
- numerosAutoridade: 3 métricas de autoridade alinhadas ao nicho.
- Sem placeholders genéricos tipo "Empresa X" ou "Lorem ipsum".`;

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
  objetivo: ObjetivoSite;
  arquitetura: ArquiteturaSite;
  paletaPreset: PaletaPreset;
  corPrimaria: string;
  corSecundaria: string;
  modulos: ModuloSite[];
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
    objetivo: input.objetivo,
    arquitetura: input.arquitetura,
    paletaPreset: input.paletaPreset,
    corPrimaria: input.corPrimaria,
    corSecundaria: input.corSecundaria,
    modulosSelecionados: input.modulos,
    instrucao:
      "Personalize copy, CTAs e módulos para NÃO parecer template genérico. Respeite objetivo + arquitetura + cor.",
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
      temperature: 0.75,
      maxOutputTokens: 8192,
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

  const merged = withContentDefaults(
    {
      ...parsed,
      objetivo: input.objetivo,
      arquitetura: input.arquitetura,
      paletaPreset: input.paletaPreset,
      modulos: input.modulos,
      corPrimaria: input.corPrimaria || parsed.corPrimaria,
      corSecundaria: input.corSecundaria || parsed.corSecundaria,
    },
    {
      cidade: input.cidade,
      estilo: input.estilo,
    },
  );

  return merged;
}
