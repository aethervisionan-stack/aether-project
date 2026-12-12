import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

export const SITE_IMAGES_BUCKET = "site-images";

const MAX_DATA_URL_EDGE = 1200;
const JPEG_QUALITY = 72;

/**
 * Preferred Storage object path under site-images:
 *   {ownerId}/sites/{siteKey}/…  — owned store assets
 *   afiliados/{ownerId}/…        — partner avatars (legacy-compatible)
 * Without ownerId falls back to anonymous/legacy folders (service role only).
 */
export function buildOwnerStoragePath(options: {
  ownerId?: string | null;
  siteId?: string | null;
  filename: string;
  kind?: "sites" | "afiliados" | "uploads";
}): string {
  const filename = String(options.filename || "file.bin")
    .replace(/\\/g, "/")
    .split("/")
    .pop()!
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "file.bin";
  const ownerId = String(options.ownerId || "").trim();
  const siteId = String(options.siteId || "draft")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .slice(0, 80) || "draft";
  const kind = options.kind || "sites";

  if (ownerId && kind === "afiliados") {
    return `afiliados/${ownerId}/${filename}`;
  }
  if (ownerId) {
    return `${ownerId}/sites/${siteId}/${filename}`;
  }
  return `uploads/${siteId}/${filename}`;
}

function isAlreadyExistsError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("already exists") ||
    lower.includes("duplicate") ||
    lower.includes("resource already exists") ||
    lower.includes("bucket already exists")
  );
}

/** Best-effort: create public site-images bucket if missing. */
export async function ensureSiteImagesBucket(
  supabase: SupabaseClient,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data: buckets, error: listError } =
      await supabase.storage.listBuckets();

    if (!listError && Array.isArray(buckets)) {
      const exists = buckets.some((b) => b.name === SITE_IMAGES_BUCKET);
      if (exists) return { ok: true };
    }

    const { error: createError } = await supabase.storage.createBucket(
      SITE_IMAGES_BUCKET,
      {
        public: true,
        fileSizeLimit: 25 * 1024 * 1024,
        allowedMimeTypes: [
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/gif",
          "image/avif",
          "video/mp4",
          "video/webm",
        ],
      },
    );

    if (!createError) return { ok: true };
    if (isAlreadyExistsError(createError.message)) return { ok: true };

    return { ok: false, error: createError.message };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (isAlreadyExistsError(message)) return { ok: true };
    return { ok: false, error: message };
  }
}

/** Compress image bytes into a reasonably sized JPEG Data URL. */
export async function bufferToOptimizedDataUrl(
  input: Buffer,
  fallbackMime = "image/jpeg",
): Promise<string> {
  try {
    const output = await sharp(input)
      .rotate()
      .resize({
        width: MAX_DATA_URL_EDGE,
        height: MAX_DATA_URL_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
      .toBuffer();

    return `data:image/jpeg;base64,${output.toString("base64")}`;
  } catch {
    return `data:${fallbackMime};base64,${input.toString("base64")}`;
  }
}

/**
 * Prefer Supabase Storage public URL; on any storage failure, return
 * an optimized Data URL so generation never dies on missing buckets.
 */
export async function resolveImageUrl(options: {
  supabase: SupabaseClient;
  buffer: Buffer;
  contentType: string;
  path: string;
  storageEnabled: boolean;
}): Promise<{ url: string; via: "storage" | "data-url" }> {
  const { supabase, buffer, contentType, path, storageEnabled } = options;

  if (storageEnabled) {
    try {
      const { error: uploadError } = await supabase.storage
        .from(SITE_IMAGES_BUCKET)
        .upload(path, buffer, {
          contentType,
          upsert: false,
        });

      if (!uploadError) {
        const { data } = supabase.storage
          .from(SITE_IMAGES_BUCKET)
          .getPublicUrl(path);
        if (data?.publicUrl) {
          return { url: data.publicUrl, via: "storage" };
        }
      } else {
        console.warn(
          "[site-images] upload failed, using data URL:",
          uploadError.message,
        );
      }
    } catch (err) {
      console.warn("[site-images] upload threw, using data URL:", err);
    }
  }

  const motionUpload =
    contentType.startsWith("video/") ||
    contentType === "image/gif" ||
    /\.(mp4|webm|mov|gif)(\?|#|$)/i.test(path);
  if (motionUpload) {
    throw new Error(
      "Não foi possível guardar o GIF/vídeo de fundo. Tente de novo.",
    );
  }

  const url = await bufferToOptimizedDataUrl(buffer, contentType);
  return { url, via: "data-url" };
}
