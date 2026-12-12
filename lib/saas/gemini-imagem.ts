/** Modelos de imagem ativos na API v1beta, na ordem de tentativa. */
export const GEMINI_IMAGE_MODELS = [
  "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
  "gemini-3-pro-image",
] as const;

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

export type GeminiImagemParte =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

type GeminiImagemJson = {
  error?: { message?: string; code?: number; status?: string };
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: { data?: string; mimeType?: string };
        inline_data?: { data?: string; mime_type?: string };
      }>;
    };
  }>;
};

function imagemDaResposta(json: GeminiImagemJson): { base64: string; mime: string } | null {
  const parts = json.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    if (!inline?.data) continue;
    const mime =
      "mimeType" in inline
        ? inline.mimeType
        : (inline as { mime_type?: string }).mime_type;
    return { base64: inline.data, mime: mime || "image/png" };
  }
  return null;
}

function detalheLog(body: string): string {
  try {
    const parsed = JSON.parse(body) as GeminiImagemJson;
    return String(parsed.error?.message || parsed.error?.status || "").slice(0, 180);
  } catch {
    return body.replace(/\s+/g, " ").slice(0, 180);
  }
}

function tentarProximo(status: number, detalhe: string): boolean {
  if (status === 404 || status === 408 || status === 429 || status >= 500) return true;
  const texto = detalhe.toLowerCase();
  return (
    texto.includes("not found") ||
    texto.includes("is not found") ||
    texto.includes("not supported") ||
    texto.includes("unavailable") ||
    texto.includes("not available")
  );
}

async function chamarModelo(
  apiKey: string,
  model: string,
  parts: GeminiImagemParte[],
): Promise<{ dataUrl: string; mime: string; model: string } | null> {
  const url = `${ENDPOINT}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      }),
      signal: AbortSignal.timeout(25_000),
    });
  } catch (err) {
    console.warn(
      `[gemini-imagem] ${model} rede`,
      err instanceof Error ? err.message : "falha",
    );
    return null;
  }

  const body = await res.text();
  if (!res.ok) {
    const detalhe = detalheLog(body);
    console.warn(`[gemini-imagem] ${model} ${res.status} ${detalhe}`);
    if (res.status === 401) {
      throw new Error("A geração de imagens está indisponível no momento.");
    }
    if (tentarProximo(res.status, detalhe)) return null;
    return null;
  }

  let json: GeminiImagemJson;
  try {
    json = JSON.parse(body) as GeminiImagemJson;
  } catch {
    console.warn(`[gemini-imagem] ${model} resposta inválida`);
    return null;
  }
  const image = imagemDaResposta(json);
  if (!image?.base64) {
    console.warn(`[gemini-imagem] ${model} sem imagem`);
    return null;
  }
  return {
    dataUrl: `data:${image.mime};base64,${image.base64}`,
    mime: image.mime,
    model,
  };
}

/** Tenta a lista oficial. Só devolve imagem quando um modelo responde com arquivo. */
export async function gerarImagemGemini(input: {
  apiKey: string;
  parts: GeminiImagemParte[];
}): Promise<{ dataUrl: string; mime: string; model: string }> {
  for (const model of GEMINI_IMAGE_MODELS) {
    const image = await chamarModelo(input.apiKey, model, input.parts);
    if (image) return image;
  }
  throw new Error("Não foi possível gerar a imagem agora. Tente de novo em instantes.");
}

/** Impede que JSON cru da API chegue na tela do afiliado. */
export function erroImagemAmigavel(err: unknown, fallback?: string): string {
  const seguro = fallback || "Não foi possível gerar a imagem agora. Tente de novo em instantes.";
  const raw = err instanceof Error ? err.message.trim() : "";
  if (!raw || raw.length > 220) return seguro;
  if (/[{}\[\]]|not found|models\/|gemini-|api_key|"error"|status.:/i.test(raw)) return seguro;
  return raw;
}
