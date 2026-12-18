"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DEMO_NICHES } from "@/lib/saas/demo-niches";
import { vt } from "@/components/saas/VitrineShell";
import { DemoLogoBadge } from "@/components/saas/DemoMotionBackdrop";

export function HomeLiveDemos() {
  return (
    <section
      id="demos"
      aria-label="Modelos ao vivo por nicho"
      className={`${vt.darkSection} scroll-mt-24`}
    >
      <div className={`${vt.container} py-16 md:py-24`}>
        <div className="mx-auto max-w-3xl text-center">
          <span className={vt.glassBadgeDark}>Modelos ao vivo</span>
          <h2 className={`mt-4 ${vt.darkHeading}`}>
            Teste uma loja real do seu nicho
          </h2>
          <p className={vt.darkLead}>
            Abra uma vitrine 4K, edite fotos e textos — só depois escolha o
            plano.
          </p>
        </div>

        <ul className="mx-auto mt-12 grid max-w-6xl grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DEMO_NICHES.map((demo) => {
            const bannerSrc =
              demo.bannerPhotoUrl || demo.still4kUrl || demo.backgroundPosterUrl;
            return (
              <li key={demo.slug} className="h-full">
                <article
                  className={`flex h-full flex-col overflow-hidden ${vt.darkCardFlush}`}
                >
                  <div className="relative aspect-video overflow-hidden bg-zinc-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bannerSrc}
                      alt={`${demo.storeName} — capa 4K`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <span className="absolute right-3 top-3 inline-flex items-center rounded-full border border-white/20 bg-black/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-md">
                      4K
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <div className="flex items-end gap-2.5">
                        <DemoLogoBadge
                          src={demo.logoUrl}
                          alt={`Logo ${demo.storeName}`}
                          sizeClass="size-10"
                          className="ring-white/80"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/70">
                            {demo.nicheLabel}
                          </p>
                          <h3 className="mt-0.5 line-clamp-2 text-[1.05rem] font-semibold tracking-tight text-white">
                            {demo.storeName}
                          </h3>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <p className="line-clamp-3 min-h-[3.75rem] text-[13px] leading-relaxed text-white/55">
                      {demo.blurb}
                    </p>
                    <Link
                      href={`/demo/${demo.slug}`}
                      className={`mt-auto w-full ${vt.btnBlackGlass}`}
                    >
                      Testar este modelo ao vivo
                      <ArrowUpRight
                        className="size-4"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                    </Link>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
