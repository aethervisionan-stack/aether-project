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
  return /\.gif(\?|#|$)/i.test(url) || url.startsWith("data:image/gif");
}

function firstUrl(...values: unknown[]): string {
  for (const value of values) {
    const url = cleanUrl(value);
    if (url) return url;
  }
  return "";
}

function displayUrl(raw: unknown): string {
  return String(raw || "").trim();
}

function isLivePreviewUrl(url: string): boolean {
  return url.startsWith("blob:") || url.startsWith("data:");
}

function isMotionUrl(url: string): boolean {
  return (
    looksLikeVideoUrl(url) ||
    looksLikeGifUrl(url) ||
    url.startsWith("data:video/")
  );
}

/** Public https URL or optimized data URL. Browser blob: URLs never survive reload. */
export function durableMediaUrl(raw: unknown): string {
  const url = String(raw || "").trim();
  if (!url || url.startsWith("blob:")) return "";
  return url;
}

function isDurableStill(url: string): boolean {
  return Boolean(url) && !url.startsWith("blob:") && !isMotionUrl(url);
}

/**
 * The URL on background_url is the latest pick. A new video/GIF replaces the
 * stored loop. A different still clears it. An empty background keeps it.
 */
export function resolveChosenMotion(input: {
  backgroundUrl?: string | null;
  videoUrl?: string | null;
  configVideoUrl?: string | null;
  backgroundType?: string | null;
}): string {
  const background = displayUrl(input.backgroundUrl);
  const explicit = displayUrl(input.videoUrl) || displayUrl(input.configVideoUrl);
  const type = String(input.backgroundType || "").trim().toLowerCase();
  if (background.startsWith("blob:")) {
    /* ephemeral preview — fall through to a durable loop */
  } else if (isMotionUrl(background) || background.startsWith("data:video/")) {
    return background;
  } else if (isDurableStill(background) && background !== explicit) {
    return "";
  }
  if (explicit.startsWith("blob:")) {
    return "";
  }
  if (isLivePreviewUrl(explicit) || isMotionUrl(explicit)) {
    if (type === "photo" && isDurableStill(background)) return "";
    return explicit;
  }
  const stored = cleanUrl(explicit);
  const savedBackground = cleanUrl(background);
  if (
    stored &&
    (!savedBackground ||
      savedBackground === stored ||
      type === "video" ||
      type === "animated")
  ) {
    return stored;
  }
  if (type === "photo" && savedBackground) return "";
  return stored;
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
  const chosen = resolveChosenMotion({
    backgroundUrl: raw?.background_url,
    videoUrl: raw?.background_video_url,
    configVideoUrl: raw?.config?.background_video_url,
    backgroundType: raw?.background_type || raw?.config?.background_type,
  });
  const background = durableMediaUrl(raw?.background_url);
  const explicitStill = isDurableStill(background);
  const video =
    durableMediaUrl(chosen) ||
    (fill && !explicitStill ? cleanUrl(media?.backgroundMotionUrl) : "");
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
  const hero = displayUrl(content?.hero_photo_url);
  const banner = displayUrl(content?.banner_url) || displayUrl(content?.cover_url);
  if (isLivePreviewUrl(hero)) return hero;
  if (isLivePreviewUrl(banner)) return banner;
  return firstUrl(
    hero && !isLivePreviewUrl(hero) ? hero : "",
    banner,
    row?.banner_url,
    row?.cover_url,
    content?.config?.banner_url,
    content?.config?.cover_url,
  );
}

export function readSavedMotion(
  content: Partial<ConteudoSite> | null | undefined,
  site?: SiteMediaRow | SiteRecord | null,
): { video: string; poster: string; banner: string } {
  const row = site as SiteMediaRow | null | undefined;
  const fromContent = resolveChosenMotion({
    backgroundUrl: content?.background_url,
    videoUrl: content?.background_video_url,
    configVideoUrl: content?.config?.background_video_url,
    backgroundType: content?.background_type || content?.config?.background_type,
  });
  const contentChose =
    Boolean(displayUrl(content?.background_url)) ||
    Boolean(displayUrl(content?.background_video_url)) ||
    Boolean(displayUrl(content?.config?.background_video_url)) ||
    Boolean(displayUrl(content?.background_type));
  const video = contentChose ? fromContent : firstUrl(row?.background_video_url, fromContent);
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

/**
 * Creation payload: the URL the lojista just picked wins over the niche
 * default. Studio mode only fills the official loop when nothing durable
 * was sent. blob: previews are ignored so they cannot null out the column.
 */
export function resolveCreateBackground(input: {
  uploadedUrl?: string | null;
  formUrl?: string | null;
  formVideo?: string | null;
  contentUrl?: string | null;
  studio?: boolean;
  officialVideo?: string | null;
  demoMotion?: string | null;
  formTheme?: string | null;
  demoTheme?: string | null;
  officialTheme?: string | null;
}): {
  background_url: string;
  background_video_url: string;
  background_type: "" | "video" | "photo";
  background_theme: string;
} {
  const uploaded = durableMediaUrl(input.uploadedUrl);
  const formUrl = durableMediaUrl(input.formUrl);
  const formVideo = durableMediaUrl(input.formVideo);
  const contentUrl = durableMediaUrl(input.contentUrl);
  const chosen = uploaded || formUrl || formVideo || contentUrl;
  const official = durableMediaUrl(input.officialVideo);
  const demo = durableMediaUrl(input.demoMotion);
  const url = chosen || (input.studio ? official || demo : demo);
  const motion = Boolean(url) && isMotionUrl(url);
  const theme =
    String(input.formTheme || "").trim() ||
    (input.studio && !chosen
      ? String(input.officialTheme || "").trim()
      : "") ||
    String(input.demoTheme || "").trim();
  return {
    background_url: url,
    background_video_url: motion ? url : "",
    background_type: motion ? "video" : url ? "photo" : "",
    background_theme: theme,
  };
}
