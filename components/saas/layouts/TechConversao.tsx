"use client";

import { MessageCircle, ShieldCheck, Zap } from "lucide-react";
import { inkOnBackground } from "@/lib/saas/personalization";
import {
  FloatingWhatsApp,
  GalleryLightbox,
  ModulesBlock,
  TestimonialsFaq,
  UrgencyBar,
  waLink,
  type LayoutProps,
} from "./shared";

/** Stripe/Linear — gradients, subtle cards, speed */
export function TechConversaoLayout({ site, content }: LayoutProps) {
  const primary = content.corPrimaria;
  const secondary = content.corSecundaria;
  const onPrimary = inkOnBackground(primary);
  const onSecondary = inkOnBackground(secondary);
  const logo = site.imagens_urls?.[0];
  const gallery = site.imagens_urls?.slice(1) || [];
  const hero = gallery[0] || logo;
  const city = site.cidade.split(",")[0]?.trim() || site.cidade;

  return (
    <div
      className="min-h-screen bg-[#070b12] text-[#e8eef8]"
      style={
        {
          ["--site-primary" as string]: primary,
          ["--font-site-display" as string]: "var(--font-tech-display)",
        } as React.CSSProperties
      }
    >
      <UrgencyBar content={content} primary={primary} />

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070b12]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-9 rounded-lg object-cover" />
            ) : (
              <div
                className="flex size-9 items-center justify-center rounded-lg text-xs font-bold"
                style={{ background: primary, color: onPrimary }}
              >
                {site.nome_empresa.slice(0, 2).toUpperCase()}
              </div>
            )}
            <p className="text-sm font-semibold tracking-tight">{site.nome_empresa}</p>
          </div>
          <a
            href={waLink(site.whatsapp, content.ctaTexto)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold"
            style={{
              background: `linear-gradient(120deg, ${primary}, ${secondary})`,
              color: onPrimary,
            }}
          >
            <MessageCircle className="size-3.5" />
            WhatsApp
          </a>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0" aria-hidden>
          <div
            className="absolute -left-24 top-10 size-80 rounded-full blur-3xl opacity-40"
            style={{ background: primary }}
          />
          <div
            className="absolute -right-16 bottom-0 size-96 rounded-full blur-3xl opacity-30"
            style={{ background: secondary }}
          />
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="mb-4 inline-flex rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
              {city} · conversão rápida
            </span>
            <h1 className="font-[family-name:var(--font-tech-display)] text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
              {content.headline}
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-white/65">
              {content.subheadline}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={waLink(site.whatsapp, content.ctaTexto)}
                target="_blank"
                rel="noreferrer"
                className="rounded-full px-6 py-3 text-sm font-bold shadow-lg"
                style={{ background: primary, color: onPrimary }}
              >
                {content.ctaTexto}
              </a>
              <a
                href="#servicos"
                className="rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-white/90"
              >
                Ver serviços
              </a>
            </div>
            <div className="mt-8 flex flex-wrap gap-4 text-xs text-white/55">
              {content.diferenciais.map((d) => (
                <span key={d} className="inline-flex items-center gap-1.5">
                  <Zap className="size-3.5" style={{ color: primary }} />
                  {d}
                </span>
              ))}
            </div>
          </div>
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-2">
            {hero ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={hero}
                alt=""
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
            ) : (
              <div
                className="flex aspect-[4/3] items-end rounded-2xl p-6"
                style={{
                  background: `linear-gradient(145deg, ${primary}, ${secondary})`,
                }}
              >
                <p className="text-sm font-medium">{site.nome_empresa}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="border-y border-white/10 bg-white/[0.03]">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6">
          {content.diferenciais.map((item, i) => (
            <div key={item} className="flex items-center gap-3">
              <span
                className="flex size-9 items-center justify-center rounded-xl"
                style={{
                  background: i === 1 ? secondary : primary,
                  color: i === 1 ? onSecondary : onPrimary,
                }}
              >
                <ShieldCheck className="size-4" />
              </span>
              <p className="text-sm font-semibold">{item}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="font-[family-name:var(--font-tech-display)] text-3xl font-semibold">
          Sobre
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-white/65">
          {content.sobreNos}
        </p>
      </section>

      <section id="servicos" className="bg-black/25 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-[family-name:var(--font-tech-display)] text-3xl font-semibold">
            Serviços
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {content.servicos.map((s) => (
              <article
                key={s.titulo}
                className="rounded-3xl border border-white/10 bg-white/5 p-5 transition hover:border-white/25 hover:bg-white/[0.07]"
              >
                <h3 className="text-lg font-semibold">{s.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">
                  {s.descricao}
                </p>
                <a
                  href={waLink(
                    site.whatsapp,
                    content.objetivo === "orcamentos"
                      ? `Quero orçamento de "${s.titulo}"`
                      : `Tenho interesse em "${s.titulo}"`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-flex text-sm font-semibold"
                  style={{ color: primary }}
                >
                  {content.objetivo === "orcamentos"
                    ? "Solicitar orçamento →"
                    : "Falar no WhatsApp →"}
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <GalleryLightbox
        site={site}
        gallery={gallery}
        fullscreen={content.objetivo === "portfolio"}
      />
      <ModulesBlock site={site} content={content} primary={primary} dark />
      <TestimonialsFaq
        content={content}
        primary={primary}
        secondary={secondary}
        dark
      />

      <footer className="border-t border-white/10 px-4 py-10 text-center text-sm text-white/55">
        {site.nome_empresa} · {site.dominio}
      </footer>
      <FloatingWhatsApp site={site} message={content.ctaTexto} />
    </div>
  );
}
