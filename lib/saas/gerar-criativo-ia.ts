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

function prompt(input: {
  nicho: string;
  oferta: string;
  formato: CriativoFormato;
  gancho: string;
  link: string;
}) {
  const frame =
    input.formato === "1:1"
      ? "square 1:1 social feed poster"
      : "vertical 9:16 Stories, Reels and TikTok poster";
  return `Create one photorealistic premium advertising poster, ${frame}, for the Brazilian SaaS brand M Y N (MYNEWSTORE).

Agency style, like a Stripe or Apple ad:
- Carbon black background #09090B with a soft emerald glow #10B981
- Huge editorial headline in correct Portuguese: "${input.nicho}: PARE DE PERDER 27% POR PEDIDO"
- The "27%" is emerald, the rest is white
- Subtitle: "Tenha seu cardápio próprio e venda sem taxas abusivas"
- A modern smartphone mockup in the center showing a sharp 4K photo of this niche: ${input.nicho}
- The phone screen is a dark delivery app with a real dish photo, a price, and a green WhatsApp button
- Glass badge: "0% COMISSÃO · PIX DIRETO NA CONTA"
- Floating bank notification: "Novo Pedido via Pix: ${input.oferta}" and "(Taxa MYN: R$ 0,00)"
- Offer line the affiliate asked to feature: "${input.oferta}"
- Affiliate hook, only if it fits cleanly: "${input.gancho}"
- Short link in the footer, small and correct: ${input.link || "mynewstore.com.br"}
- Bottom pills: "Vitrine 4K" · "Pronta em 2 min" · "WhatsApp Direto"
- Green pill button: "CRIE SUA LOJA AGORA"
- Footer: "MYN · mynewstore.com.br · 100% de lucro para o lojista"

Portuguese spelling must be correct. No extra brands, no watermark, no blur, no collage of random text. One finished poster only.`;
}

export async function gerarCriativoIa(input: {
  nicho: string;
  oferta: string;
  formato: CriativoFormato;
  gancho: string;
  link: string;
}): Promise<{ dataUrl: string; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (placeholderKey(apiKey)) {
    throw new Error("A geração de artes está indisponível: configure GEMINI_API_KEY.");
  }
  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const text = prompt({
    nicho: clip(input.nicho, 40) || "Delivery",
    oferta: clip(input.oferta, 40) || "R$ 70/mês",
    formato: input.formato,
    gancho: clip(input.gancho, 280),
    link: clip(input.link, 80),
  });
  let lastError = "A IA não devolveu uma imagem.";
  for (const model of MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text }] }],
        config: {
          responseModalities: ["IMAGE"],
        },
      });
      const image = extractInlineImage(response);
      if (!image?.base64) continue;
      return {
        dataUrl: `data:${image.mime};base64,${image.base64}`,
        model,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError;
    }
  }
  throw new Error(lastError);
}
