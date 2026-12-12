import { GoogleGenAI } from "@google/genai";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";

const MODELS = [
  "gemini-2.5-flash-image",
  "gemini-2.0-flash-preview-image-generation",
];

export type CriativoFormato = "9:16" | "1:1";

function placeholderKey(key: string | undefined | null) {
  const value = String(key || "").trim();
  return !value || value === PLACEHOLDER_KEY || value.toLowerCase().includes("sua_chave");
}

function clip(raw: unknown, max: number) {
  return String(raw || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function extractInlineImage(response: unknown): { base64: string; mime: string } | null {
  const row = response as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
          inline_data?: { data?: string; mime_type?: string };
        }>;
      };
    }>;
  };
  const parts = row.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    if (inline?.data) {
      const mime =
        "mimeType" in inline
          ? inline.mimeType
          : (inline as { mime_type?: string }).mime_type;
      return {
        base64: inline.data,
        mime: mime || "image/png",
      };
    }
  }
  return null;
}

export type TipoSaidaCriativo = "arte" | "stories" | "video";
export type QualidadeCriativo = "4k" | "fhd";

const TEXT_MODELS = ["gemini-2.5-flash", "gemini-3.5-flash-lite"] as const;

function frameLabel(formato: CriativoFormato) {
  return formato === "1:1"
    ? "square 1:1 feed and WhatsApp poster"
    : "vertical 9:16 Stories, Reels and TikTok poster";
}

function qualityLabel(qualidade: QualidadeCriativo) {
  return qualidade === "fhd"
    ? "Full HD, clean and sharp"
    : "4K Ultra HD, tack sharp, studio lighting";
}

function localArtBrief(input: {
  mensagem: string;
  formato: CriativoFormato;
  qualidade: QualidadeCriativo;
  link: string;
}) {
  return `One photorealistic premium advertising poster, ${frameLabel(input.formato)}, ${qualityLabel(input.qualidade)}, for M Y N (MYNEWSTORE).

Affiliate request, keep every price and niche they named: ${input.mensagem}

Agency rules:
- Carbon black background #09090B and emerald glow #10B981
- Realistic modern smartphone mockup with a sharp photo of the niche inside the screen
- Correct Brazilian Portuguese, no spelling errors
- Seal exactly: 0% COMISSÃO · PIX DIRETO NA CONTA
- Pix notification with Taxa MYN R$ 0,00
- Footer: ${input.link || "mynewstore.com.br"}
- One finished poster. No watermark, no blur, no extra brands.`;
}

function responseText(response: unknown): string {
  const row = response as { text?: string; candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  if (typeof row.text === "string" && row.text.trim()) return row.text.trim();
  const parts = row.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text || "").join("\n").trim();
}

async function askText(ai: GoogleGenAI, text: string) {
  let lastError = "A direção de arte não respondeu.";
  for (const model of TEXT_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text }] }],
      });
      const out = responseText(response);
      if (out) return out;
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError;
    }
  }
  throw new Error(lastError);
}

export async function gerarCriativoChat(input: {
  mensagemUsuario: string;
  tipoSaida: TipoSaidaCriativo;
  qualidade: QualidadeCriativo;
  formato: CriativoFormato;
  link: string;
}): Promise<
  | { kind: "image"; dataUrl: string; model: string; direcao: string }
  | { kind: "video"; storyboard: string; legenda: string; model: string }
> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (placeholderKey(apiKey)) {
    throw new Error("A geração de artes está indisponível: configure GEMINI_API_KEY.");
  }
  const mensagem = clip(input.mensagemUsuario, 800);
  if (!mensagem) throw new Error("Escreva o que a arte deve mostrar.");
  const link = clip(input.link, 80) || "mynewstore.com.br";
  const ai = new GoogleGenAI({ apiKey: apiKey! });

  if (input.tipoSaida === "video") {
    const storyboard = await askText(
      ai,
      `Você dirige vídeos curtos da M Y N (mynewstore.com.br), loja própria com 0% de comissão e Pix direto.
Escreva em português do Brasil, sem erro de ortografia, um storyboard completo de 25 segundos pronto para gravar e postar.
Qualidade visual das cenas: ${input.qualidade === "fhd" ? "Full HD" : "4K Ultra HD"}.
Formato: ${input.formato}.
Pedido do afiliado: ${mensagem}
Link para a chamada final: ${link}

Estrutura obrigatória:
GANCHO 0-3s
DEMONSTRAÇÃO 3-15s
CHAMADA 15-25s
CENAS (visual, fala e texto na tela de cada cena)
LEGENDA
HASHTAGS

Inclua 0% de comissão e Pix direto na conta. Não invente preço que o afiliado não pediu.`,
    );
    const legenda = storyboard.split(/LEGENDA/i)[1]?.trim() || storyboard;
    return { kind: "video", storyboard, legenda, model: TEXT_MODELS[0] };
  }

  let direcao = localArtBrief({
    mensagem,
    formato: input.formato,
    qualidade: input.qualidade,
    link,
  });
  try {
    const enriched = await askText(
      ai,
      `You are the art director of M Y N (MYNEWSTORE), a Brazilian store SaaS with 0% commission and instant Pix.
Rewrite the affiliate request into one English image-generation brief.
Keep every niche, dish and price they named. Do not add a price they did not mention.
Force: carbon black #09090B, emerald #10B981, realistic modern smartphone mockup, sharp studio photo of the niche inside the phone, Brazilian Portuguese typography with zero spelling mistakes, seal "0% COMISSÃO · PIX DIRETO NA CONTA", Pix notice "Taxa MYN: R$ 0,00".
Output: ${input.tipoSaida === "stories" ? "Stories/Reels template" : "feed template / ad art"}.
Frame: ${frameLabel(input.formato)}. Quality: ${qualityLabel(input.qualidade)}.
Footer link: ${link}
Affiliate request: ${mensagem}
Return only the brief.`,
    );
    if (enriched) direcao = enriched;
  } catch {
    /* the local brief already carries the M Y N rules */
  }

  const text = `${direcao}

Hard rules:
- ${frameLabel(input.formato)}
- ${qualityLabel(input.qualidade)}
- Carbon black #09090B, emerald #10B981
- Realistic smartphone mockup
- Brazilian Portuguese, no spelling errors
- Seal: 0% COMISSÃO · PIX DIRETO NA CONTA
- Footer: ${link}
- One finished poster. No watermark, no blur, no extra brands.`;

  let lastError = "A IA não devolveu uma imagem.";
  for (const model of MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text }] }],
        config: { responseModalities: ["IMAGE"] },
      });
      const image = extractInlineImage(response);
      if (!image?.base64) continue;
      return {
        kind: "image",
        dataUrl: `data:${image.mime};base64,${image.base64}`,
        model,
        direcao,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError;
    }
  }
  throw new Error(lastError);
}
