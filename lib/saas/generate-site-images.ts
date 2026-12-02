import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import { bufferToOptimizedDataUrl } from "@/lib/saas/site-images";

function isPlaceholderKey(key: string | undefined): boolean {
  if (!key) return true;
  const t = key.trim();
  return (
    !t ||
    t.includes("your_") ||
    t.includes("REPLACE") ||
    t === "GEMINI_API_KEY"
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    } else {
      current = next;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  return lines.slice(0, maxLines);
}

/** Deterministic branded JPEG (logo / hero / product) via SVG → sharp. */
export async function renderBrandedJpeg(input: {
  title: string;
  subtitle?: string;
  primary: string;
  secondary: string;
  width?: number;
  height?: number;
  kind?: "logo" | "hero" | "product" | "gallery";
  seed?: number;
}): Promise<Buffer> {
  const width = input.width ?? 960;
  const height = input.height ?? 720;
  const kind = input.kind ?? "gallery";
  const seed = input.seed ?? 0;
  const primary = input.primary || "#0d9488";
  const secondary = input.secondary || "#f59e0b";
  const titleLines = wrapLines(input.title || "Sua marca", 22, 3);
  const subtitleLines = wrapLines(input.subtitle || "", 36, 2);

  const angle = (seed * 37) % 360;
  const cx = 20 + (seed * 17) % 60;
  const cy = 25 + (seed * 23) % 50;

  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="50%" y="${kind === "logo" ? 48 + i * 8 : 42 + i * 7}%" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${kind === "logo" ? 54 : 42}" font-weight="700" fill="#ffffff">${escapeXml(line)}</text>`,
    )
    .join("\n");
  const subSvg = subtitleLines
    .map(
      (line, i) =>
        `<text x="50%" y="${68 + i * 5}%" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="rgba(255,255,255,0.88)">${escapeXml(line)}</text>`,
    )
    .join("\n");

  const badge =
    kind === "product"
      ? `<rect x="${width - 180}" y="28" width="150" height="36" rx="18" fill="rgba(0,0,0,0.28)"/><text x="${width - 105}" y="52" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" fill="#fff">DESTAQUE</text>`
      : "";

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${escapeXml(primary)}"/>
      <stop offset="55%" stop-color="${escapeXml(secondary)}"/>
      <stop offset="100%" stop-color="${escapeXml(primary)}"/>
    </linearGradient>
    <radialGradient id="glow" cx="${cx}%" cy="${cy}%" r="65%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#glow)"/>
  <g opacity="0.18" transform="rotate(${angle} ${width / 2} ${height / 2})">
    <circle cx="${width * 0.2}" cy="${height * 0.3}" r="${Math.min(width, height) * 0.28}" fill="#fff"/>
    <circle cx="${width * 0.78}" cy="${height * 0.7}" r="${Math.min(width, height) * 0.22}" fill="#000"/>
  </g>
  ${badge}
  ${titleSvg}
  ${subSvg}
</svg>`;

  return sharp(Buffer.from(svg))
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
}

function extractInlineImage(response: {
  candidates?: Array<{
    content?: { parts?: Array<{ inlineData?: { data?: string } }> };
  }>;
}): Buffer | null {
  const parts = response.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      return Buffer.from(part.inlineData.data, "base64");
    }
  }
  return null;
}

async function tryGeminiImages(input: {
  prompts: string[];
}): Promise<Buffer[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) return [];

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const out: Buffer[] = [];
  // Consumer Gemini API image models (Imagen generateImages is Vertex-only)
  const contentModels = [
    process.env.GEMINI_IMAGE_MODEL?.trim(),
    "gemini-2.5-flash-image",
    "gemini-3.1-flash-lite-image",
    "gemini-3.1-flash-image",
  ].filter(Boolean) as string[];

  let quotaExhausted = false;

  for (const prompt of input.prompts) {
    if (quotaExhausted) break;
    let got: Buffer | null = null;

    for (const model of contentModels) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseModalities: ["TEXT", "IMAGE"],
          },
        });
        got = extractInlineImage(response);
        if (got) break;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn(`[generate-site-images] ${model} failed:`, message);
        if (
          message.includes("RESOURCE_EXHAUSTED") ||
          message.includes("quota") ||
          message.includes('"code":429')
        ) {
          quotaExhausted = true;
          break;
        }
      }
    }

    // Optional Imagen path (Enterprise / Vertex only — ignore failures)
    if (!got && !quotaExhausted) {
      try {
        const response = await ai.models.generateImages({
          model: "imagen-4.0-generate-001",
          prompt,
          config: { numberOfImages: 1, aspectRatio: "4:3" },
        });
        const bytes = response.generatedImages?.[0]?.image?.imageBytes;
        if (bytes) got = Buffer.from(bytes, "base64");
      } catch {
        // expected on standard Gemini API keys
      }
    }

    if (got) out.push(got);
  }

  return out;
}

/**
 * When the user uploads no photos, build a usable gallery from the company
 * description. Prefers Gemini/Imagen; always falls back to branded JPEGs.
 */
export async function generateSiteImagesFromDescription(input: {
  nomeEmpresa: string;
  cidade: string;
  descricao: string;
  corPrimaria: string;
  corSecundaria: string;
  count?: number;
}): Promise<{ buffers: Buffer[]; via: "gemini" | "fallback" }> {
  const count = Math.min(Math.max(input.count ?? 4, 1), 5);
  const base = `${input.nomeEmpresa} em ${input.cidade}. ${input.descricao}`.slice(
    0,
    480,
  );

  const prompts = [
    `Professional logo mark for local Brazilian business "${input.nomeEmpresa}" in ${input.cidade}. Clean, modern, no text clutter, brand colors inspired by ${input.corPrimaria}. Square-friendly composition. Photo-realistic branding still.`,
    `Atmospheric photo of the business: ${base}. Warm inviting local commerce, no watermarks, no logos overlaid.`,
    `Interior or service moment for: ${base}. Natural light, editorial photography.`,
    `Product or craftsmanship detail for: ${base}. Close-up, appetizing or premium feel.`,
    `Street / storefront vibe for: ${base}. Brazilian local business atmosphere.`,
  ].slice(0, count);

  try {
    // Prefer Gemini for the first 2 (logo + hero); pad the rest for latency
    const geminiBuffers = await tryGeminiImages({
      prompts: prompts.slice(0, Math.min(2, count)),
    });
    if (geminiBuffers.length > 0) {
      const buffers = [...geminiBuffers];
      while (buffers.length < count) {
        const i = buffers.length;
        buffers.push(
          await renderBrandedJpeg({
            title: input.nomeEmpresa,
            subtitle: i === 0 ? input.cidade : input.descricao.slice(0, 80),
            primary: input.corPrimaria,
            secondary: input.corSecundaria,
            kind: i === 0 ? "logo" : i === 1 ? "hero" : "gallery",
            seed: i + 11,
          }),
        );
      }
      return { buffers: buffers.slice(0, count), via: "gemini" };
    }
  } catch (err) {
    console.warn("[generate-site-images] gemini path failed:", err);
  }

  const kinds: Array<"logo" | "hero" | "gallery" | "product"> = [
    "logo",
    "hero",
    "gallery",
    "product",
    "gallery",
  ];
  const buffers: Buffer[] = [];
  for (let i = 0; i < count; i++) {
    buffers.push(
      await renderBrandedJpeg({
        title: input.nomeEmpresa,
        subtitle:
          i === 0
            ? input.cidade
            : wrapLines(input.descricao, 40, 1)[0] || input.cidade,
        primary: input.corPrimaria,
        secondary: input.corSecundaria,
        kind: kinds[i] || "gallery",
        seed: i + 3,
        width: i === 0 ? 800 : 960,
        height: i === 0 ? 800 : 720,
      }),
    );
  }
  return { buffers, via: "fallback" };
}

/** Product-tile JPEG for catalog items missing a photo. */
export async function renderCatalogProductImage(input: {
  nome: string;
  descricao?: string;
  primary: string;
  secondary: string;
  seed?: number;
}): Promise<Buffer> {
  return renderBrandedJpeg({
    title: input.nome,
    subtitle: input.descricao?.slice(0, 90),
    primary: input.primary,
    secondary: input.secondary,
    kind: "product",
    seed: input.seed ?? 1,
    width: 720,
    height: 540,
  });
}

export async function bufferToSiteDataUrl(buffer: Buffer): Promise<string> {
  return bufferToOptimizedDataUrl(buffer);
}
