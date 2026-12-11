"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { getNichePhotoPack, nichePhotoFallback } from "@/lib/saas/niche-photos";
import { getDemoNiche } from "@/lib/saas/demo-niches";
import { DemoLogoBadge } from "@/components/saas/DemoMotionBackdrop";
import { vt } from "@/components/saas/VitrineShell";

const DEMO = getDemoNiche("hamburgueria")!;
const DEMO_HREF = "/demo/hamburgueria";
const BANNER_SRC =
  DEMO.bannerPhotoUrl || DEMO.still4kUrl || DEMO.backgroundPosterUrl;

export function HomeBurgerMiniPreview() {
  const pack = getNichePhotoPack("hamburgueria");
  const items = pack.items.slice(0, 3);
  const [selected, setSelected] = useState(items[0]?.key || "");

  return (
    <div className="relative mx-auto w-full max-w-[24rem] lg:max-w-none">
      {/* Premium browser chrome behind the phone */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-6 -z-10 mx-auto hidden max-w-[22rem] overflow-hidden rounded-[1.25rem] border border-zinc-200/80 bg-white/70 shadow-[0_24px_60px_-28px_rgba(24,24,27,0.35)] backdrop-blur-xl sm:block lg:max-w-none"
      >
        <div className="flex items-center gap-1.5 border-b border-zinc-200/70 bg-zinc-50/90 px-3 py-2.5">
          <span className="size-2 rounded-full bg-zinc-300" />
          <span className="size-2 rounded-full bg-zinc-300" />
          <span className="size-2 rounded-full bg-zinc-300" />
          <span className="ml-2 truncate rounded-full bg-white/90 px-3 py-1 text-[10px] font-medium tracking-tight text-zinc-400 ring-1 ring-zinc-200/80">
            mynewstore.com.br/demo/hamburgueria
          </span>
        </div>
        <div className="aspect-[16/9] bg-gradient-to-br from-zinc-100 via-zinc-50 to-amber-50/40" />
      </div>

      <div className="relative mx-auto w-[min(100%,17.75rem)] lg:translate-x-2">
        <div className="rounded-[2.35rem] border border-zinc-900/90 bg-zinc-950 p-[0.65rem] shadow-[0_32px_70px_-20px_rgba(24,24,27,0.55)] ring-1 ring-white/10">
          <div className="overflow-hidden rounded-[1.85rem] bg-white">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-100/80 bg-white/90 px-3 py-2.5 backdrop-blur-md">
              <div className="flex min-w-0 items-center gap-2">
                <DemoLogoBadge
                  src={DEMO.logoUrl}
                  alt={`Logo ${DEMO.storeName}`}
                  sizeClass="size-8"
                />
                <span className="truncate text-[11px] font-semibold tracking-tight text-zinc-800">
                  {DEMO.storeName}
                </span>
              </div>
              <span className={`${vt.glassBadge} !px-2 !py-0.5 !text-[10px]`}>
                <span className="size-1.5 rounded-full bg-emerald-500" />
                Aberto
              </span>
            </div>

            <div className="relative aspect-[16/10] overflow-hidden bg-zinc-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={BANNER_SRC}
                alt="Hambúrguer artesanal em foto 4K"
                className="h-full w-full object-cover"
                loading="eager"
                decoding="async"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
              <span className="absolute bottom-2.5 left-3 inline-flex items-center rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-md">
                Live · capa 4K
              </span>
            </div>

            <div className="space-y-2 p-3">
              {items.map((item) => {
                const active = selected === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelected(item.key)}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? "border-zinc-950 bg-zinc-950 text-white shadow-sm"
                        : "border-zinc-100 bg-zinc-50/80 hover:border-zinc-200"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.photoUrl}
                      alt=""
                      className="size-9 shrink-0 rounded-lg object-cover"
                      onError={(e) => {
                        const img = e.currentTarget;
                        const next = nichePhotoFallback(
                          "hamburgueria",
                          img.currentSrc || item.photoUrl,
                        );
                        if (img.src !== next) img.src = next;
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-[12px] font-semibold tracking-tight ${
                          active ? "text-white" : "text-zinc-800"
                        }`}
                      >
                        {item.label}
                      </p>
                      <p
                        className={`text-[11px] ${
                          active ? "text-white/70" : "text-zinc-500"
                        }`}
                      >
                        Toque · pedir no Pix
                      </p>
                    </div>
                    <span
                      className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                        active
                          ? "bg-white/15 text-white"
                          : "bg-zinc-950 text-white"
                      }`}
                    >
                      +
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-zinc-100 bg-zinc-50/90 px-3 py-2.5 backdrop-blur-sm">
              <Link
                href={DEMO_HREF}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[11px] font-semibold tracking-tight text-white transition hover:brightness-110"
                style={{ background: DEMO.brandColor }}
              >
                Abrir Prévia em Tela Cheia & Editar
                <ArrowUpRight
                  className="size-3.5"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Page-background motion URL for the burger demo (not used in banner/hero). */
export const HOME_BURGER_VIDEO_URL = DEMO.backgroundMotionUrl;
