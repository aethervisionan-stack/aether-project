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
      className={`${vt.section} scroll-mt-24 bg-white`}
    >
      <div className={`${vt.container} ${vt.sectionPad}`}>
        <div className="mx-auto max-w-3xl text-center">
          <span className={vt.glassBadge}>Teste antes de decidir</span>
          <h2 className={`mt-4 ${vt.sectionHeading}`}>
            Vitrine de modelos reais por nicho
          </h2>
          <p className={vt.sectionLead}>
            Abra uma loja 4K do seu segmento, edite fotos e textos ao vivo — só
            depois escolha o plano.
          </p>
        </div>

        <ul className="mx-auto mt-12 grid max-w-6xl gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DEMO_NICHES.map((demo) => {
            const bannerSrc =
              demo.bannerPhotoUrl || demo.still4kUrl || demo.backgroundPosterUrl;
            return (
              <li key={demo.slug} className="h-full">
                <article
                  className={`group flex h-full flex-col overflow-hidden ${vt.cardFlush}`}
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-zinc-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bannerSrc}
                      alt={`${demo.storeName} — capa 4K`}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.05]"
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                    <span className="absolute right-3 top-3 inline-flex items-center rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-md">
                      4K
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <div className="flex items-end gap-2.5">
                        <DemoLogoBadge
                          src={demo.logoUrl}
                          alt={`Logo ${demo.storeName}`}
                          sizeClass="size-10"
                          className="ring-white/90"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/75">
                            {demo.nicheLabel}
                          </p>
                          <h3 className="mt-0.5 truncate text-[1.05rem] font-semibold tracking-tight text-white">
                            {demo.storeName}
                          </h3>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <p className="text-[13px] leading-relaxed text-zinc-500">
                      {demo.blurb}
                    </p>
                    <Link
                      href={`/demo/${demo.slug}`}
                      className={`mt-auto group w-full ${vt.btnBlackGlass}`}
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
