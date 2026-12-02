import { GoogleGenAI } from "@google/genai";
import type { CatalogoProduto, RecursoVenda } from "./commerce";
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

const SYSTEM_PROMPT = `Você é um copywriter sênior de agência digital, especializado em empresas locais brasileiras (Google + WhatsApp + loja/cardápio).

Responda APENAS com um único objeto JSON válido (sem markdown e sem texto fora do JSON), no formato:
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
    {
      "id": string,
      "nome": string,
      "descricao": string,
      "preco": number,
      "categoria": string,
      "destaque": boolean,
      "imagemUrl": string
    }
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
- Tom comercial claro, humano e persuasivo em português do Brasil (pt-BR natural, com acentos corretos).
- Adapte headline, CTAs e estrutura ao OBJETIVO e aos RECURSOS DE VENDAS (loja, agendamento, calculadora).
- Adapte o tom visual à ARQUITETURA (editorial luxo / tech conversão / impacto local).
- Use a PALETA/COR informada: corPrimaria e corSecundaria em hex (#RRGGBB).
- catalogo: 6 a 8 itens. preco deve ser NUMBER em BRL (ex.: 49.9). Categorias reais: "Lanches", "Bebidas", "Combos", "Sobremesas", etc.
- catalogo.imagemUrl: deixe "" (vazio) — fotos são anexadas no servidor; preserve imagemUrl se o item manual já trouxer URL.
- Se o usuário enviou itens manuais, USE-OS como base e melhore só as descrições (não mude preços sem necessidade).
- Se NÃO houver itens manuais, invente um cardápio/catálogo completo e persuasivo com preços sugeridos realistas.
- servicos: 3 ou 4. diferenciais: 3. depoimentos: 3. faq: 4.
- planos: 3 pacotes. comoFunciona: 3 passos. numerosAutoridade: 3.
- Nunca use placeholders genéricos tipo "Empresa X" ou "Lorem ipsum".
- Se não souber um detalhe, invente algo plausível para a cidade/nicho — nunca devolva campos vazios.`;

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

  if (!text || text === "{}" || text === "null") {
    throw new Error("JSON vazio");
  }

  if (text.startsWith("{") && text.endsWith("}")) return text;

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const sliced = text.slice(start, end + 1).trim();
    if (sliced.length < 3 || sliced === "{}") {
      throw new Error("JSON vazio");
    }
    return sliced;
  }

  throw new Error("JSON não encontrado");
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
  chavePix: string;
  recursosVendas: RecursoVenda[];
  catalogoManual: CatalogoProduto[];
  tipoSite?: "vitrine" | "completo";
  modoPrincipal?: "site" | "loja";
  templateLoja?: import("./commerce").TemplateLoja;
  estiloVisual?: import("./estilo-visual").EstiloVisual;
  categoriasOrdem?: string[];
  useLogoPalette?: boolean;
  tokenGateway?: string;
  tokenWhatsappApi?: string;
}): Promise<ConteudoSite> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    throw new Error(
      "Falta a chave do Gemini. Configure GEMINI_API_KEY em .env.local.",
    );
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
    recursosVendas: input.recursosVendas,
    chavePixInformada: Boolean(input.chavePix),
    tipoSite: input.tipoSite || "vitrine",
    modoPrincipal: input.modoPrincipal || "site",
    catalogoManual: input.catalogoManual,
    instrucao:
      input.catalogoManual.length > 0
        ? "Use os itens de catalogoManual como base do catalogo (melhore descrições; preserve preços). Complete até 6–8 itens se faltar."
        : "Monte um catalogo completo de 6–8 itens com preços numéricos sugeridos e categorias variadas.",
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
    throw new Error(
      "A IA não devolveu conteúdo. Tente de novo em instantes.",
    );
  }

  let parsed: Partial<ConteudoSite>;
  try {
    const jsonText = extractJsonObject(raw);
    parsed = JSON.parse(jsonText) as Partial<ConteudoSite>;
  } catch {
    throw new Error(
      "A IA devolveu um texto inválido. Vamos usar um conteúdo local de reserva.",
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Object.keys(parsed).length === 0
  ) {
    throw new Error(
      "A IA devolveu JSON vazio. Vamos usar um conteúdo local de reserva.",
    );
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
    throw new Error(
      "A IA incompletou o texto do site. Vamos completar com um modelo local.",
    );
  }

  const catalogo =
    Array.isArray(parsed.catalogo) && parsed.catalogo.length > 0
      ? parsed.catalogo
      : input.catalogoManual;

  const merged = withContentDefaults(
    {
      ...parsed,
      objetivo: input.objetivo,
      arquitetura: input.arquitetura,
      paletaPreset: input.paletaPreset,
      modulos: input.modulos,
      corPrimaria: input.corPrimaria || parsed.corPrimaria,
      corSecundaria: input.corSecundaria || parsed.corSecundaria,
      chavePix: input.chavePix,
      recursosVendas: input.recursosVendas,
      tipoSite: input.tipoSite || "vitrine",
      modoPrincipal: input.modoPrincipal || "site",
      templateLoja: input.templateLoja || "delivery_rapido",
      estiloVisual: input.estiloVisual,
      categoriasOrdem: input.categoriasOrdem,
      useLogoPalette: input.useLogoPalette !== false,
      tokenGateway: input.tokenGateway || "",
      tokenWhatsappApi: input.tokenWhatsappApi || "",
      catalogo: input.modoPrincipal === "site" ? [] : catalogo,
    },
    {
      cidade: input.cidade,
      estilo: input.estilo,
    },
  );

  return merged;
}
