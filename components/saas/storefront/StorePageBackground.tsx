"use client";

import { useEffect, useState } from "react";
import {
  getBackgroundTheme,
  type BackgroundTheme,
} from "@/lib/saas/background-themes";
import {
  isCustomGifThemeId,
  isLoopVideoThemeId,
} from "@/lib/store-backgrounds";
import { AnimatedPageBackground } from "./AnimatedPageBackground";

type ConnectionLike = {
  saveData?: boolean;
  effectiveType?: string;
};

function prefersStaticMedia(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      return true;
    }
    const nav = navigator as Navigator & {
      connection?: ConnectionLike;
      mozConnection?: ConnectionLike;
      webkitConnection?: ConnectionLike;
    };
    const conn =
      nav.connection || nav.mozConnection || nav.webkitConnection;
    if (conn?.saveData) return true;
    const type = String(conn?.effectiveType || "").toLowerCase();
    if (type === "slow-2g" || type === "2g") return true;
  } catch {
    /* ignore */
  }
  return false;
}

type Props = {
  themeId?: string | null;
  /** Override URL (custom upload / curated pick) */
  backgroundUrl?: string | null;
  /** 4K still behind a looping video */
  posterUrl?: string | null;
  accent?: string;
};

function looksLikeVideoUrl(url: string): boolean {
  return (
    /\.(mp4|webm|mov)(\?|#|$)/i.test(url) || url.startsWith("data:video/")
  );
}

function looksLikeGifUrl(url: string): boolean {
  return /\.gif(\?|#|$)/i.test(url) || url.startsWith("data:image/gif");
}

export function resolveStoreBackground(
  themeId?: string | null,
  backgroundUrl?: string | null,
  posterOverride?: string | null,
): BackgroundTheme & {
  resolvedUrl?: string;
  loopVideo?: boolean;
  posterUrl?: string;
} {
  const theme = getBackgroundTheme(themeId);
  const url = String(
    backgroundUrl ||
      (theme.kind === "video" ? theme.videoUrl : "") ||
      (theme.kind === "photo" ? theme.imageUrl : "") ||
      "",
  ).trim();

  if (url && looksLikeGifUrl(url)) {
    return {
      ...theme,
      id: themeId || "custom_gif",
      kind: "photo",
      dark: true,
      overlay: 0.35,
      resolvedUrl: url,
      posterUrl: url,
      badge: "GIF",
    };
  }

  if (isCustomGifThemeId(themeId) && url) {
    const loopVideo =
      isLoopVideoThemeId(themeId) || looksLikeVideoUrl(url);
    return {
      ...theme,
      id: themeId || "custom_gif",
      kind: loopVideo ? "video" : "photo",
      dark: true,
      overlay: 0.35,
      resolvedUrl: url,
      loopVideo,
      posterUrl: loopVideo ? undefined : url,
      badge: "GIF",
    };
  }

  if (theme.kind === "video" || looksLikeVideoUrl(url)) {
    const videoSrc = url || theme.videoUrl || "";
    const poster = String(posterOverride || "").trim() || theme.imageUrl;
    return {
      ...theme,
      kind: "video",
      resolvedUrl: videoSrc || undefined,
      loopVideo: Boolean(videoSrc),
      posterUrl: poster,
      overlay: theme.overlay ?? 0.35,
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

function LoopVideoBackground({
  src,
  poster,
}: {
  src: string;
  poster?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [useStatic, setUseStatic] = useState(false);

  useEffect(() => {
    setUseStatic(prefersStaticMedia());
  }, []);

  const showVideo = Boolean(src) && !failed && !useStatic;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-black">
      {showVideo ? (
        <video
          key={src}
          src={src}
          poster={poster}
          className="h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
        />
      ) : poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={poster}
          alt=""
          className="h-full w-full object-cover motion-safe:animate-[previa-kenburns_22s_ease-in-out_infinite_alternate]"
          loading="eager"
          decoding="async"
        />
      ) : null}
      {/* Legibilidade: overlay leve — sem blur / backdrop-blur / filter */}
      <div className="absolute inset-0 bg-black/45" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/50" />
    </div>
  );
}

export function StorePageBackground({
  themeId,
  backgroundUrl,
  posterUrl,
  accent = "#18181B",
}: Props) {
  const theme = resolveStoreBackground(themeId, backgroundUrl, posterUrl);

  if (theme.kind === "animated") {
    return <AnimatedPageBackground themeId={theme.id} />;
  }

  if (
    (theme.kind === "video" || theme.loopVideo) &&
    theme.resolvedUrl
  ) {
    return (
      <LoopVideoBackground
        src={theme.resolvedUrl}
        poster={theme.posterUrl || theme.imageUrl}
      />
    );
  }

  if (theme.kind === "photo" && theme.resolvedUrl) {
    const overlay = theme.overlay ?? 0.45;
    return (
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={theme.resolvedUrl}
          alt=""
          className="h-full w-full object-cover"
          loading="eager"
          decoding="async"
        />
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
