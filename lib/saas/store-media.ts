import { resolvePreviaDemoMedia } from "@/lib/saas/previa-demo-media";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";

export type StoreMediaConfig = {
  banner_url: string;
  cover_url: string;
  background_video_url: string;
  background_poster_url: string;
  background_type: "" | "video" | "photo" | "animated";
};

export type StampedStoreMedia = Pick<
  ConteudoSite,
  | "hero_photo_url"
  | "banner_url"
  | "cover_url"
  | "hero_video_url"
  | "background_theme"
  | "background_url"
  | "background_video_url"
  | "background_type"
  | "poster_url"
  | "background_poster_url"
  | "config"
>;

function cleanUrl(raw: unknown): string {
  const url = String(raw || "").trim();
  if (!url || url.startsWith("blob:") || url.startsWith("data:")) return "";
  return url;
}

export function looksLikeVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
}

export function looksLikeGifUrl(url: string): boolean {
  return /\.gif(\?|#|$)/i.test(url);
}

function firstUrl(...values: unknown[]): string {
  for (const value of values) {
    const url = cleanUrl(value);
    if (url) return url;
  }
  return "";
}

/**
 * Mirror the chosen 4K banner and live background into every field the
 * storefront reads. Niche defaults fill only empty slots, never a saved URL.
 */
export function stampStoreMedia(
  raw: Partial<ConteudoSite> | null | undefined,
  opts?: { nicho?: string | null; fillDefaults?: boolean },
): StampedStoreMedia {
  const fill = Boolean(opts?.fillDefaults);
  const media = fill ? resolvePreviaDemoMedia(opts?.nicho) : null;
  const banner = firstUrl(
    raw?.banner_url,
    raw?.cover_url,
    raw?.config?.banner_url,
    raw?.config?.cover_url,
    raw?.hero_photo_url,
    fill ? media?.still4kUrl : "",
  );
  const explicitVideo = firstUrl(
    raw?.background_video_url,
    raw?.config?.background_video_url,
  );
  const background = cleanUrl(raw?.background_url);
  const motionFromBackground =
    looksLikeVideoUrl(background) || looksLikeGifUrl(background)
      ? background
      : "";
  // A new motion URL replaces the previous loop. A different still clears it.
  // The same URL, or an empty background, keeps the video already stored.
  const video = motionFromBackground
    ? motionFromBackground
    : explicitVideo && (!background || background === explicitVideo)
      ? explicitVideo
      : background
        ? ""
        : fill
          ? cleanUrl(media?.backgroundMotionUrl)
          : "";
  const poster = firstUrl(
    raw?.background_poster_url,
    raw?.poster_url,
    raw?.config?.background_poster_url,
    fill ? media?.backgroundPosterUrl : "",
    banner,
  );
  const theme =
    String(raw?.background_theme || "").trim() ||
    (fill ? String(media?.backgroundTheme || "").trim() : "");
  const backgroundType: StoreMediaConfig["background_type"] = video
    ? "video"
    : raw?.background_type === "photo" || raw?.background_type === "animated"
      ? raw.background_type
      : background
        ? "photo"
        : "";
  const config: StoreMediaConfig = {
    banner_url: banner,
    cover_url: banner,
    background_video_url: video,
    background_poster_url: poster,
    background_type: backgroundType,
  };
  return {
    hero_photo_url: banner,
    banner_url: banner,
    cover_url: banner,
    hero_video_url: cleanUrl(raw?.hero_video_url),
    background_theme: theme,
    background_url: video || background,
    background_video_url: video,
    background_type: backgroundType,
    poster_url: poster,
    background_poster_url: poster,
    config,
  };
}

export function storeMediaColumns(
  media: Pick<
    StampedStoreMedia,
    | "banner_url"
    | "cover_url"
    | "background_video_url"
    | "background_poster_url"
    | "background_type"
  >,
): Record<string, string> {
  return {
    banner_url: media.banner_url,
    cover_url: media.cover_url,
    background_video_url: media.background_video_url,
    background_poster_url: media.background_poster_url,
    background_type: media.background_type || "",
  };
}

type SiteMediaRow = {
  banner_url?: string | null;
  cover_url?: string | null;
  background_video_url?: string | null;
  background_poster_url?: string | null;
};

export function readSavedBanner(
  content: Partial<ConteudoSite> | null | undefined,
  site?: SiteMediaRow | SiteRecord | null,
): string {
  const row = site as SiteMediaRow | null | undefined;
  return firstUrl(
    row?.banner_url,
    row?.cover_url,
    content?.banner_url,
    content?.cover_url,
    content?.config?.banner_url,
    content?.config?.cover_url,
    content?.hero_photo_url,
  );
}

export function readSavedMotion(
  content: Partial<ConteudoSite> | null | undefined,
  site?: SiteMediaRow | SiteRecord | null,
): { video: string; poster: string; banner: string } {
  const row = site as SiteMediaRow | null | undefined;
  const background = cleanUrl(content?.background_url);
  const video = firstUrl(
    row?.background_video_url,
    content?.background_video_url,
    content?.config?.background_video_url,
    looksLikeVideoUrl(background) || looksLikeGifUrl(background)
      ? background
      : "",
  );
  const poster = firstUrl(
    row?.background_poster_url,
    content?.background_poster_url,
    content?.poster_url,
    content?.config?.background_poster_url,
  );
  return {
    video,
    poster,
    banner: readSavedBanner(content, site),
  };
}
