"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { getNichePhotoPack, nichePhotoFallback } from "@/lib/saas/niche-photos";

/** Mixkit artisan burger loop — verified 200 video/mp4 */
export const HOME_BURGER_VIDEO_URL =
  "https://assets.mixkit.co/videos/14010/14010-720.mp4";

const DEMO_HREF = "/demo/hamburgueria";

export function HomeBurgerMiniPreview() {
  const pack = getNichePhotoPack("hamburgueria");
  const items = pack.items.slice(0, 3);
  const [selected, setSelected] = useState(items[0]?.key || "");

  return (
    <div className="relative mx-auto w-full max-w-[22rem] lg:max-w-none">
      <div className="relative mx-auto w-[min(100%,17.5rem)]">
        <div className="rounded-[2.25rem] border border-zinc-900/90 bg-zinc-900 p-2.5 shadow-[0_28px_60px_-18px_rgba(24,24,27,0.45)]">
          <div className="overflow-hidden rounded-[1.75rem] bg-white">
            <div className="flex items-center justify-between bg-zinc-50 px-4 py-2.5">
              <span className="text-[11px] font-semibold text-zinc-800">
                Brava Smash Burger
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                Aberto
              </span>
            </div>

            <div className="relative aspect-[16/10] overflow-hidden bg-zinc-900">
              <video
                className="h-full w-full object-cover"
                src={HOME_BURGER_VIDEO_URL}
                autoPlay
                muted
                loop
                playsInline
                poster={pack.heroUrl}
                aria-label="Hambúrguer artesanal em movimento"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10"
              />
              <p className="absolute bottom-2 left-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/85">
                Live · 4K motion
              </p>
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
                        ? "border-zinc-900 bg-zinc-900 text-white shadow-sm"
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
                        className={`truncate text-[12px] font-semibold ${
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
                          : "bg-zinc-900 text-white"
                      }`}
                    >
                      +
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-zinc-100 bg-zinc-50 px-3 py-2.5">
              <Link
                href={DEMO_HREF}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-2.5 text-[11px] font-semibold text-white transition hover:bg-black"
              >
                Abrir Prévia em Tela Cheia & Editar
                <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
