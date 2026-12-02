import OpenAI from "openai";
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

export async function generateSiteContent(input: {
  nomeEmpresa: string;
  cidade: string;
  estilo: EstiloSite;
  descricao: string;
}): Promise<ConteudoSite> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.includes("sua_chave")) {
    throw new Error("Configure OPENAI_API_KEY em .env.local");
  }

  const openai = new OpenAI({ apiKey });

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    response_format: { type: "json_object" },
    temperature: 0.7,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: JSON.stringify({
          nomeEmpresa: input.nomeEmpresa,
          cidade: input.cidade,
          estilo: input.estilo,
          descricao: input.descricao,
        }),
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("OpenAI retornou resposta vazia");
  }

  const parsed = JSON.parse(raw) as ConteudoSite;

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
    throw new Error("JSON da OpenAI fora do formato esperado");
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
