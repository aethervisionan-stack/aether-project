"use client";

import {
  allBackgroundThemes,
  getBackgroundTheme,
  themesForNiche,
  themesGifMotionForNiche,
  type BackgroundTheme,
  type BackgroundThemeId,
} from "@/lib/saas/background-themes";
import { isCustomGifThemeId } from "@/lib/store-backgrounds";
import { ImagePlus } from "lucide-react";
import { Icon3D } from "@/components/ui/Icon3D";
import { useMemo, useRef, useState } from "react";

export type BackgroundGalleryTab =
  | "recomendados"
  | "todos"
  | "gifs"
  | "upload";

type Props = {
  nicho?: string | null;
  activeThemeId: string;
  activeBackgroundUrl?: string | null;
  onSelectTheme: (theme: BackgroundTheme) => void;
  onUploadBackground?: (file: File, objectUrl: string) => void;
  /** Optional dedicated handler for GIF/MP4 motion uploads */
  onUploadGif?: (file: File, objectUrl: string) => void;
  className?: string;
  /** Compact grid for narrow drawers */
  dense?: boolean;
};

const TABS: { id: BackgroundGalleryTab; label: string }[] = [
  { id: "recomendados", label: "Recomendados" },
  { id: "todos", label: "Todos" },
  { id: "gifs", label: "GIFs & Vídeos Reais 4K" },
  { id: "upload", label: "Upload próprio" },
];

function badgeFor(theme: BackgroundTheme): "4K" | "Animado" | "GIF" | null {
  if (theme.badge) return theme.badge;
  if (theme.kind === "video") return "GIF";
  if (theme.kind === "photo") return "4K";
  if (theme.kind === "animated") return "Animado";
  return null;
}

export function BackgroundThemeGallery({
  nicho,
  activeThemeId,
  activeBackgroundUrl,
  onSelectTheme,
  onUploadBackground,
  onUploadGif,
  className = "",
  dense = false,
}: Props) {
  const [tab, setTab] = useState<BackgroundGalleryTab>("recomendados");
  const fileRef = useRef<HTMLInputElement>(null);
  const gifFileRef = useRef<HTMLInputElement>(null);

  const recommended = useMemo(() => themesForNiche(nicho), [nicho]);
  const all = useMemo(() => allBackgroundThemes(), []);
  const gifs = useMemo(() => themesGifMotionForNiche(nicho), [nicho]);

  const list = tab === "todos" ? all : tab === "gifs" ? gifs : recommended;

  function pickTheme(theme: BackgroundTheme) {
    onSelectTheme(theme);
  }

  function onFile(file: File | null) {
    if (!file || !onUploadBackground) return;
    const url = URL.createObjectURL(file);
    onUploadBackground(file, url);
  }

  function onGifFile(file: File | null) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (onUploadGif) {
      onUploadGif(file, url);
      return;
    }
    if (onUploadBackground) onUploadBackground(file, url);
  }

  const customActive =
    activeThemeId === "custom_upload" ||
    (Boolean(activeBackgroundUrl) &&
      !getBackgroundTheme(activeThemeId).imageUrl &&
      !isCustomGifThemeId(activeThemeId));

  const customGifActive =
    isCustomGifThemeId(activeThemeId) ||
    (Boolean(activeBackgroundUrl) &&
      tab === "gifs" &&
      (activeThemeId === "custom_gif" ||
        activeThemeId === "custom_gif_video"));

  return (
    <div className={`space-y-3 ${className}`}>
      <div>
        <h3 className="inline-flex items-center gap-2 text-[13px] font-semibold text-zinc-900">
          <Icon3D icon={ImagePlus} size="sm" />
          Tema & Fundo da Página
        </h3>
        <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">
          Classic, Night, fundos 4K do nicho e vídeos reais 4K em loop.
          Aplicação instantânea · cards legíveis com glass.
        </p>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-zinc-100/80 p-1">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                active
                  ? "bg-white text-zinc-900 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "upload" ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-8 text-center transition ${
              customActive
                ? "border-zinc-900 bg-zinc-50 ring-2 ring-zinc-900/15"
                : "border-zinc-300 bg-zinc-50/60 hover:border-zinc-400"
            }`}
          >
            <ImagePlus className="size-5 text-zinc-500" aria-hidden />
            <span className="text-[13px] font-semibold text-zinc-800">
              Enviar fundo próprio
            </span>
            <span className="text-[11px] text-zinc-500">
              JPG/PNG · recomendado 2560px de largura
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              onFile(f);
              e.target.value = "";
            }}
          />
          {activeBackgroundUrl && customActive ? (
            <div className="overflow-hidden rounded-2xl border border-zinc-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeBackgroundUrl}
                alt=""
                className="aspect-[16/7] w-full object-cover"
              />
              <div className="px-3 py-2 text-[11px] font-semibold text-zinc-700">
                Fundo personalizado ativo
              </div>
            </div>
          ) : null}
        </div>
      ) : tab === "gifs" ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => gifFileRef.current?.click()}
            className={`group flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition ${
              customGifActive
                ? "border-zinc-900 bg-zinc-50 ring-2 ring-zinc-900/15"
                : "border-zinc-300 bg-zinc-50/60 hover:border-zinc-400"
            }`}
          >
            <Icon3D icon={ImagePlus} size="lg" />
            <span className="text-[13px] font-semibold text-zinc-800">
              Enviar Meu Próprio GIF / MP4
            </span>
            <span className="text-[11px] text-zinc-500">
              .gif ou .mp4 curto · loop real · mobile-safe
            </span>
          </button>
          <input
            ref={gifFileRef}
            type="file"
            accept=".gif,image/gif,.mp4,video/mp4,image/webp,.webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              onGifFile(f);
              e.target.value = "";
            }}
          />
          {activeBackgroundUrl && customGifActive ? (
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white/95 backdrop-blur-md">
              {activeThemeId === "custom_gif_video" ? (
                <video
                  src={activeBackgroundUrl}
                  className="aspect-[16/7] w-full object-cover"
                  autoPlay
                  muted
                  loop
                  playsInline
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeBackgroundUrl}
                  alt=""
                  className="aspect-[16/7] w-full object-cover"
                />
              )}
              <div className="px-3 py-2 text-[11px] font-semibold text-zinc-700">
                GIF / movimento personalizado ativo
              </div>
            </div>
          ) : null}
          <div
            className={`grid gap-2.5 overflow-y-auto pr-1 ${
              dense
                ? "max-h-72 grid-cols-2"
                : "max-h-80 grid-cols-2 sm:grid-cols-3"
            }`}
          >
            {list.map((theme) => {
              const active = activeThemeId === theme.id;
              const badge = badgeFor(theme);
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => pickTheme(theme)}
                  className={`overflow-hidden rounded-2xl border text-left transition ${
                    active
                      ? "border-zinc-900 shadow-md ring-2 ring-zinc-900/15"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <div className="relative aspect-[5/3] w-full overflow-hidden">
                    <div
                      className="absolute inset-0"
                      style={{ background: theme.preview }}
                    />
                    {badge ? (
                      <span
                        className={`absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide shadow-sm ${
                          badge === "GIF" || badge === "Animado"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-zinc-900/85 text-white"
                        }`}
                      >
                        {badge}
                      </span>
                    ) : null}
                  </div>
                  <div className="space-y-0.5 bg-white/95 px-2.5 py-2 backdrop-blur-md">
                    <p className="truncate text-[12px] font-semibold text-zinc-900">
                      {theme.label}
                    </p>
                    <p className="line-clamp-2 text-[10px] leading-snug text-zinc-500">
                      {theme.blurb}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className={`grid gap-2.5 overflow-y-auto pr-1 ${
            dense
              ? "max-h-72 grid-cols-2"
              : "max-h-80 grid-cols-2 sm:grid-cols-3"
          }`}
        >
          {list.map((theme) => {
            const active = activeThemeId === theme.id;
            const badge = badgeFor(theme);
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => pickTheme(theme)}
                className={`overflow-hidden rounded-2xl border text-left transition ${
                  active
                    ? "border-zinc-900 shadow-md ring-2 ring-zinc-900/15"
                    : "border-zinc-200 hover:border-zinc-300"
                }`}
              >
                <div className="relative aspect-[5/3] w-full overflow-hidden">
                  <div
                    className="absolute inset-0"
                    style={{ background: theme.preview }}
                  />
                  {badge ? (
                    <span
                      className={`absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide shadow-sm ${
                        badge === "GIF" || badge === "Animado"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-zinc-900/85 text-white"
                      }`}
                    >
                      {badge}
                    </span>
                  ) : null}
                </div>
                <div className="space-y-0.5 bg-white/95 px-2.5 py-2 backdrop-blur-md">
                  <p className="truncate text-[12px] font-semibold text-zinc-900">
                    {theme.label}
                  </p>
                  <p className="line-clamp-2 text-[10px] leading-snug text-zinc-500">
                    {theme.blurb}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export type { BackgroundTheme, BackgroundThemeId };
