"use client";

import {
  getBackgroundTheme,
  type BackgroundTheme,
} from "@/lib/saas/background-themes";
import {
  isCustomGifThemeId,
  isLoopVideoThemeId,
} from "@/lib/store-backgrounds";
import { AnimatedPageBackground } from "./AnimatedPageBackground";

type Props = {
  themeId?: string | null;
  /** Override URL (custom upload / curated pick) */
  backgroundUrl?: string | null;
  accent?: string;
};

function looksLikeVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
}

export function resolveStoreBackground(
  themeId?: string | null,
  backgroundUrl?: string | null,
): BackgroundTheme & { resolvedUrl?: string; loopVideo?: boolean } {
  const theme = getBackgroundTheme(themeId);
  const url = String(
    backgroundUrl || (theme.kind === "photo" ? theme.imageUrl : "") || "",
  ).trim();

  if (isCustomGifThemeId(themeId) && url) {
    const loopVideo =
      isLoopVideoThemeId(themeId) || looksLikeVideoUrl(url);
    return {
      ...theme,
      id: themeId || "custom_gif",
      kind: "photo",
      dark: true,
      overlay: 0.5,
      resolvedUrl: url,
      loopVideo,
      badge: "GIF",
    };
  }

  const custom =
    themeId === "custom_upload" ||
    (Boolean(backgroundUrl) && theme.kind !== "photo");
  if (custom && url) {
    return {
      ...theme,
      id: themeId === "custom_upload" ? "custom_upload" : theme.id,
      kind: "photo",
      dark: true,
      overlay: 0.48,
      resolvedUrl: url,
    };
  }
  return { ...theme, resolvedUrl: url || undefined };
}

export function StorePageBackground({
  themeId,
  backgroundUrl,
  accent = "#18181B",
}: Props) {
  const theme = resolveStoreBackground(themeId, backgroundUrl);

  if (theme.kind === "animated") {
    return <AnimatedPageBackground themeId={theme.id} />;
  }

  if (theme.kind === "photo" && theme.resolvedUrl) {
    const overlay = theme.overlay ?? 0.45;
    const useVideo = Boolean(theme.loopVideo);
    return (
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        {useVideo ? (
          <video
            src={theme.resolvedUrl}
            className="h-full w-full object-cover"
            autoPlay
            muted
            loop
            playsInline
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={theme.resolvedUrl}
            alt=""
            className="h-full w-full object-cover"
            loading="eager"
            decoding="async"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: theme.dark
              ? `linear-gradient(180deg, rgba(9,9,11,${overlay}) 0%, rgba(9,9,11,${Math.min(0.85, overlay + 0.2)}) 100%)`
              : `linear-gradient(180deg, rgba(250,250,250,${overlay}) 0%, rgba(244,244,245,${Math.min(0.75, overlay + 0.15)}) 100%)`,
          }}
        />
      </div>
    );
  }

  if (theme.id === "night") {
    return (
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: `
            radial-gradient(ellipse 70% 45% at 50% -5%, color-mix(in srgb, ${accent} 18%, transparent), transparent 55%),
            linear-gradient(180deg, #18181B 0%, #09090B 55%, #000000 100%)
          `,
        }}
      />
    );
  }

  // classic_light default
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
      style={{
        background: `
          radial-gradient(ellipse 80% 50% at 50% -10%, color-mix(in srgb, ${accent} 10%, transparent), transparent 60%),
          linear-gradient(180deg, #FFFFFF 0%, #FAFAFA 45%, #F4F4F5 100%)
        `,
      }}
    />
  );
}
