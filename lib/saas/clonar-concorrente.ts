/** Clone competitor cardápio URL → prévia Vitrine with extracted menu + photos. */

import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import {
  isBeautyServiceNiche,
  isFoodNiche,
  matchExactDishPhoto,
  NICHE_PHOTO_PLACEHOLDER,
  photosForPreviaNicho,
} from "@/lib/saas/niche-photos";
import { gerarFotoPratoIa } from "@/lib/saas/melhorar-foto";
import {
  formatAffiliatePricingWhatsApp,
  resolveAffiliateCustomPricing,
} from "@/lib/saas/afiliados";
import { createPreviaRapida } from "@/lib/saas/previas-server";
import { parseNichoPreviaId, type NichoPreviaId } from "@/lib/saas/previas";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  ensureSiteImagesBucket,
  resolveImageUrl,
} from "@/lib/saas/site-images";

export type MenuItemExtraido = {
  nome: string;
  preco: number;
  categoria: string;
  descricao: string;
  imagemUrl?: string;
};

export type ClonarConcorrenteResult = {
  previewUrl: string;
  whatsappLink: string;
  itensExtraidosCount: number;
  previaSlug: string;
  nomeEmpresa: string;
  bannerUrl?: string;
  /**
   * True when live fetch was blocked/empty and paste would unlock a fuller catalog.
   * UI should switch to 📋 Colar Cardápio.
   */
  needsPaste?: boolean;
  pasteHint?: string;
  /** Import summary for UI step 3 */
  importSummary?: {
    fonte:
      | "gemini_grounded"
      | "gemini"
      | "json_ld"
      | "inferido"
      | "paste"
      | "html_paste";
    comFotoReal: number;
    comFotoGerada: number;
    bannerOk: boolean;
    grounded: boolean;
  };
};

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const FETCH_TIMEOUT_MS = 12_000;
/** Soft safety ceiling — Gemini prompt asks for ALL products. */
const MAX_ITENS = 500;
const GEMINI_MODEL =
  process.env.GEMINI_SITE_MODEL?.trim() || "gemini-3.5-flash-lite";
const OFFICIAL_APP_URL = "https://saas-fawn-nine-85.vercel.app";
const PHOTO_EDGE_TARGET = 1920;
const PHOTO_EDGE_MAX = 2048;
const PHOTO_QUALITY = 96;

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

export function resolveAppOrigin(): string {
  const fromEnv = String(process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/$/, "");
  if (fromEnv.startsWith("http")) {
    try {
      const u = new URL(fromEnv);
      if (
        u.hostname === "localhost" ||
        u.hostname === "127.0.0.1" ||
        u.hostname === "0.0.0.0" ||
        u.hostname.endsWith(".local")
      ) {
        return OFFICIAL_APP_URL;
      }
    } catch {
      return OFFICIAL_APP_URL;
    }
    return fromEnv;
  }
  return OFFICIAL_APP_URL;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  let text = String(raw || "").trim();
  text = text.replace(/^\uFEFF/, "").replace(/^[\u200B-\u200D\u2060]+/, "");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) text = fenced[1].trim();

  const tryParse = (s: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(s) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      if (Array.isArray(parsed)) {
        return { itens: parsed };
      }
    } catch {
      /* continue */
    }
    return null;
  };

  const direct = tryParse(text);
  if (direct) return direct;

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const sliced = tryParse(text.slice(start, end + 1));
    if (sliced) return sliced;
  }

  const startArr = text.indexOf("[");
  const endArr = text.lastIndexOf("]");
  if (startArr >= 0 && endArr > startArr) {
    const sliced = tryParse(text.slice(startArr, endArr + 1));
    if (sliced) return sliced;
  }

  throw new Error("JSON do cardápio não encontrado.");
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function absUrl(base: string, maybe: string): string {
  const raw = String(maybe || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw.split("#")[0];
  if (raw.startsWith("//")) return `https:${raw}`.split("#")[0];
  try {
    return new URL(raw, base).toString().split("#")[0];
  } catch {
    return "";
  }
}

/**
 * Strip CDN resize/thumb transforms so we fetch the highest available source
 * before Lanczos3 restoration (iFood Cloudinary-style, query size params, etc.).
 */
export function upgradeCdnUrlToMaxRes(rawUrl: string): string {
  const raw = String(rawUrl || "").trim();
  if (!/^https?:\/\//i.test(raw)) return raw;
  try {
    const u = new URL(raw);
    let path = u.pathname
      .replace(
        /\/t_(?:low|thumbnail|thumb|medium|small|mobile|auto)[^/]*\//gi,
        "/t_high/",
      )
      .replace(/\/c_limit(?:,[wh]_\d+)+/gi, "/c_limit,w_2048")
      .replace(/\/[wh]_\d+/gi, (m) =>
        m.toLowerCase().startsWith("/w_") ? "/w_2048" : "/h_2048",
      )
      .replace(/\/rs:fill:\d+:\d+/gi, "/rs:fill:2048:2048")
      .replace(/\/s\d{2,4}x\d{2,4}\//gi, "/s2048x2048/");

    u.pathname = path;

    for (const key of [
      "w",
      "h",
      "width",
      "height",
      "maxwidth",
      "maxheight",
      "resize",
      "size",
      "sz",
      "quality",
      "q",
      "dpr",
      "fit",
      "crop",
    ]) {
      u.searchParams.delete(key);
    }

    if (/unsplash\.com$/i.test(u.hostname) || /images\.unsplash\.com$/i.test(u.hostname)) {
      u.searchParams.set("auto", "format");
      u.searchParams.set("fit", "max");
      u.searchParams.set("w", String(PHOTO_EDGE_MAX));
      u.searchParams.set("q", "95");
    }

    return u.toString();
  } catch {
    return raw;
  }
}

/** Menu card aspect — landscape 4:3 for dish-matched HD photos. */
const PHOTO_ASPECT_W = 4;
const PHOTO_ASPECT_H = 3;

/** Lanczos3 restore → cover 4:3 ~1920×1440 + sharpen/modulate → WebP/JPEG 96%. */
async function sharpPixelRestore(input: Buffer): Promise<{
  buffer: Buffer;
  mimeType: string;
  ext: string;
}> {
  const meta = await sharp(input).rotate().metadata().catch(() => null);
  const longEdge = Math.max(meta?.width || 0, meta?.height || 0, 1);
  const edge = Math.min(
    Math.max(longEdge, PHOTO_EDGE_TARGET),
    PHOTO_EDGE_MAX,
  );
  const width = edge;
  const height = Math.round((edge * PHOTO_ASPECT_H) / PHOTO_ASPECT_W);

  const base = sharp(input)
    .rotate()
    .resize({
      width,
      height,
      fit: "cover",
      position: "centre",
      withoutEnlargement: false,
      kernel: sharp.kernel.lanczos3,
    })
    .normalize()
    .modulate({
      brightness: 1.04,
      saturation: 1.12,
    })
    .sharpen({ sigma: 1.15, m1: 0.9, m2: 0.45 });

  try {
    const buffer = await base
      .clone()
      .webp({ quality: PHOTO_QUALITY, effort: 4, smartSubsample: true })
      .toBuffer();
    return { buffer, mimeType: "image/webp", ext: "webp" };
  } catch {
    const fallbackW = PHOTO_EDGE_MAX;
    const fallbackH = Math.round(
      (PHOTO_EDGE_MAX * PHOTO_ASPECT_H) / PHOTO_ASPECT_W,
    );
    const buffer = await sharp(input)
      .rotate()
      .resize({
        width: fallbackW,
        height: fallbackH,
        fit: "cover",
        position: "centre",
        withoutEnlargement: false,
        kernel: sharp.kernel.lanczos3,
      })
      .normalize()
      .modulate({ brightness: 1.04, saturation: 1.12 })
      .sharpen({ sigma: 1.15, m1: 0.9, m2: 0.45 })
      .jpeg({ quality: PHOTO_QUALITY, mozjpeg: true, chromaSubsampling: "4:4:4" })
      .toBuffer();
    return { buffer, mimeType: "image/jpeg", ext: "jpg" };
  }
}

/** Count non-whitespace useful characters in a fetch/Jina body. */
export function countUsefulChars(text: string): number {
  return String(text || "")
    .replace(/\s+/g, " ")
    .trim().length;
}

/** Soft chunk size for parallel Gemini Flash JSON extraction (~3k). */
export const MENU_TEXT_CHUNK_SIZE = 3_000;

/**
 * Strip marketplace/app UI chrome from Ctrl+A pastes so Gemini sees menu only.
 */
export function stripUiNoiseFromMenuText(raw: string): string {
  let text = String(raw || "");
  if (!text.trim()) return "";

  const lineNoise =
    /^(entrar|login|cadastre-se|criar conta|carrinho|buscar|pesquisar|filtros?|ver mais|continuar|adicionar|pedir agora|baixe o app|download|cookie|privacidade|termos de uso|ajuda|fale conosco|minha conta|notifica[cç][oõ]es|favoritos|inicio|in[ií]cio|voltar|compartilhar|avaliar|ver avalia[cç][oõ]es|frete gr[aá]tis|tempo de entrega|abrir no app|use o app|promo[cç][aã]o do dia)\b.*$/gim;
  text = text.replace(lineNoise, "");

  text = text.replace(
    /\b(cookie policy|privacy policy|terms of (?:use|service)|aceitar cookies|gerenciar cookies)\b[^\n]*/gi,
    "",
  );
  text = text.replace(
    /\b(baixe (?:o|nosso) app|dispon[ií]vel na app store|google play)\b[^\n]*/gi,
    "",
  );
  // Collapse noisy whitespace but keep newlines for categories.
  text = text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return text;
}

/** Split long pasted cardápio into ~3k chunks on newline boundaries. */
export function chunkMenuText(
  text: string,
  chunkSize = MENU_TEXT_CHUNK_SIZE,
): string[] {
  const cleaned = String(text || "").trim();
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) return [cleaned];

  const chunks: string[] = [];
  let remaining = cleaned;
  while (remaining.length > chunkSize) {
    let cut = remaining.lastIndexOf("\n", chunkSize);
    if (cut < chunkSize * 0.4) cut = chunkSize;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks.filter((c) => c.length >= 20);
}

function dedupeMenuItems(itens: MenuItemExtraido[]): MenuItemExtraido[] {
  const seen = new Set<string>();
  const out: MenuItemExtraido[] = [];
  for (const item of itens) {
    const key = `${item.nome.trim().toLowerCase()}|${item.preco}|${item.categoria.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * Discard Jina/direct-fetch bodies that are CAPTCHA/403 walls or too thin
 * to extract a real cardápio (<200 useful chars).
 */
export function isBlockedOrUselessFetchBody(text: string): boolean {
  const raw = String(text || "");
  if (countUsefulChars(raw) < 200) return true;
  if (/Target URL returned error/i.test(raw)) return true;
  if (/Access Denied/i.test(raw)) return true;
  if (/Just a moment(?:\.\.\.|…|\s|$)/i.test(raw)) return true;
  if (
    /\b403\b/.test(raw) &&
    /(?:forbidden|access|denied|error|blocked|unauthorized|cloudflare|captcha)/i.test(
      raw,
    )
  ) {
    return true;
  }
  if (/HTTP\s*403|status(?:\s*code)?\s*[:\s]*403|error\s*403/i.test(raw)) {
    return true;
  }
  if (
    /cf-browser-verification|challenge-platform|Attention Required|Enable JavaScript and cookies/i.test(
      raw,
    )
  ) {
    return true;
  }
  return false;
}

async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        "User-Agent": "VitrineCloner/1.0 (+parceiros)",
      },
    });
    if (!res.ok) return null;
    const ct = String(res.headers.get("content-type") || "");
    if (ct && !/^image\//i.test(ct) && !/octet-stream/i.test(ct)) return null;
    const ab = await res.arrayBuffer();
    if (!ab.byteLength || ab.byteLength > 12 * 1024 * 1024) return null;
    return Buffer.from(ab);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * CDN max-res → sharp Lanczos3 restore → Supabase Storage (parallel via allSettled).
 * Soft-fails to the original URL when fetch/upload is unavailable.
 */
async function restoreMenuPhotosParallel(
  itens: MenuItemExtraido[],
  userId: string,
): Promise<MenuItemExtraido[]> {
  if (itens.length === 0) return itens;

  let storageEnabled = false;
  let supabase: ReturnType<typeof getSupabaseAdmin> | null = null;
  try {
    supabase = getSupabaseAdmin();
    const bucket = await ensureSiteImagesBucket(supabase);
    storageEnabled = bucket.ok;
    if (!bucket.ok) {
      console.warn(
        "[clonar-concorrente] site-images bucket unavailable:",
        bucket.error,
      );
    }
  } catch (err) {
    console.warn(
      "[clonar-concorrente] Supabase admin unavailable for photo restore:",
      err instanceof Error ? err.message : err,
    );
  }

  const folder = `clones/${userId || "anon"}/${Date.now()}`;
  const settled = await Promise.allSettled(
    itens.map(async (item, index) => {
      const original = String(item.imagemUrl || "").trim();
      if (!/^https?:\/\//i.test(original)) return item;
      if (original === NICHE_PHOTO_PLACEHOLDER) return item;

      const maxUrl = upgradeCdnUrlToMaxRes(original);
      const buf = await fetchImageBuffer(maxUrl);
      if (!buf) return { ...item, imagemUrl: maxUrl };

      try {
        const polished = await sharpPixelRestore(buf);
        if (supabase) {
          const path = `${folder}/${index}-${Date.now()}.${polished.ext}`;
          const resolved = await resolveImageUrl({
            supabase,
            buffer: polished.buffer,
            contentType: polished.mimeType,
            path,
            storageEnabled,
          });
          return { ...item, imagemUrl: resolved.url };
        }
        return {
          ...item,
          imagemUrl: `data:${polished.mimeType};base64,${polished.buffer.toString("base64")}`,
        };
      } catch (err) {
        console.warn(
          `[clonar-concorrente] sharp restore failed for item ${index}:`,
          err instanceof Error ? err.message : err,
        );
        return { ...item, imagemUrl: maxUrl };
      }
    }),
  );

  return settled.map((result, i) =>
    result.status === "fulfilled" ? result.value : itens[i],
  );
}

function metaContent(html: string, ...keys: string[]): string {
  for (const key of keys) {
    const reProp = new RegExp(
      `<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]+content=["']([^"']+)["']`,
      "i",
    );
    const reProp2 = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name|itemprop)=["']${key}["']`,
      "i",
    );
    const m = html.match(reProp) || html.match(reProp2);
    if (m?.[1]) return m[1].trim();
  }
  return "";
}

function extractTitle(html: string): string {
  const og = metaContent(html, "og:title", "twitter:title");
  if (og) return og;
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m?.[1] ? stripHtml(m[1]).slice(0, 120) : "";
}

function extractLdJsonBlocks(html: string): unknown[] {
  const out: unknown[] = [];
  const re =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const raw = String(m[1] || "").trim();
    if (!raw) continue;
    try {
      out.push(JSON.parse(raw));
    } catch {
      /* ignore bad ld+json */
    }
  }
  return out;
}

function extractNextData(html: string): string {
  const m = html.match(
    /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i,
  );
  return m?.[1] ? m[1].trim().slice(0, 80_000) : "";
}

function walkCollectImages(node: unknown, bucket: string[], base: string) {
  if (!node || bucket.length >= 40) return;
  if (typeof node === "string") {
    if (/^https?:\/\//i.test(node) && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(node)) {
      const u = absUrl(base, node);
      if (u && !bucket.includes(u)) bucket.push(u);
    }
    return;
  }
  if (Array.isArray(node)) {
    for (const child of node) walkCollectImages(child, bucket, base);
    return;
  }
  if (typeof node === "object") {
    const row = node as Record<string, unknown>;
    for (const [k, v] of Object.entries(row)) {
      if (
        /image|photo|img|banner|thumb|picture|src/i.test(k) &&
        typeof v === "string"
      ) {
        const u = absUrl(base, v);
        if (u && !bucket.includes(u)) bucket.push(u);
      }
      walkCollectImages(v, bucket, base);
      if (bucket.length >= 40) return;
    }
  }
}

function collectLdMenuItems(blocks: unknown[]): MenuItemExtraido[] {
  const itens: MenuItemExtraido[] = [];

  const pushOffer = (obj: Record<string, unknown>) => {
    const nome = String(
      obj.name || obj.nome || obj.title || obj.headline || "",
    ).trim();
    if (!nome || itens.length >= MAX_ITENS) return;
    let preco = 0;
    const offers = obj.offers;
    if (offers && typeof offers === "object") {
      const off = (Array.isArray(offers) ? offers[0] : offers) as Record<
        string,
        unknown
      >;
      preco = Number(off?.price ?? off?.lowPrice ?? NaN);
    }
    if (!Number.isFinite(preco)) {
      preco = Number(obj.price ?? obj.preco ?? NaN);
    }
    if (!Number.isFinite(preco) || preco < 0) preco = 0;
    const imageRaw = obj.image;
    let imagemUrl = "";
    if (typeof imageRaw === "string") imagemUrl = imageRaw;
    else if (Array.isArray(imageRaw) && typeof imageRaw[0] === "string") {
      imagemUrl = imageRaw[0];
    } else if (imageRaw && typeof imageRaw === "object") {
      imagemUrl = String((imageRaw as { url?: string }).url || "");
    }
    itens.push({
      nome: nome.slice(0, 80),
      preco: Math.round(preco * 100) / 100,
      categoria: String(obj.category || obj.categoria || "Cardápio").slice(0, 40),
      descricao: String(obj.description || obj.descricao || "").slice(0, 200),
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

function extractImgUrls(html: string, base: string): string[] {
  const urls: string[] = [];
  const re =
    /<img[^>]+(?:src|data-src|data-lazy-src|data-original)=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const u = absUrl(base, m[1]);
    if (!u) continue;
    if (/sprite|icon|logo|favicon|pixel|1x1|blank|placeholder|svg/i.test(u)) {
      continue;
    }
    if (!urls.includes(u)) urls.push(u);
    if (urls.length >= 30) break;
  }
  return urls;
}

type ScrapedPage = {
  title: string;
  description: string;
  ogImage: string;
  bannerUrl: string;
  images: string[];
  ldItems: MenuItemExtraido[];
  nextDataSnippet: string;
  plain: string;
};

function scrapeCompetitorPage(html: string, pageUrl: string): ScrapedPage {
  const title = extractTitle(html);
  const description = metaContent(
    html,
    "og:description",
    "twitter:description",
    "description",
  );
  const ogImage = absUrl(
    pageUrl,
    metaContent(html, "og:image", "og:image:url", "twitter:image"),
  );
  const ldBlocks = extractLdJsonBlocks(html);
  const ldItems = collectLdMenuItems(ldBlocks);
  const nextRaw = extractNextData(html);
  const nextImages: string[] = [];
  if (nextRaw) {
    try {
      walkCollectImages(JSON.parse(nextRaw), nextImages, pageUrl);
    } catch {
      /* ignore */
    }
  }
  const imgUrls = extractImgUrls(html, pageUrl);
  const images = [
    ...new Set(
      [ogImage, ...nextImages, ...imgUrls].filter((u) => Boolean(u)),
    ),
  ].slice(0, 30);

  // Prefer wide banner-like first image / og image as banner.
  const bannerUrl = ogImage || images[0] || "";

  const nextSnippet = nextRaw
    ? stripHtml(nextRaw.replace(/[{}\[\]"]+/g, " ")).slice(0, 12_000)
    : "";
  const plain = [title, description, stripHtml(html), nextSnippet]
    .filter(Boolean)
    .join("\n")
    .slice(0, 40_000);

  return {
    title,
    description,
    ogImage,
    bannerUrl,
    images,
    ldItems,
    nextDataSnippet: nextSnippet,
    plain,
  };
}

/**
 * JS-rendered pages via Jina Reader — returns markdown/text of the live DOM.
 * `https://r.jina.ai/${encodeURIComponent(url)}` · 12s timeout.
 * Throws when the body is a 403/CAPTCHA wall or <200 useful chars.
 */
async function fetchCompetitorViaJina(url: string): Promise<string> {
  const jinaUrl = `https://r.jina.ai/${encodeURIComponent(url)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(jinaUrl, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        Accept: "text/plain,text/markdown,text/html;q=0.8,*/*;q=0.5",
        "User-Agent": "VitrineCloner/1.0 (+parceiros)",
        "X-Return-Format": "markdown",
      },
    });
    if (!res.ok) {
      throw new Error(`Jina Reader falhou (${res.status}).`);
    }
    const text = await res.text();
    if (isBlockedOrUselessFetchBody(text)) {
      throw new Error(
        "Jina body descartado (403 / Access Denied / CAPTCHA / thin).",
      );
    }
    return text.slice(0, 220_000);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Direct HTML fetch fallback — same 403/thin discard as Jina.
 */
async function fetchCompetitorDirect(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "User-Agent":
          "Mozilla/5.0 (compatible; VitrineCloner/1.0; +parceiros)",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
    });
    if (!res.ok) {
      throw new Error(`Fetch direto falhou (${res.status}).`);
    }
    const text = await res.text();
    if (isBlockedOrUselessFetchBody(text)) {
      throw new Error(
        "Fetch body descartado (403 / Access Denied / CAPTCHA / thin).",
      );
    }
    return text.slice(0, 220_000);
  } finally {
    clearTimeout(timer);
  }
}

function parseItens(raw: unknown): MenuItemExtraido[] {
  if (!Array.isArray(raw)) return [];
  const out: MenuItemExtraido[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const nome = String(row.nome || row.name || row.title || "").trim();
    if (!nome) continue;
    let preco = Number(row.preco ?? row.price ?? row.valor ?? NaN);
    if (!Number.isFinite(preco)) {
      const precoStr = String(row.preco ?? row.price ?? "")
        .replace(/[^\d,.-]/g, "")
        .replace(",", ".");
      preco = Number(precoStr);
    }
    if (!Number.isFinite(preco) || preco < 0) preco = 0;
    const imagemUrl = String(
      row.imagemUrl || row.imageUrl || row.photoUrl || row.image || "",
    ).trim();
    out.push({
      nome: nome.slice(0, 80),
      preco: Math.round(preco * 100) / 100,
      categoria: String(row.categoria || row.category || "Cardápio").slice(
        0,
        40,
      ),
      descricao: String(row.descricao || row.description || "").slice(0, 200),
      imagemUrl: imagemUrl || undefined,
    });
    if (out.length >= MAX_ITENS) break;
  }
  return out;
}

function inferMenuFromText(
  text: string,
  nomeLoja: string,
  images: string[] = [],
): {
  nomeEmpresa: string;
  telefone?: string;
  cidade?: string;
  itens: MenuItemExtraido[];
  nicho: string;
  bannerUrl?: string;
} {
  const itens: MenuItemExtraido[] = [];
  const seen = new Set<string>();

  const pushItem = (
    nomeRaw: string,
    precoRaw: number,
    categoria = "Cardápio",
  ) => {
    const nome = nomeRaw.trim().slice(0, 80);
    if (!nome || !Number.isFinite(precoRaw) || precoRaw < 3 || precoRaw > 900)
      return;
    if (
      /^(site|menu|pedido|total|carrinho|entrega|categoria|entrar|privacidade|termos)/i.test(
        nome,
      )
    ) {
      return;
    }
    const key = `${nome.toLowerCase()}|${precoRaw}`;
    if (seen.has(key)) return;
    seen.add(key);
    itens.push({
      nome,
      preco: Math.round(precoRaw * 100) / 100,
      categoria: categoria.slice(0, 40),
      descricao: "",
      imagemUrl: images[itens.length] || undefined,
    });
  };

  // Same-line: "Nome R$ 29,90"
  const priceHits =
    text.match(
      /([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9\s\-']{2,40})\s*(?:[-–—:]\s*)?(?:R\$\s*)(\d{1,3}(?:[.,]\d{2})?)/g,
    ) || [];
  for (const hit of priceHits.slice(0, MAX_ITENS)) {
    const m = hit.match(
      /([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9\s\-']{2,40})\s*(?:[-–—:]\s*)?(?:R\$\s*)(\d{1,3}(?:[.,]\d{2})?)/,
    );
    if (!m) continue;
    pushItem(m[1], Number(m[2].replace(",", ".")));
  }

  // Multiline Ctrl+A dumps: name line then "R$ xx,xx" (optionally category line).
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (let i = 0; i < lines.length - 1 && itens.length < MAX_ITENS; i++) {
    const priceLine = lines[i + 1].match(/^R\$\s*(\d{1,3}(?:[.,]\d{2})?)$/i);
    if (!priceLine) continue;
    const nome = lines[i];
    if (/^R\$/i.test(nome)) continue;
    const cat =
      i + 2 < lines.length && /^categoria\b/i.test(lines[i + 2])
        ? lines[i + 2]
        : "Cardápio";
    pushItem(nome, Number(priceLine[1].replace(",", ".")), cat);
  }

  if (itens.length === 0) {
    const defaults = [
      { nome: "Prato do dia", preco: 29.9, categoria: "Pratos" },
      { nome: "Combo casa", preco: 39.9, categoria: "Combos" },
      { nome: "Porção especial", preco: 34.9, categoria: "Porções" },
      { nome: "Refrigerante lata", preco: 6.9, categoria: "Bebidas" },
      { nome: "Sobremesa", preco: 14.9, categoria: "Sobremesas" },
      { nome: "Suco natural", preco: 12.9, categoria: "Bebidas" },
    ];
    for (const d of defaults) {
      itens.push({ ...d, descricao: `Sugestão inspirada em ${nomeLoja}` });
    }
  }

  return {
    nomeEmpresa: nomeLoja,
    itens,
    nicho: "restaurante",
    bannerUrl: images[0] || undefined,
  };
}

async function geminiExtractMenu(opts: {
  htmlOrText: string;
  url: string;
  nomeHint?: string;
  cidade?: string;
  images: string[];
  bannerUrl?: string;
  ldItems: MenuItemExtraido[];
  /** Prefer googleSearch grounding on URL/slug when HTML is thin. */
  withSearch?: boolean;
  /** Pasted Ctrl+A/Ctrl+C cardápio — full catalog, no invent. */
  pasteMode?: boolean;
  /** Pasted Ctrl+U HTML source — prefer structural parse + photo URLs. */
  htmlMode?: boolean;
  nichoHint?: string;
}): Promise<{
  nomeEmpresa: string;
  telefone?: string;
  cidade?: string;
  nicho: string;
  bannerUrl?: string;
  itens: MenuItemExtraido[];
  grounded: boolean;
} | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) return null;

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const cleanedText = opts.pasteMode
    ? stripUiNoiseFromMenuText(opts.htmlOrText)
    : opts.htmlOrText;
  const imageList = opts.images.slice(0, 40).join("\n");
  const ldHint = opts.ldItems
    .slice(0, 40)
    .map(
      (i) =>
        `- ${i.nome} | R$ ${i.preco} | ${i.imagemUrl || ""} | ${i.categoria}`,
    )
    .join("\n");

  let slugHint = "";
  try {
    const u = new URL(opts.url);
    slugHint = u.pathname.split("/").filter(Boolean).slice(-2).join(" / ");
  } catch {
    /* ignore */
  }

  const beautyHint = isBeautyServiceNiche(opts.nichoHint)
    ? "Nicho BELEZA/SERVIÇOS: itens são serviços (unhas, sobrancelha, cabelo, estética) — nunca comida.\n"
    : "";

  const buildPrompt = (snippet: string, chunkNote = "") => {
    const pasteRules = opts.pasteMode
      ? `
MODO TEXTO (Ctrl+A / Ctrl+C):
- O texto abaixo é o cardápio/serviços colado (fonte primária; UI chrome já removido).
- Extraia o catálogo COMPLETO: todas as categorias e TODOS os itens com preço.
- Não limite a 10–25 — devolva a lista inteira (máx. ${MAX_ITENS}).
- Preserve nomes e preços; não invente itens ausentes.
${chunkNote}
`
      : "";
    const htmlRules = opts.htmlMode
      ? `
MODO HTML (Ctrl+U):
- Priorize __NEXT_DATA__, ld+json e <img> para nomes, preços e imagemUrl reais.
- Mantenha URLs de foto originais (maior resolução) em imagemUrl.
`
      : "";

    return `Extraia o cardápio/catálogo/serviços deste cardápio digital concorrente.

URL: ${opts.url}
Slug/path: ${slugHint || "(n/a)"}
Nome sugerido: ${opts.nomeHint || ""}
Cidade: ${opts.cidade || ""}
Nicho sugerido: ${opts.nichoHint || ""}
Banner candidato: ${opts.bannerUrl || ""}
${beautyHint}${pasteRules}${htmlRules}
${opts.withSearch && !opts.pasteMode && !opts.htmlMode ? "Use googleSearch para enriquecer o cardápio real desta loja (URL/slug) quando o HTML estiver incompleto.\n" : ""}
Itens JSON-LD já detectados:
${ldHint || "(nenhum)"}

Imagens encontradas na página (use URLs reais quando casarem com o item):
${imageList || "(nenhuma)"}

Conteúdo (og / ld+json / __NEXT_DATA__ / texto ou HTML colado):
${snippet}

Devolva APENAS JSON:
{
  "nomeEmpresa": string,
  "telefone": string,
  "cidade": string,
  "nicho": string,
  "bannerUrl": string,
  "itens": [
    {
      "nome": string,
      "preco": number,
      "categoria": string,
      "descricao": string,
      "imagemUrl": string
    }
  ]
}

Regras:
- preco NUMBER em BRL com valor real quando aparecer (ex.: 29.9). Não invente preços se o texto/HTML tiver preço.
- Aceite menus de ifood.com.br, 99food.com, anota.ai, goomer.app, salões, nail e brow.
- Importe TODOS os produtos/serviços reais (lista completa). Máximo prático ${MAX_ITENS}.
- ${opts.pasteMode || opts.htmlMode ? "Priorize o conteúdo colado; googleSearch só para nome/cidade se faltar." : "Se o HTML estiver incompleto, use googleSearch/grounding; só invente itens plausíveis se a loja for inacessível."}
- imagemUrl: URL http(s) da foto do item quando disponível; senão "". Prefira maior resolução.
- bannerUrl: URL da faixa/capa (og:image ou hero) quando houver.
- nicho: restaurante|delivery|pizza|hamburguer|cafe|padaria|salao|unhas|sobrancelha|barbearia|loja (ou o mais próximo).
- telefone só dígitos se aparecer; senão "".
- Sem markdown.`;
  };

  const runOnce = async (
    snippet: string,
    withSearch: boolean,
    chunkNote = "",
  ) => {
    const config: Record<string, unknown> = {
      temperature: opts.pasteMode || opts.htmlMode ? 0.2 : 0.3,
      maxOutputTokens: 8192,
    };
    if (withSearch) {
      config.tools = [{ googleSearch: {} }];
    } else {
      config.responseMimeType = "application/json";
    }
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: buildPrompt(snippet, chunkNote),
      config,
    });
    const text =
      typeof response.text === "string"
        ? response.text
        : String((response as { text?: string }).text || "");
    if (!text.trim()) return null;
    const parsed = extractJsonObject(text);
    const itens = parseItens(parsed.itens || parsed.catalogo || parsed.menu);
    const nomeEmpresa =
      String(parsed.nomeEmpresa || parsed.nome || opts.nomeHint || "").trim() ||
      "Loja clonada";
    const bannerUrl =
      String(parsed.bannerUrl || opts.bannerUrl || "").trim() || undefined;
    return {
      nomeEmpresa,
      telefone: String(parsed.telefone || "").replace(/\D/g, ""),
      cidade: String(parsed.cidade || opts.cidade || "").trim(),
      nicho:
        String(parsed.nicho || opts.nichoHint || "restaurante").trim() ||
        "restaurante",
      bannerUrl,
      itens,
      grounded: withSearch,
    };
  };

  try {
    if (opts.pasteMode) {
      const chunks = chunkMenuText(cleanedText, MENU_TEXT_CHUNK_SIZE);
      if (chunks.length === 0) return null;

      // Parallel Gemini Flash JSON over ~3k chunks for full catalogs (40+ items).
      const settled = await Promise.allSettled(
        chunks.map((chunk, idx) =>
          runOnce(
            chunk.slice(0, MENU_TEXT_CHUNK_SIZE + 500),
            false,
            chunks.length > 1
              ? `- Este é o pedaço ${idx + 1}/${chunks.length} do cardápio. Extraia só os itens deste pedaço.`
              : "",
          ),
        ),
      );

      const mergedItens: MenuItemExtraido[] = [];
      let meta: {
        nomeEmpresa: string;
        telefone?: string;
        cidade?: string;
        nicho: string;
        bannerUrl?: string;
      } | null = null;

      for (const result of settled) {
        if (result.status !== "fulfilled" || !result.value) continue;
        if (!meta) {
          meta = {
            nomeEmpresa: result.value.nomeEmpresa,
            telefone: result.value.telefone,
            cidade: result.value.cidade,
            nicho: result.value.nicho,
            bannerUrl: result.value.bannerUrl,
          };
        }
        mergedItens.push(...result.value.itens);
      }

      const itens = dedupeMenuItems(mergedItens).slice(0, MAX_ITENS);
      if (itens.length > 0 && meta) {
        return {
          ...meta,
          itens,
          grounded: false,
        };
      }

      try {
        const groundedPaste = await runOnce(
          cleanedText.slice(0, 24_000),
          true,
        );
        if (groundedPaste && groundedPaste.itens.length > 0) return groundedPaste;
      } catch {
        /* fall through */
      }
      return null;
    }

    const snippet = cleanedText.slice(0, opts.htmlMode ? 80_000 : 24_000);

    if (opts.htmlMode) {
      try {
        const fromHtml = await runOnce(snippet, false);
        if (fromHtml && fromHtml.itens.length > 0) return fromHtml;
      } catch (err) {
        console.warn(
          "[clonar-concorrente] Gemini HTML JSON falhou:",
          err instanceof Error ? err.message : err,
        );
      }
      return null;
    }

    const thinHtml =
      opts.withSearch === true ||
      cleanedText.length < 2_500 ||
      opts.ldItems.length === 0;
    if (thinHtml) {
      try {
        const grounded = await runOnce(snippet, true);
        if (grounded && grounded.itens.length > 0) return grounded;
      } catch (err) {
        console.warn(
          "[clonar-concorrente] Gemini+googleSearch falhou, retry sem grounding:",
          err instanceof Error ? err.message : err,
        );
      }
    }
    return await runOnce(snippet, false);
  } catch (err) {
    console.warn(
      "[clonar-concorrente] Gemini extract falhou:",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

function guessNomeFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    const slug = parts[parts.length - 1] || parts[0] || u.hostname;
    return slug
      .replace(/[-_]+/g, " ")
      .replace(/\.(html|php)$/i, "")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim()
      .slice(0, 60);
  } catch {
    return "Loja clonada";
  }
}

function buildWhatsAppCloneMsg(opts: {
  nome: string;
  cidade?: string;
  previewUrl: string;
  template?: string;
  precoLabel?: string;
}): string {
  const custom = String(opts.template || "").trim();
  const preco = String(opts.precoLabel || "mensalidade R$ 70/mês").trim();
  if (custom) {
    return custom
      .split("{{nome}}")
      .join(opts.nome)
      .split("{{cidade}}")
      .join(opts.cidade || "sua cidade")
      .split("{{link}}")
      .join(opts.previewUrl)
      .split("[NOME]")
      .join(opts.nome)
      .split("[CIDADE]")
      .join(opts.cidade || "sua cidade")
      .split("[LINK]")
      .join(opts.previewUrl)
      .replace(/mensalidade R\$\s*70/g, preco)
      .replace(/R\$\s*70\/mês/g, preco);
  }

  return `Oi, ${opts.nome}! Tudo bem?

Montei uma prévia da ${opts.nome}${opts.cidade ? ` em ${opts.cidade}` : ""} com o cardápio no estilo da Vitrine — site próprio, pedidos e Pix, ${preco}.

👉 ${opts.previewUrl}

Quer que eu te mostre no celular agora?`;
}

function waDigits(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (!d) return "";
  return d.startsWith("55") ? d : `55${d}`;
}

/** Cap Gemini dish generations per clone so missing items stay fast. */
const GEMINI_DISH_PHOTO_LIMIT = 5;
/** Paste-mode full catalog gets a larger dish-photo budget. */
const GEMINI_DISH_PHOTO_LIMIT_PASTE = 12;

async function applyGastronomicFallbacks(
  itens: MenuItemExtraido[],
  nicho: string,
  pageImages: string[],
  manterFotosReais = true,
  dishPhotoLimit = GEMINI_DISH_PHOTO_LIMIT,
): Promise<MenuItemExtraido[]> {
  let pageIdx = 0;
  let geminiBudget = dishPhotoLimit;
  const out: MenuItemExtraido[] = [];

  for (const item of itens) {
    let imagemUrl = String(item.imagemUrl || "").trim();

    // Keep real scraped/Gemini photos — never replace a valid http(s) URL.
    if (manterFotosReais && /^https?:\/\//i.test(imagemUrl)) {
      out.push({ ...item, imagemUrl });
      continue;
    }

    if (!/^https?:\/\//i.test(imagemUrl)) {
      while (pageIdx < pageImages.length) {
        const candidate = pageImages[pageIdx++];
        if (
          candidate &&
          candidate !== item.imagemUrl &&
          !/logo|icon|sprite/i.test(candidate)
        ) {
          imagemUrl = candidate;
          break;
        }
      }
    }

    if (!/^https?:\/\//i.test(imagemUrl)) {
      // Strict pack match only — never assign a different pizza/dish photo.
      const exact = matchExactDishPhoto(item.nome, nicho);
      if (exact) {
        imagemUrl = exact.photoUrl;
      } else if (
        (isFoodNiche(nicho) || isBeautyServiceNiche(nicho)) &&
        geminiBudget > 0
      ) {
        geminiBudget -= 1;
        try {
          const gen = await gerarFotoPratoIa({
            dishName: item.nome,
            category: item.categoria,
            niche: nicho,
          });
          imagemUrl = gen.ok ? gen.dataUrl : NICHE_PHOTO_PLACEHOLDER;
        } catch {
          imagemUrl = NICHE_PHOTO_PLACEHOLDER;
        }
      } else {
        imagemUrl = NICHE_PHOTO_PLACEHOLDER;
      }
    }

    out.push({ ...item, imagemUrl: imagemUrl || NICHE_PHOTO_PLACEHOLDER });
  }

  return out;
}

/**
 * Fetch competitor URL, extract menu (Gemini + scrape fallbacks), save prévia.
 * Soft-fails to a plausible catalog — callers should never need HTTP 500.
 */
export async function clonarConcorrente(opts: {
  userId: string;
  email?: string;
  concorrenteUrl?: string;
  nome?: string;
  cidade?: string;
  telefoneWhatsapp?: string;
  nicho?: string;
  whatsappTemplate?: string;
  refCode?: string;
  /** Prefer scraped/Gemini dish photos; Unsplash only as last resort. */
  manterFotosReais?: boolean;
  domainType?: string;
  setupFee?: number | string;
  /** @deprecated ignored — monthly locked at 70 */
  customMonthlyPrice?: number | string;
  /**
   * Optional pasted cardápio text when the site blocks Jina/fetch
   * (iFood SPA walls, CAPTCHA, geo-blocks, etc.).
   * Aliases: rawMenuText / menuPaste (API).
   */
  cardapioTexto?: string;
  rawMenuText?: string;
  /** Ctrl+U View Source HTML paste — original photos via parse+rehost. */
  rawHtml?: string;
  htmlPaste?: string;
  htmlSource?: string;
}): Promise<ClonarConcorrenteResult> {
  const pastedHtml = String(
    opts.rawHtml || opts.htmlPaste || opts.htmlSource || "",
  ).trim();
  const htmlMode = pastedHtml.length >= 80;

  const pastedMenuRaw = String(
    opts.rawMenuText || opts.cardapioTexto || "",
  ).trim();
  const pastedMenu = stripUiNoiseFromMenuText(pastedMenuRaw);
  const pasteMode = !htmlMode && pastedMenu.length >= 40;

  let url = String(opts.concorrenteUrl || "").trim();
  if (!url && (pasteMode || htmlMode)) {
    url = htmlMode
      ? "https://cardapio.local/html"
      : "https://cardapio.local/colar";
  }
  if (!url) throw new Error("Informe a URL do concorrente ou cole o cardápio/HTML.");
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

  try {
    // eslint-disable-next-line no-new
    new URL(url);
  } catch {
    throw new Error("URL inválida.");
  }

  const nomeHint =
    String(opts.nome || "").trim() ||
    (url.includes("cardapio.local")
      ? "Loja clonada"
      : guessNomeFromUrl(url)) ||
    "Loja clonada";

  let scraped: ScrapedPage = {
    title: "",
    description: "",
    ogImage: "",
    bannerUrl: "",
    images: [],
    ldItems: [],
    nextDataSnippet: "",
    plain: "",
  };
  let fetchBlocked = false;
  const skipLiveFetch =
    (pasteMode || htmlMode) && url.includes("cardapio.local");

  const applyRawBody = (raw: string) => {
    if (isBlockedOrUselessFetchBody(raw)) {
      fetchBlocked = true;
      return false;
    }
    if (/<\/?[a-z][\s\S]*>/i.test(raw.slice(0, 4_000))) {
      scraped = scrapeCompetitorPage(raw, url);
    } else {
      scraped = {
        title: nomeHint,
        description: "",
        ogImage: "",
        bannerUrl: "",
        images: [],
        ldItems: [],
        nextDataSnippet: "",
        plain: raw.slice(0, 40_000),
      };
    }
    return countUsefulChars(scraped.plain) >= 200 || scraped.ldItems.length > 0;
  };

  if (htmlMode) {
    // Ctrl+U: parse __NEXT_DATA__ / ld+json / img directly from pasted source.
    scraped = scrapeCompetitorPage(pastedHtml.slice(0, 2_000_000), url);
    if (!scraped.title) scraped = { ...scraped, title: nomeHint };
  } else if (!skipLiveFetch) {
    try {
      const raw = await fetchCompetitorViaJina(url);
      applyRawBody(raw);
    } catch (err) {
      fetchBlocked = true;
      console.warn(
        "[clonar-concorrente] Jina fetch descartado/falhou:",
        err instanceof Error ? err.message : err,
      );
    }

    if (isBlockedOrUselessFetchBody(scraped.plain) && scraped.ldItems.length === 0) {
      scraped = {
        title: "",
        description: "",
        ogImage: "",
        bannerUrl: "",
        images: [],
        ldItems: [],
        nextDataSnippet: "",
        plain: "",
      };
      fetchBlocked = true;
      try {
        const rawDirect = await fetchCompetitorDirect(url);
        applyRawBody(rawDirect);
      } catch (err) {
        fetchBlocked = true;
        console.warn(
          "[clonar-concorrente] Fetch direto descartado/falhou:",
          err instanceof Error ? err.message : err,
        );
      }
    }
  }

  if (pasteMode && pastedMenu) {
    scraped = {
      ...scraped,
      plain: [pastedMenu, scraped.plain]
        .filter(Boolean)
        .join("\n\n")
        .slice(0, 120_000),
    };
  }

  const liveThin =
    !htmlMode &&
    (fetchBlocked ||
      (countUsefulChars(scraped.plain) < 200 && scraped.ldItems.length === 0));

  const geminiInput = htmlMode
    ? [
        scraped.nextDataSnippet,
        scraped.plain,
        pastedHtml.slice(0, 60_000),
      ]
        .filter(Boolean)
        .join("\n\n")
    : scraped.plain ||
      pastedMenu ||
      `URL: ${url} · loja ${nomeHint} · título ${scraped.title}`;

  const gemini =
    (await geminiExtractMenu({
      htmlOrText: geminiInput,
      url,
      nomeHint: scraped.title || nomeHint,
      cidade: opts.cidade,
      images: scraped.images,
      bannerUrl: scraped.bannerUrl,
      ldItems: scraped.ldItems,
      withSearch: !pasteMode && !htmlMode && liveThin,
      pasteMode,
      htmlMode,
      nichoHint: opts.nicho,
    })) || null;

  const inferred = inferMenuFromText(
    scraped.plain || pastedMenu || nomeHint,
    scraped.title || nomeHint,
    scraped.images,
  );

  let itens: MenuItemExtraido[] = [];
  let fonte: NonNullable<ClonarConcorrenteResult["importSummary"]>["fonte"] =
    "inferido";
  if (htmlMode && scraped.ldItems.length > 0 && (!gemini || gemini.itens.length < scraped.ldItems.length)) {
    // Prefer structural HTML parse when richer than Gemini.
    const byName = new Map(
      (gemini?.itens || []).map((i) => [i.nome.toLowerCase(), i]),
    );
    itens = scraped.ldItems.map((ld) => {
      const hit = byName.get(ld.nome.toLowerCase());
      return {
        ...ld,
        descricao: hit?.descricao || ld.descricao,
        imagemUrl: ld.imagemUrl || hit?.imagemUrl,
      };
    });
    // Append Gemini-only extras
    for (const g of gemini?.itens || []) {
      if (!itens.some((i) => i.nome.toLowerCase() === g.nome.toLowerCase())) {
        itens.push(g);
      }
    }
    fonte = "html_paste";
  } else if (gemini && gemini.itens.length > 0) {
    itens = gemini.itens;
    fonte = htmlMode
      ? "html_paste"
      : pasteMode
        ? "paste"
        : gemini.grounded
          ? "gemini_grounded"
          : "gemini";
    // Text paste: if Gemini under-extracted, keep the richer inferred catalog.
    if (pasteMode && inferred.itens.length > itens.length + 5) {
      itens = inferred.itens;
      fonte = "paste";
    }
  } else if (scraped.ldItems.length > 0) {
    itens = scraped.ldItems;
    fonte = htmlMode ? "html_paste" : "json_ld";
  } else {
    itens = inferred.itens;
    fonte = pasteMode ? "paste" : "inferido";
  }

  const needsPaste =
    !pasteMode &&
    !htmlMode &&
    liveThin &&
    (fonte === "inferido" || itens.length < 4);
  const pasteHint = needsPaste
    ? "Site bloqueou o clone (403/CAPTCHA). Use Seção A (Ctrl+A texto) ou Seção B (Ctrl+U HTML)."
    : undefined;

  // Merge LD imagemUrl when Gemini left empty.
  if (scraped.ldItems.length > 0) {
    const byName = new Map(
      scraped.ldItems.map((i) => [i.nome.toLowerCase(), i]),
    );
    itens = itens.map((item) => {
      if (item.imagemUrl) return item;
      const hit = byName.get(item.nome.toLowerCase());
      return hit?.imagemUrl ? { ...item, imagemUrl: hit.imagemUrl } : item;
    });
  }

  // Keep full menu — soft ceiling only.
  itens = itens.slice(0, MAX_ITENS);

  // Prefer max-res CDN sources before fallback / restore.
  itens = itens.map((item) =>
    item.imagemUrl
      ? { ...item, imagemUrl: upgradeCdnUrlToMaxRes(item.imagemUrl) }
      : item,
  );

  const nichoId: NichoPreviaId = parseNichoPreviaId(
    opts.nicho || gemini?.nicho || inferred.nicho || "restaurante",
  );
  const beforeFallback = itens.map((i) =>
    String(i.imagemUrl || "").trim(),
  );
  itens = await applyGastronomicFallbacks(
    itens,
    nichoId,
    scraped.images.map(upgradeCdnUrlToMaxRes),
    opts.manterFotosReais !== false,
    pasteMode ? GEMINI_DISH_PHOTO_LIMIT_PASTE : GEMINI_DISH_PHOTO_LIMIT,
  );

  // Parallel Lanczos3 restore → Supabase Storage (Promise.allSettled).
  itens = await restoreMenuPhotosParallel(itens, opts.userId);

  let comFotoReal = 0;
  let comFotoGerada = 0;
  for (let i = 0; i < itens.length; i++) {
    const urlNow = String(itens[i].imagemUrl || "").trim();
    const before = beforeFallback[i] || "";
    if (/^https?:\/\//i.test(before) || /^https?:\/\//i.test(urlNow)) {
      if (
        /^https?:\/\//i.test(before) ||
        (urlNow && urlNow !== NICHE_PHOTO_PLACEHOLDER && !urlNow.startsWith("data:"))
      ) {
        comFotoReal += 1;
      } else if (urlNow.startsWith("data:")) {
        comFotoGerada += 1;
      } else if (urlNow && urlNow !== NICHE_PHOTO_PLACEHOLDER) {
        comFotoReal += 1;
      } else {
        comFotoGerada += 1;
      }
    } else if (urlNow.startsWith("data:")) {
      comFotoGerada += 1;
    } else if (urlNow && urlNow !== NICHE_PHOTO_PLACEHOLDER) {
      comFotoReal += 1;
    } else {
      comFotoGerada += 1;
    }
  }

  // Rescue hook: cardápio próprio 10% below marketplace price (~27% fee escape).
  itens = itens.map((item) => ({
    ...item,
    preco:
      item.preco > 0
        ? Math.round(item.preco * 0.9 * 100) / 100
        : item.preco,
  }));

  const telefone =
    String(opts.telefoneWhatsapp || gemini?.telefone || "").replace(
      /\D/g,
      "",
    ) || undefined;
  const cidade =
    String(opts.cidade || gemini?.cidade || "").trim() || undefined;
  const bannerUrl =
    String(
      gemini?.bannerUrl || scraped.bannerUrl || scraped.ogImage || "",
    ).trim() || photosForPreviaNicho(nichoId).heroUrl;
  const bannerOk = Boolean(
    gemini?.bannerUrl || scraped.bannerUrl || scraped.ogImage,
  );

  const pricing = resolveAffiliateCustomPricing({
    domainType: opts.domainType || "free",
    setupFee: opts.setupFee,
  });

  const { previa } = await createPreviaRapida({
    userId: opts.userId,
    email: opts.email,
    nomeEmpresa: gemini?.nomeEmpresa || scraped.title || nomeHint,
    nichoId,
    whatsapp: telefone,
    cidade,
    heroPhotoUrl: bannerUrl,
    domainType: pricing.domainType,
    setupFee: pricing.setupFee,
    catalogoOverride: itens.map((item) => ({
      nome: item.nome,
      preco: item.preco,
      categoria: item.categoria,
      descricao: item.descricao,
      photoUrl: item.imagemUrl,
      imagemUrl: item.imagemUrl,
    })),
  });

  const origin = resolveAppOrigin();
  const previewPath = previa.link_previa.startsWith("/")
    ? previa.link_previa
    : `/${previa.link_previa}`;
  const previewUrl = `${origin}${previewPath}`;

  const msg = buildWhatsAppCloneMsg({
    nome: previa.nome_empresa,
    cidade: previa.cidade || cidade,
    previewUrl,
    template: opts.whatsappTemplate,
    precoLabel: formatAffiliatePricingWhatsApp(pricing),
  });
  const phone = waDigits(telefone || previa.whatsapp || "");
  const whatsappLink = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;

  return {
    previewUrl,
    whatsappLink,
    itensExtraidosCount: itens.length,
    previaSlug: previa.slug,
    nomeEmpresa: previa.nome_empresa,
    bannerUrl,
    needsPaste: needsPaste || undefined,
    pasteHint,
    importSummary: {
      fonte,
      comFotoReal,
      comFotoGerada,
      bannerOk,
      grounded: Boolean(gemini?.grounded),
    },
  };
}
