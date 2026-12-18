import { GoogleGenAI } from "@google/genai";
import {
  copyLocalEstudio,
  foto4kDoNicho,
  nichoDaMensagem,
  roteiroLocal,
  type EstudioCopy,
} from "@/lib/saas/criativo-estudio";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";

export type CriativoFormato = "9:16" | "1:1";

function placeholderKey(key: string | undefined | null) {
  const value = String(key || "").trim();
  return !value || value === PLACEHOLDER_KEY || value.toLowerCase().includes("sua_chave");
}

function clip(raw: unknown, max: number) {
  return String(raw || "").replace(/\s+/g, " ").trim().slice(0, max);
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
- Official offer only: free setup today (R$ 0), 30 days to try, then R$ 70 per month, 0% per order. Never write R$ 150.
- Seal exactly: 0% COMISSÃO · PIX DIRETO NA CONTA
- Pix notification with Taxa MYN R$ 0,00
- Footer: ${input.link || "https://mynewstore.com.br"}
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
      console.warn(
        "[gerar-criativo] texto",
        model,
        err instanceof Error ? err.message : "falha",
      );
      lastError = "A direção de arte não respondeu.";
    }
  }
  throw new Error(lastError);
}

const PIXEL_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

type PixelHit = { dataUrl: string; model: string };

function imagemDoJson(raw: string): { base64: string; mime: string } | null {
  let json: {
    predictions?: Array<{ bytesBase64Encoded?: string; mimeType?: string }>;
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
          inline_data?: { data?: string; mime_type?: string };
        }>;
      };
    }>;
  };
  try {
    json = JSON.parse(raw) as typeof json;
  } catch {
    return null;
  }
  const pred = json.predictions?.find((item) => item.bytesBase64Encoded);
  if (pred?.bytesBase64Encoded) {
    return { base64: pred.bytesBase64Encoded, mime: pred.mimeType || "image/png" };
  }
  const parts = json.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    if (!inline?.data) continue;
    const mime =
      "mimeType" in inline && inline.mimeType
        ? inline.mimeType
        : (inline as { mime_type?: string }).mime_type;
    return { base64: inline.data, mime: mime || "image/png" };
  }
  return null;
}

async function postPixel(model: string, path: string, apiKey: string, body: unknown): Promise<string | null> {
  const url = `${PIXEL_BASE}/${path}?key=${encodeURIComponent(apiKey)}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const errorBody = await res.text();
    if (!res.ok) {
      console.error("[gerar-criativo]", model, res.status, errorBody.slice(0, 2000));
      return null;
    }
    if (!imagemDoJson(errorBody)) {
      console.error("[gerar-criativo]", model, res.status, "resposta sem imagem");
      return null;
    }
    return errorBody;
  } catch (err) {
    console.error(
      "[gerar-criativo]",
      model,
      0,
      err instanceof Error ? err.message : "falha de rede",
    );
    return null;
  }
}

async function tentarPixelsOficiais(
  apiKey: string,
  prompt: string,
  formato: CriativoFormato,
): Promise<PixelHit | null> {
  const flashBody = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
  };
  const flash = await postPixel(
    "gemini-2.5-flash-image",
    "gemini-2.5-flash-image:generateContent",
    apiKey,
    flashBody,
  );
  const primeiro = flash ? imagemDoJson(flash) : null;
  if (primeiro) {
    return {
      dataUrl: `data:${primeiro.mime};base64,${primeiro.base64}`,
      model: "gemini-2.5-flash-image",
    };
  }

  const imagen = await postPixel(
    "imagen-3.0-generate-002",
    "imagen-3.0-generate-002:predict",
    apiKey,
    {
      instances: [{ prompt }],
      parameters: {
        sampleCount: 1,
        aspectRatio: formato === "1:1" ? "1:1" : "9:16",
      },
    },
  );
  const segundo = imagen ? imagemDoJson(imagen) : null;
  if (segundo) {
    return {
      dataUrl: `data:${segundo.mime};base64,${segundo.base64}`,
      model: "imagen-3.0-generate-002",
    };
  }

  const exp = await postPixel(
    "gemini-2.0-flash-exp",
    "gemini-2.0-flash-exp:generateContent",
    apiKey,
    flashBody,
  );
  const terceiro = exp ? imagemDoJson(exp) : null;
  if (terceiro) {
    return {
      dataUrl: `data:${terceiro.mime};base64,${terceiro.base64}`,
      model: "gemini-2.0-flash-exp",
    };
  }
  return null;
}

async function copyPeloTexto(ai: GoogleGenAI, mensagem: string): Promise<Partial<EstudioCopy> | null> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Escreva a copy de um anúncio brasileiro da M Y N. Responda só JSON com as chaves headline, subtitulo, oferta e nicho.
headline: até 52 caracteres, caixa alta, sem erro de português.
subtitulo: até 90 caracteres, sobre 0% de comissão e Pix direto.
oferta: a condição que o afiliado pediu. Se falou em grátis, use "Implantação R$ 0". Nunca escreva R$ 150. Se não houver preço, use "0% de comissão".
nicho: um destes: hamburgueria, pizzaria, marmitaria, acai, sushi, salao, barbearia, manicure, bebidas, pix, delivery.
Pedido: ${mensagem}`,
            },
          ],
        },
      ],
    });
    const raw = responseText(response);
    const trecho = raw.match(/\{[\s\S]*\}/)?.[0];
    if (!trecho) return null;
    const json = JSON.parse(trecho) as {
      headline?: string;
      subtitulo?: string;
      oferta?: string;
      nicho?: string;
    };
    const nicho = nichoDaMensagem(String(json.nicho || mensagem));
    return {
      headline: clip(json.headline, 64),
      subtitulo: clip(json.subtitulo, 120),
      oferta: clip(json.oferta, 40),
      nicho,
      foto4kUrl: foto4kDoNicho(nicho),
    };
  } catch (err) {
    console.error(
      "[gerar-criativo]",
      "gemini-2.5-flash",
      0,
      err instanceof Error ? err.message : "falha",
    );
    return null;
  }
}

function estudioPronto(
  mensagem: string,
  formato: CriativoFormato,
  extra?: Partial<EstudioCopy> | null,
  model = "estudio-local",
) {
  const base = copyLocalEstudio(mensagem, formato);
  return {
    kind: "studio" as const,
    fallbackStudio: true as const,
    headline: extra?.headline || base.headline,
    subtitulo: extra?.subtitulo || base.subtitulo,
    oferta: extra?.oferta || base.oferta,
    nicho: extra?.nicho || base.nicho,
    formato,
    foto4kUrl: extra?.foto4kUrl || base.foto4kUrl,
    model,
  };
}

export async function gerarCriativoChat(input: {
  mensagemUsuario: string;
  tipoSaida: TipoSaidaCriativo;
  qualidade: QualidadeCriativo;
  formato: CriativoFormato;
  link: string;
}): Promise<
  | { kind: "image"; dataUrl: string; model: string; direcao: string }
  | {
      kind: "studio";
      fallbackStudio: true;
      headline: string;
      subtitulo: string;
      oferta: string;
      nicho: string;
      formato: CriativoFormato;
      foto4kUrl: string;
      model: string;
    }
  | { kind: "video"; storyboard: string; legenda: string; model: string }
> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const mensagem = clip(input.mensagemUsuario, 800);
  if (!mensagem) throw new Error("Escreva o que a arte deve mostrar.");
  const link = clip(input.link, 180) || "https://mynewstore.com.br";
  const semChave = placeholderKey(apiKey);

  if (input.tipoSaida === "video") {
    if (semChave) {
      const storyboard = roteiroLocal(mensagem, link);
      return { kind: "video", storyboard, legenda: storyboard, model: "estudio-local" };
    }
    try {
      const storyboard = await askText(
        new GoogleGenAI({ apiKey: apiKey! }),
        `Você dirige vídeos curtos da M Y N, loja própria com implantação R$ 0 hoje, 30 dias para testar, depois R$ 70/mês, 0% de comissão e Pix na conta do lojista.
Escreva em português do Brasil, sem erro de ortografia, um storyboard de 30 segundos pronto para gravar e postar.
Qualidade visual das cenas: ${input.qualidade === "fhd" ? "Full HD" : "4K Ultra HD"}.
Formato: ${input.formato}.
Pedido do afiliado: ${mensagem}
Link para a chamada final, copie exatamente: ${link}

Estrutura obrigatória:
GANCHO 0-3s
DEMONSTRAÇÃO 3-15s
CHAMADA 15-30s
CENAS (visual, fala e texto na tela de cada cena)
LEGENDA
HASHTAGS

Inclua a implantação grátis, os 30 dias, os R$ 70/mês, 0% por pedido e o link. Nunca escreva R$ 150.`,
      );
      const legenda = storyboard.split(/LEGENDA/i)[1]?.trim() || storyboard;
      return { kind: "video", storyboard, legenda, model: TEXT_MODELS[0] };
    } catch (err) {
      console.error(
        "[gerar-criativo]",
        "gemini-2.5-flash",
        0,
        err instanceof Error ? err.message : "falha",
      );
      const storyboard = roteiroLocal(mensagem, link);
      return { kind: "video", storyboard, legenda: storyboard, model: "estudio-local" };
    }
  }

  const direcao = `${localArtBrief({
    mensagem,
    formato: input.formato,
    qualidade: input.qualidade,
    link,
  })}

Hard rules:
- ${frameLabel(input.formato)}
- ${qualityLabel(input.qualidade)}
- Carbon black #09090B, emerald #10B981
- Realistic smartphone mockup
- Brazilian Portuguese, no spelling errors
- Seal: 0% COMISSÃO · PIX DIRETO NA CONTA
- Footer: ${link}
- One finished poster. No watermark, no blur, no extra brands.`;

  if (!semChave) {
    const image = await tentarPixelsOficiais(apiKey!, direcao, input.formato);
    if (image) {
      return { kind: "image", dataUrl: image.dataUrl, model: image.model, direcao };
    }
    const extra = await copyPeloTexto(new GoogleGenAI({ apiKey: apiKey! }), mensagem);
    return estudioPronto(mensagem, input.formato, extra, extra ? "gemini-2.5-flash" : "estudio-local");
  }

  return estudioPronto(mensagem, input.formato);
}
