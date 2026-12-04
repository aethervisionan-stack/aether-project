"use client";

import { MessageCircle } from "lucide-react";
import { inkOnBackground } from "@/lib/saas/personalization";
import { HeroBanner } from "./HeroBanner";
import {
  FloatingWhatsApp,
  GalleryLightbox,
  ModulesBlock,
  TestimonialsFaq,
  UrgencyBar,
  waLink,
  type LayoutProps,
} from "./shared";

/** Serif, whitespace, large photos — Editorial & Luxo */
export function EditorialLuxoLayout({ site, content }: LayoutProps) {
  const primary = content.corPrimaria;
  const secondary = content.corSecundaria;
  const fundo = content.corFundo || "#faf8f5";
  const onPrimary = inkOnBackground(primary);
  const logo = site.imagens_urls?.[0];
  const gallery = site.imagens_urls?.slice(1) || [];
  const hero = gallery[0] || null;
  const city = site.cidade.split(",")[0]?.trim() || site.cidade;
  const nichoHint = content.nicho || content.headline || site.nome_empresa;

  return (
    <div
      className="min-h-screen text-[#1c1917]"
      style={
        {
          background: fundo,
          ["--site-primary" as string]: primary,
          ["--font-site-display" as string]: "var(--font-editorial-display)",
        } as React.CSSProperties
      }
    >
      <UrgencyBar content={content} primary={primary} />

      <header
        className="border-b border-stone-200/80 backdrop-blur-md"
        style={{ background: `${fundo}cc` }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div className="flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-11 rounded-full object-cover" />
            ) : (
              <div
                className="flex size-11 items-center justify-center rounded-full text-sm font-bold"
                style={{ background: primary, color: onPrimary }}
              >
                {site.nome_empresa.slice(0, 2).toUpperCase()}
              </div>
            )}
            <p className="font-[family-name:var(--font-editorial-display)] text-lg tracking-tight">
              {site.nome_empresa}
            </p>
          </div>
          <a
            href={waLink(site.whatsapp, content.ctaTexto)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold"
            style={{ color: primary }}
          >
            <MessageCircle className="size-4" />
            WhatsApp
          </a>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 pb-8 pt-16 text-center sm:px-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-stone-500">
          Referência em {city}
        </p>
        <h1 className="font-[family-name:var(--font-editorial-display)] text-4xl font-medium leading-[1.1] tracking-tight sm:text-6xl">
          {content.headline}
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
          {content.subheadline}
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <a
            href={waLink(site.whatsapp, content.ctaTexto)}
            target="_blank"
            rel="noreferrer"
            className="rounded-full px-7 py-3 text-sm font-semibold"
            style={{ background: primary, color: onPrimary }}
          >
            {content.ctaTexto}
          </a>
          <a
            href="#servicos"
            className="rounded-full border border-stone-300 bg-white px-7 py-3 text-sm font-semibold text-stone-800"
          >
            Explorar
          </a>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <HeroBanner
          primary={primary}
          secondary={secondary}
          fundo={fundo}
          nichoOrDescricao={nichoHint}
          photoUrl={hero}
          title={site.nome_empresa}
          subtitle={site.cidade}
          aspectClassName="aspect-[16/9]"
          className="rounded-[2rem] shadow-[0_40px_80px_rgba(28,25,23,0.12)]"
        />
      </div>

      <section className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <h2 className="font-[family-name:var(--font-editorial-display)] text-3xl font-medium">
          Sobre nós
        </h2>
        <p className="mt-6 text-base leading-relaxed text-stone-600 sm:text-lg">
          {content.sobreNos}
        </p>
      </section>

      <section id="servicos" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <h2 className="font-[family-name:var(--font-editorial-display)] text-3xl font-medium">
          Serviços
        </h2>
        <div className="mt-10 grid gap-8 md:grid-cols-2">
          {content.servicos.map((s) => (
            <article key={s.titulo} className="border-t border-stone-200 pt-6">
              <h3 className="font-[family-name:var(--font-editorial-display)] text-2xl">
                {s.titulo}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-stone-600">
                {s.descricao}
              </p>
              {content.objetivo === "orcamentos" && (
                <a
                  href={waLink(
                    site.whatsapp,
                    `Olá! Quero orçamento de "${s.titulo}".`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-block text-sm font-semibold"
                  style={{ color: primary }}
                >
                  Solicitar orçamento no WhatsApp →
                </a>
              )}
            </article>
          ))}
        </div>
      </section>

      <GalleryLightbox
        site={site}
        gallery={gallery}
        fullscreen={content.objetivo === "portfolio"}
      />
      <ModulesBlock site={site} content={content} primary={primary} />
      <TestimonialsFaq
        content={content}
        primary={primary}
        secondary={secondary}
      />

      <footer className="border-t border-stone-200 px-4 py-12 text-center">
        <p className="font-[family-name:var(--font-editorial-display)] text-xl">
          {site.nome_empresa}
        </p>
        <p className="mt-2 text-sm text-stone-500">
          {site.cidade} · {site.dominio}
        </p>
      </footer>

      <FloatingWhatsApp site={site} message={content.ctaTexto} />
    </div>
  );
}
