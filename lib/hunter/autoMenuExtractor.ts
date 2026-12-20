/**
 * Lightweight competitor menu extractor for Vercel serverless.
 * Stage A: mobile fetch + JSON-LD / HTML prices.
 * Stage B: full-page screenshot (Microlink or SCREENSHOT_API_URL) + Gemini Vision.
 * Safe fallback: niche champion items, extraidoAutomaticamente: false.
 */

import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import { HUNTER_GEMINI_MODELS } from "@/lib/saas/hunter-gemini-models";
import { getNichoPrevia, parseNichoPreviaId } from "@/lib/saas/previas";

export type AutoMenuItem = {
  nome: string;
  preco: number;
  categoria: string;
  descricao: string;
  imagemUrl?: string;
};

export type AutoMenuExtractResult = {
  extraidoAutomaticamente: boolean;
  fonte: "json_ld" | "html" | "vision" | "nicho";
  itens: AutoMenuItem[];
  totalItens: number;
  aviso?: string;
};

const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const FETCH_TIMEOUT_MS = 10_000;
const SCREENSHOT_TIMEOUT_MS = 22_000;
const MIN_ITENS_REAIS = 4;
const MAX_ITENS = 80;
const MAX_HTML_CHARS = 1_800_000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";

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

function clip(value: unknown, max: number): string {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function parsePreco(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw * 100) / 100;
  }
  const text = String(raw || "")
    .replace(/[^\d,.-]/g, "")
    .trim();
  if (!text) return 0;
  const normalized = text.includes(",")
    ? text.replace(/\./g, "").replace(",", ".")
    : text;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0 || n > 9999) return 0;
  return Math.round(n * 100) / 100;
}

function decodeHtml(text: string): string {
  return String(text || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

function stripTags(html: string): string {
  return decodeHtml(
    String(html || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  if (/^10\.\d+\.\d+\.\d+$/.test(host)) return true;
  if (/^192\.168\.\d+\.\d+$/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host)) return true;
  if (/^169\.254\.\d+\.\d+$/.test(host)) return true;
  if (/^127\.\d+\.\d+\.\d+$/.test(host)) return true;
  return false;
}

export function normalizeMenuUrl(raw: string): string | null {
  const value = String(raw || "").trim();
  if (!value) return null;
  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (isPrivateHost(url.hostname)) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function looksBlocked(status: number, body: string): boolean {
  if (status === 401 || status === 403 || status === 429 || status === 503) {
    return true;
  }
  const raw = String(body || "");
  if (raw.length < 80) return true;
  if (
    /access denied|just a moment|cf-browser-verification|challenge-platform|attention required|captcha|enable javascript and cookies/i.test(
      raw,
    )
  ) {
    return true;
  }
  return false;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, redirect: "follow" });
  } finally {
    clearTimeout(timer);
  }
}

function dedupeItens(itens: AutoMenuItem[]): AutoMenuItem[] {
  const seen = new Set<string>();
  const out: AutoMenuItem[] = [];
  for (const item of itens) {
    const nome = clip(item.nome, 80);
    if (!nome || nome.length < 2) continue;
    const key = nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      nome,
      preco: parsePreco(item.preco),
      categoria: clip(item.categoria, 40) || "Cardápio",
      descricao: clip(item.descricao, 200),
      imagemUrl: item.imagemUrl ? clip(item.imagemUrl, 500) : undefined,
    });
    if (out.length >= MAX_ITENS) break;
  }
  return out;
}

function extractJsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = [];
  const re =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const raw = decodeHtml(match[1] || "").trim();
    if (!raw) continue;
    try {
      blocks.push(JSON.parse(raw) as unknown);
    } catch {
      /* ignore broken JSON-LD */
    }
  }
  return blocks;
}

function collectLdMenuItems(blocks: unknown[]): AutoMenuItem[] {
  const itens: AutoMenuItem[] = [];

  const pushOffer = (obj: Record<string, unknown>) => {
    const nome = clip(obj.name || obj.nome || obj.title || obj.headline, 80);
    if (!nome || itens.length >= MAX_ITENS) return;
    let preco = 0;
    const offers = obj.offers;
    if (offers && typeof offers === "object") {
      const off = (Array.isArray(offers) ? offers[0] : offers) as Record<
        string,
        unknown
      >;
      preco = parsePreco(off?.price ?? off?.lowPrice);
    }
    if (!preco) preco = parsePreco(obj.price ?? obj.preco);
    const imageRaw = obj.image;
    let imagemUrl = "";
    if (typeof imageRaw === "string") imagemUrl = imageRaw;
    else if (Array.isArray(imageRaw) && typeof imageRaw[0] === "string") {
      imagemUrl = imageRaw[0];
    } else if (imageRaw && typeof imageRaw === "object") {
      imagemUrl = String((imageRaw as { url?: string }).url || "");
    }
    itens.push({
      nome,
      preco,
      categoria: clip(obj.category || obj.categoria || "Cardápio", 40),
      descricao: clip(obj.description || obj.descricao, 200),
      imagemUrl: imagemUrl || undefined,
    });
  };

  const visit = (node: unknown) => {
    if (!node || itens.length >= MAX_ITENS) return;
    if (Array.isArray(node)) {
      for (const child of node) visit(child);
      return;
    }
    if (typeof node !== "object") return;
    const row = node as Record<string, unknown>;
    const type = String(row["@type"] || "").toLowerCase();
    if (
      type.includes("product") ||
      type.includes("menuitem") ||
      type.includes("dish") ||
      type.includes("offer")
    ) {
      pushOffer(row);
    }
    if (row.hasMenuItem) visit(row.hasMenuItem);
    if (row.hasMenuSection) visit(row.hasMenuSection);
    if (row.itemListElement) visit(row.itemListElement);
    if (row.menuAddOn) visit(row.menuAddOn);
    for (const v of Object.values(row)) {
      if (v && typeof v === "object") visit(v);
    }
  };

  for (const block of blocks) visit(block);
  return itens;
}

function collectEmbeddedJsonItems(html: string): AutoMenuItem[] {
  const itens: AutoMenuItem[] = [];
  const scriptRe = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRe.exec(html)) && itens.length < MAX_ITENS) {
    const raw = String(match[1] || "").trim();
    if (raw.length < 40 || raw.length > 400_000) continue;
    if (!/"?(name|nome|title|productName)"?\s*:/.test(raw)) continue;
    if (!/"?(price|preco|valor|amount)"?\s*:/.test(raw)) continue;
    const jsonMatch = raw.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (!jsonMatch) continue;
    try {
      const parsed = JSON.parse(jsonMatch[1]) as unknown;
      collectLdMenuItems([parsed]).forEach((item) => itens.push(item));
    } catch {
      /* not JSON */
    }
  }
  return itens;
}

function extractHtmlPriceItems(html: string): AutoMenuItem[] {
  const text = stripTags(html);
  const itens: AutoMenuItem[] = [];
  const re =
    /([A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÁÉÍÓÚÂÊÔÃÕÇáéíóúâêôãõç'’.\- ]{2,70}?)\s+(?:[-–|:]\s*)?R\$\s*(\d{1,4}(?:[.,]\d{2})?)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) && itens.length < MAX_ITENS) {
    const nome = clip(match[1], 80)
      .replace(/^(card[aá]pio|menu|pedir|adicionar)\s+/i, "")
      .trim();
    if (!nome || nome.length < 3) continue;
    if (/^(total|taxa|entrega|desconto|subtotal|frete)$/i.test(nome)) continue;
    itens.push({
      nome,
      preco: parsePreco(match[2]),
      categoria: "Cardápio",
      descricao: "",
    });
  }
  return itens;
}

function nicheFallbackItens(nicho: string): AutoMenuItem[] {
  const meta = getNichoPrevia(parseNichoPreviaId(nicho));
  const catalogo = meta.catalogo || [];
  if (catalogo.length > 0) {
    return catalogo.slice(0, 12).map((item) => ({
      nome: item.nome,
      preco: item.preco,
      categoria: item.categoria,
      descricao: item.descricao || "",
    }));
  }
  return [
    {
      nome: "Item campeão 1",
      preco: 29.9,
      categoria: "Destaques",
      descricao: "Sugestão do nicho para a prévia.",
    },
    {
      nome: "Item campeão 2",
      preco: 34.9,
      categoria: "Destaques",
      descricao: "Sugestão do nicho para a prévia.",
    },
    {
      nome: "Item campeão 3",
      preco: 24.9,
      categoria: "Destaques",
      descricao: "Sugestão do nicho para a prévia.",
    },
    {
      nome: "Item campeão 4",
      preco: 19.9,
      categoria: "Destaques",
      descricao: "Sugestão do nicho para a prévia.",
    },
  ];
}

function fallbackResult(nicho: string, aviso: string): AutoMenuExtractResult {
  const itens = nicheFallbackItens(nicho);
  return {
    extraidoAutomaticamente: false,
    fonte: "nicho",
    itens,
    totalItens: itens.length,
    aviso,
  };
}

async function fetchMenuHtml(url: string): Promise<{
  html: string;
  blocked: boolean;
}> {
  try {
    const res = await fetchWithTimeout(
      url,
      {
        headers: {
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
          "User-Agent": MOBILE_UA,
        },
      },
      FETCH_TIMEOUT_MS,
    );
    const html = (await res.text()).slice(0, MAX_HTML_CHARS);
    return { html, blocked: looksBlocked(res.status, html) };
  } catch {
    return { html: "", blocked: true };
  }
}

function extractFromHtml(html: string): {
  itens: AutoMenuItem[];
  fonte: "json_ld" | "html";
} {
  const ld = dedupeItens(collectLdMenuItems(extractJsonLdBlocks(html)));
  if (ld.length >= MIN_ITENS_REAIS) return { itens: ld, fonte: "json_ld" };
  const embedded = dedupeItens([...ld, ...collectEmbeddedJsonItems(html)]);
  if (embedded.length >= MIN_ITENS_REAIS) {
    return { itens: embedded, fonte: ld.length ? "json_ld" : "html" };
  }
  const htmlItems = dedupeItens([...embedded, ...extractHtmlPriceItems(html)]);
  return { itens: htmlItems, fonte: htmlItems.length && !ld.length ? "html" : "json_ld" };
}

function screenshotRequestUrl(pageUrl: string): string {
  const custom = String(process.env.SCREENSHOT_API_URL || "").trim();
  const encoded = encodeURIComponent(pageUrl);
  if (custom) {
    if (custom.includes("{url}")) return custom.split("{url}").join(encoded);
    if (custom.includes("?")) {
      return `${custom}${custom.endsWith("?") || custom.endsWith("&") ? "" : "&"}url=${encoded}&screenshot=true&fullPage=true&waitForTimeout=2500`;
    }
    return `${custom.replace(/\/$/, "")}/?url=${encoded}&screenshot=true&fullPage=true&waitForTimeout=2500`;
  }
  return `https://api.microlink.io/?url=${encoded}&screenshot=true&fullPage=true&waitForTimeout=2500&meta=false`;
}

async function downloadScreenshot(pageUrl: string): Promise<{
  buffer: Buffer;
  mimeType: string;
} | null> {
  try {
    const shotUrl = screenshotRequestUrl(pageUrl);
    const res = await fetchWithTimeout(
      shotUrl,
      {
        headers: {
          Accept: "application/json,image/*,*/*;q=0.8",
          "User-Agent": MOBILE_UA,
        },
      },
      SCREENSHOT_TIMEOUT_MS,
    );
    if (!res.ok) return null;
    const contentType = String(res.headers.get("content-type") || "");
    if (/^image\//i.test(contentType)) {
      const ab = await res.arrayBuffer();
      if (!ab.byteLength || ab.byteLength > MAX_IMAGE_BYTES) return null;
      return { buffer: Buffer.from(ab), mimeType: contentType.split(";")[0] };
    }
    const payload = (await res.json().catch(() => null)) as
      | {
          data?: {
            screenshot?: { url?: string };
          };
          screenshot?: { url?: string } | string;
          url?: string;
        }
      | null;
    const imageUrl =
      payload?.data?.screenshot?.url ||
      (typeof payload?.screenshot === "string"
        ? payload.screenshot
        : payload?.screenshot?.url) ||
      payload?.url ||
      "";
    if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) return null;
    const imgRes = await fetchWithTimeout(
      imageUrl,
      {
        headers: {
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          "User-Agent": MOBILE_UA,
        },
      },
      FETCH_TIMEOUT_MS,
    );
    if (!imgRes.ok) return null;
    const ab = await imgRes.arrayBuffer();
    if (!ab.byteLength || ab.byteLength > MAX_IMAGE_BYTES) return null;
    const mime =
      String(imgRes.headers.get("content-type") || "image/png").split(";")[0] ||
      "image/png";
    return { buffer: Buffer.from(ab), mimeType: mime };
  } catch {
    return null;
  }
}

async function compressForVision(input: {
  buffer: Buffer;
  mimeType: string;
}): Promise<{ base64: string; mimeType: string }> {
  try {
    const jpeg = await sharp(input.buffer)
      .rotate()
      .resize({ width: 1200, withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toBuffer();
    return { base64: jpeg.toString("base64"), mimeType: "image/jpeg" };
  } catch {
    return {
      base64: input.buffer.toString("base64"),
      mimeType: input.mimeType || "image/png",
    };
  }
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  let text = String(raw || "").trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) text = fenced[1].trim();
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    if (Array.isArray(parsed)) return { itens: parsed };
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function itensFromVisionJson(payload: Record<string, unknown> | null): AutoMenuItem[] {
  if (!payload) return [];
  const buckets: unknown[] = [];
  if (Array.isArray(payload.itens)) buckets.push(...payload.itens);
  if (Array.isArray(payload.items)) buckets.push(...payload.items);
  if (Array.isArray(payload.produtos)) buckets.push(...payload.produtos);
  if (Array.isArray(payload.categorias)) {
    for (const cat of payload.categorias) {
      if (!cat || typeof cat !== "object") continue;
      const row = cat as { nome?: string; categoria?: string; itens?: unknown[] };
      const categoria = clip(row.nome || row.categoria || "Cardápio", 40);
      if (!Array.isArray(row.itens)) continue;
      for (const item of row.itens) {
        if (!item || typeof item !== "object") continue;
        buckets.push({ ...(item as object), categoria });
      }
    }
  }
  const itens: AutoMenuItem[] = [];
  for (const raw of buckets) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const nome = clip(row.nome || row.name || row.titulo || row.title, 80);
    if (!nome) continue;
    itens.push({
      nome,
      preco: parsePreco(row.preco ?? row.price ?? row.valor),
      categoria: clip(row.categoria || row.category || "Cardápio", 40),
      descricao: clip(row.descricao || row.description, 200),
    });
  }
  return dedupeItens(itens);
}

async function extractWithGeminiVision(input: {
  imageBase64: string;
  mimeType: string;
  nicho: string;
  apiKey: string;
}): Promise<AutoMenuItem[]> {
  const ai = new GoogleGenAI({ apiKey: input.apiKey });
  const prompt = `Você lê um print full-page de cardápio digital brasileiro (nicho: ${input.nicho || "delivery"}).
Extraia TODAS as categorias, nomes de itens, descrições curtas e preços reais visíveis.
Responda só JSON neste formato:
{"categorias":[{"nome":"Categoria","itens":[{"nome":"Item","descricao":"...","preco":29.9}]}]}
Regras: preços em número (use ponto decimal), não invente itens, ignore banners genéricos e botões.`;

  let lastError: unknown = null;
  for (const model of HUNTER_GEMINI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: input.mimeType,
                  data: input.imageBase64,
                },
              },
            ],
          },
        ],
        config: {
          temperature: 0.1,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
        },
      });
      const rawText =
        typeof response.text === "string" ? response.text.trim() : "";
      const itens = itensFromVisionJson(extractJsonObject(rawText));
      if (itens.length > 0) return itens;
    } catch (err) {
      lastError = err;
    }
  }
  if (lastError) {
    console.error("[hunter-auto-menu] gemini vision", lastError);
  }
  return [];
}

export async function extractMenuFromUrl(input: {
  url: string;
  nicho?: string;
  geminiApiKey?: string;
}): Promise<AutoMenuExtractResult> {
  const nicho = String(input.nicho || "").trim() || "delivery";
  const url = normalizeMenuUrl(input.url);
  if (!url) {
    return fallbackResult(
      nicho,
      "URL do cardápio inválida. A prévia usa os itens campeões do nicho; você pode subir um print manual.",
    );
  }

  try {
    const page = await fetchMenuHtml(url);
    if (page.html && !page.blocked) {
      const stageA = extractFromHtml(page.html);
      if (stageA.itens.length >= MIN_ITENS_REAIS) {
        return {
          extraidoAutomaticamente: true,
          fonte: stageA.fonte,
          itens: stageA.itens,
          totalItens: stageA.itens.length,
        };
      }
    }

    const apiKey =
      String(input.geminiApiKey || "").trim() ||
      String(process.env.GEMINI_API_KEY || "").trim();
    const shot = await downloadScreenshot(url);
    if (shot && !isPlaceholderKey(apiKey)) {
      const compressed = await compressForVision(shot);
      const visionItens = await extractWithGeminiVision({
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
        nicho,
        apiKey,
      });
      if (visionItens.length >= 1) {
        return {
          extraidoAutomaticamente: true,
          fonte: "vision",
          itens: visionItens,
          totalItens: visionItens.length,
        };
      }
    }

    return fallbackResult(
      nicho,
      "A loja bloqueou a leitura automática. A prévia usa os itens campeões do nicho; suba um print do cardápio para importar o menu real.",
    );
  } catch (err) {
    console.error("[hunter-auto-menu]", err);
    return fallbackResult(
      nicho,
      "Não foi possível capturar o cardápio agora. A prévia segue com os itens do nicho.",
    );
  }
}
