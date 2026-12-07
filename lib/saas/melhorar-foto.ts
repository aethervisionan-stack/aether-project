import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";

const IMAGE_MODELS = [
  process.env.GEMINI_IMAGE_MODEL?.trim(),
  "gemini-2.5-flash-image",
  "gemini-2.0-flash-preview-image-generation",
].filter(Boolean) as string[];

export type MelhorarFotoInput = {
  imageBase64?: string;
  imageUrl?: string;
  dishName?: string;
  category?: string;
};

export type MelhorarFotoResult = {
  ok: true;
  antes: string;
  depois: string;
  via: "gemini" | "sharp-hd";
  mimeType: string;
  model?: string;
};

function isPlaceholderKey(key: string | undefined | null): boolean {
  const k = String(key || "").trim();
  return !k || k === PLACEHOLDER_KEY || k.toLowerCase().includes("sua_chave");
}

function stripDataUrl(input: string): { mime: string; base64: string } {
  const m = input.match(/^data:([^;]+);base64,(.+)$/i);
  if (m) return { mime: m[1], base64: m[2] };
  return { mime: "image/jpeg", base64: input.replace(/\s+/g, "") };
}

async function loadImageBuffer(opts: MelhorarFotoInput): Promise<{
  buffer: Buffer;
  mime: string;
  dataUrl: string;
}> {
  if (opts.imageBase64?.trim()) {
    const { mime, base64 } = stripDataUrl(opts.imageBase64.trim());
    const buffer = Buffer.from(base64, "base64");
    if (!buffer.length) throw new Error("Imagem base64 vazia.");
    return {
      buffer,
      mime,
      dataUrl: `data:${mime};base64,${buffer.toString("base64")}`,
    };
  }

  const url = String(opts.imageUrl || "").trim();
  if (!url) throw new Error("Informe imageBase64 ou imageUrl.");

  if (url.startsWith("data:")) {
    const { mime, base64 } = stripDataUrl(url);
    const buffer = Buffer.from(base64, "base64");
    return {
      buffer,
      mime,
      dataUrl: `data:${mime};base64,${buffer.toString("base64")}`,
    };
  }

  if (!/^https?:\/\//i.test(url)) {
    throw new Error("URL de imagem inválida.");
  }

  const res = await fetch(url, {
    signal: AbortSignal.timeout(20_000),
    headers: { Accept: "image/*,*/*" },
  });
  if (!res.ok) {
    throw new Error(`Falha ao baixar imagem (${res.status}).`);
  }
  const mime =
    res.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg";
  const ab = await res.arrayBuffer();
  const buffer = Buffer.from(ab);
  return {
    buffer,
    mime,
    dataUrl: `data:${mime};base64,${buffer.toString("base64")}`,
  };
}

function studioPrompt(dishName: string, category: string): string {
  const dish = dishName || "prato";
  const cat = category || "comida";
  return `Transform this food photo into a premium 4K studio product shot for a restaurant menu.

Dish: ${dish}
Category: ${cat}

Requirements:
- Keep the same dish identity and plating recognizable
- Soft professional studio lighting, shallow depth of field
- Clean dark charcoal or soft neutral backdrop (no clutter, no text, no logos, no watermarks)
- Appetizing color, crisp texture, high-end food photography
- Landscape 4:3 composition suitable for a digital menu card
- Photorealistic only — do not invent extra garnish that changes the dish
Return ONLY the enhanced image.`;
}

function extractInlineImage(response: unknown): {
  base64: string;
  mime: string;
} | null {
  const r = response as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
          inline_data?: { data?: string; mime_type?: string };
        }>;
      };
    }>;
    data?: string;
  };

  const parts = r.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    const data = inline?.data;
    if (data) {
      return {
        base64: data,
        mime:
          (inline as { mimeType?: string; mime_type?: string }).mimeType ||
          (inline as { mime_type?: string }).mime_type ||
          "image/png",
      };
    }
  }
  return null;
}

/** Real HD pipeline via sharp — Gemini first then Lanczos3 ≤2048, sharpen, modulate, linear, WebP/JPEG 95%. */
export async function sharpHdStudioPipeline(
  input: Buffer,
  opts?: { dishName?: string; category?: string; preferWebp?: boolean },
): Promise<{ buffer: Buffer; mimeType: string }> {
  const meta = await sharp(input).rotate().metadata().catch(() => null);
  const width = Math.max(meta?.width || 1024, 1024);
  const height = Math.max(meta?.height || 1024, 1024);
  // Cap at 2048 on the long edge; cover to landscape 4:3 menu card
  const edge = Math.min(Math.max(width, height, 1600), 2048);
  const outW = edge;
  const outH = Math.round((edge * 3) / 4);
  const preferWebp = opts?.preferWebp !== false;

  const base = sharp(input)
    .rotate()
    .resize({
      width: outW,
      height: outH,
      fit: "cover",
      position: "centre",
      withoutEnlargement: false,
      kernel: sharp.kernel.lanczos3,
    })
    .modulate({
      brightness: 1.05,
      saturation: 1.14,
    })
    .linear(1.1, -10)
    .sharpen({ sigma: 1.2, m1: 0.85, m2: 0.45 });

  try {
    if (preferWebp) {
      const buffer = await base
        .clone()
        .webp({ quality: 95, effort: 4, smartSubsample: true })
        .toBuffer();
      return { buffer, mimeType: "image/webp" };
    }
    const buffer = await base
      .clone()
      .jpeg({ quality: 95, mozjpeg: true, chromaSubsampling: "4:4:4" })
      .toBuffer();
    return { buffer, mimeType: "image/jpeg" };
  } catch {
    const buffer = await sharp(input)
      .rotate()
      .resize(2048, Math.round((2048 * 3) / 4), {
        fit: "cover",
        position: "centre",
        withoutEnlargement: false,
        kernel: sharp.kernel.lanczos3,
      })
      .jpeg({ quality: 95, mozjpeg: true })
      .toBuffer();
    void opts;
    return { buffer, mimeType: "image/jpeg" };
  }
}

async function tryGeminiStudio(
  input: Buffer,
  mime: string,
  dishName: string,
  category: string,
): Promise<{ buffer: Buffer; mimeType: string; model: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) return null;

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const prompt = studioPrompt(dishName, category);
  const b64 = input.toString("base64");

  for (const model of IMAGE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              { inlineData: { mimeType: mime, data: b64 } },
            ],
          },
        ],
        config: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      });

      const img = extractInlineImage(response);
      if (img?.base64) {
        return {
          buffer: Buffer.from(img.base64, "base64"),
          mimeType: img.mime || "image/png",
          model,
        };
      }
    } catch (err) {
      console.warn(
        `[melhorar-foto] Gemini model ${model} failed:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  // Optional Imagen path (text-only generation when edit unavailable)
  try {
    const response = await ai.models.generateImages({
      model: "imagen-4.0-generate-001",
      prompt: studioPrompt(dishName, category),
      config: { numberOfImages: 1 },
    });
    const bytes = response?.generatedImages?.[0]?.image?.imageBytes;
    if (bytes) {
      return {
        buffer: Buffer.from(bytes, "base64"),
        mimeType: "image/png",
        model: "imagen-4.0-generate-001",
      };
    }
  } catch (err) {
    console.warn(
      "[melhorar-foto] Imagen fallback failed:",
      err instanceof Error ? err.message : err,
    );
  }

  return null;
}

function isBeautyNicheHint(niche?: string, category?: string): boolean {
  const v = `${niche || ""} ${category || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /beleza|salao|unha|nail|sobrancel|brow|barbe|estetic|manicur|pedicur|henna|cabelo|gel/.test(
    v,
  );
}

function generateDishFromScratchPrompt(
  dishName: string,
  category: string,
  niche?: string,
): string {
  const dish = dishName || "prato";
  const cat = category || "comida";
  const nicheHint = niche ? `\nNiche: ${niche}` : "";
  if (isBeautyNicheHint(niche, category)) {
    return `Generate a premium photorealistic studio photograph of a beauty/salon SERVICE result (not food).

Service name: ${dish}
Category: ${cat}${nicheHint}

Requirements:
- Show ONLY this exact beauty service result (nails, brows, hair, skin, or salon detail)
- Never show food, dishes, drinks, or restaurant plates
- Soft professional studio lighting, shallow depth of field
- Clean elegant backdrop (no clutter, no text, no logos, no watermarks)
- High-end beauty editorial look
- Landscape 4:3 composition suitable for a digital service menu card
Return ONLY the image.`;
  }
  return `Generate a premium photorealistic studio food photograph for a restaurant digital menu.

Dish name: ${dish}
Category: ${cat}${nicheHint}

Requirements:
- Show ONLY this exact dish — do not substitute a different pizza flavor, burger, or plate
- Soft professional studio lighting, shallow depth of field
- Clean neutral backdrop (no clutter, no text, no logos, no watermarks)
- Appetizing color, crisp texture, high-end food photography
- Landscape 4:3 composition suitable for a digital menu card
Return ONLY the image.`;
}

/**
 * Text-to-image dish photo when the niche pack has no exact match.
 * Prefer Gemini/Imagen; caller should fall back to NICHE_PHOTO_PLACEHOLDER on failure.
 */
export async function gerarFotoPratoIa(opts: {
  dishName: string;
  category?: string;
  niche?: string;
}): Promise<
  | { ok: true; dataUrl: string; mimeType: string; model?: string }
  | { ok: false; reason: string }
> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    return { ok: false, reason: "missing_api_key" };
  }

  const dishName = String(opts.dishName || "").trim() || "Prato";
  const category = String(opts.category || "").trim() || "Cardápio";
  const niche = String(opts.niche || "").trim() || undefined;
  const prompt = generateDishFromScratchPrompt(dishName, category, niche);
  const ai = new GoogleGenAI({ apiKey: apiKey! });

  // Imagen text→image first (true generation, not edit)
  try {
    const response = await ai.models.generateImages({
      model: "imagen-4.0-generate-001",
      prompt,
      config: { numberOfImages: 1 },
    });
    const bytes = response?.generatedImages?.[0]?.image?.imageBytes;
    if (bytes) {
      const buffer = Buffer.from(bytes, "base64");
      try {
        const polished = await sharpHdStudioPipeline(buffer, {
          dishName,
          category,
          preferWebp: true,
        });
        return {
          ok: true,
          dataUrl: `data:${polished.mimeType};base64,${polished.buffer.toString("base64")}`,
          mimeType: polished.mimeType,
          model: "imagen-4.0-generate-001",
        };
      } catch {
        return {
          ok: true,
          dataUrl: `data:image/png;base64,${bytes}`,
          mimeType: "image/png",
          model: "imagen-4.0-generate-001",
        };
      }
    }
  } catch (err) {
    console.warn(
      "[gerar-foto-prato] Imagen failed:",
      err instanceof Error ? err.message : err,
    );
  }

  // Gemini image models with text-only content
  for (const model of IMAGE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      });
      const img = extractInlineImage(response);
      if (img?.base64) {
        return {
          ok: true,
          dataUrl: `data:${img.mime};base64,${img.base64}`,
          mimeType: img.mime || "image/png",
          model,
        };
      }
    } catch (err) {
      console.warn(
        `[gerar-foto-prato] Gemini model ${model} failed:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return { ok: false, reason: "generation_failed" };
}

/** Enhance a dish photo to studio 4K look. Never fails if input is readable. */
export async function melhorarFotoPrato(
  input: MelhorarFotoInput,
): Promise<MelhorarFotoResult> {
  const loaded = await loadImageBuffer(input);
  const dishName = String(input.dishName || "").trim() || "Prato";
  const category = String(input.category || "").trim() || "Cardápio";

  const gemini = await tryGeminiStudio(
    loaded.buffer,
    loaded.mime,
    dishName,
    category,
  );

  if (gemini) {
    // Gemini image first → sharp upscale Lanczos3 ≤2048 + polish
    try {
      const polished = await sharpHdStudioPipeline(gemini.buffer, {
        dishName,
        category,
        preferWebp: true,
      });
      return {
        ok: true,
        antes: loaded.dataUrl,
        depois: `data:${polished.mimeType};base64,${polished.buffer.toString("base64")}`,
        via: "gemini",
        mimeType: polished.mimeType,
        model: gemini.model,
      };
    } catch {
      return {
        ok: true,
        antes: loaded.dataUrl,
        depois: `data:${gemini.mimeType};base64,${gemini.buffer.toString("base64")}`,
        via: "gemini",
        mimeType: gemini.mimeType,
        model: gemini.model,
      };
    }
  }

  const hd = await sharpHdStudioPipeline(loaded.buffer, {
    dishName,
    category,
  });

  return {
    ok: true,
    antes: loaded.dataUrl,
    depois: `data:${hd.mimeType};base64,${hd.buffer.toString("base64")}`,
    via: "sharp-hd",
    mimeType: hd.mimeType,
  };
}
