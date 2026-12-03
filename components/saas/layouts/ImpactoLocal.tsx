"use client";

import { Clock3, MapPin, MessageCircle, Phone } from "lucide-react";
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

/** Strong header, phone/address/hours, social proof on top */
export function ImpactoLocalLayout({ site, content }: LayoutProps) {
  const primary = content.corPrimaria;
  const secondary = content.corSecundaria;
  const onPrimary = inkOnBackground(primary);
  const logo = site.imagens_urls?.[0];
  const gallery = site.imagens_urls?.slice(1) || [];
  const hero = gallery[0] || logo;
  const city = site.cidade.split(",")[0]?.trim() || site.cidade;

  return (
    <div
      className="min-h-screen bg-[#f1f5f9] text-[#0f172a]"
      style={
        {
          ["--site-primary" as string]: primary,
          ["--font-site-display" as string]: "var(--font-local-display)",
        } as React.CSSProperties
      }
    >
      <UrgencyBar content={content} primary={primary} />

      <div className="bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
          <p className="inline-flex items-center gap-1.5">
            <Phone className="size-3.5" /> WhatsApp rápido · {site.cidade}
          </p>
          <p className="inline-flex items-center gap-1.5 opacity-80">
            <Clock3 className="size-3.5" /> {content.horarioFuncionamento}
          </p>
        </div>
      </div>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-12 rounded-xl object-cover" />
            ) : (
              <div
                className="flex size-12 items-center justify-center rounded-xl text-sm font-bold"
                style={{ background: primary, color: onPrimary }}
              >
                {site.nome_empresa.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-base font-bold">{site.nome_empresa}</p>
              <p className="truncate text-xs text-slate-500">
                <MapPin className="mr-1 inline size-3" />
                {content.enderecoSugestao}
              </p>
            </div>
          </div>
          <a
            href={waLink(site.whatsapp, content.ctaTexto)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow"
            style={{ background: primary, color: onPrimary }}
          >
            <MessageCircle className="size-4" />
            Chamar agora
          </a>
        </div>
      </header>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-3 px-4 py-4 sm:grid-cols-3 sm:px-6">
          {content.depoimentos.slice(0, 3).map((d) => (
            <p
              key={d.nome}
              className="rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs leading-snug text-slate-600"
            >
              “{d.texto.slice(0, 90)}{d.texto.length > 90 ? "…" : ""}” —{" "}
              <strong>{d.nome}</strong>
            </p>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <span
            className="mb-3 inline-flex rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wide"
            style={{ background: primary, color: onPrimary }}
          >
            Referência em {city}
          </span>
          <h1 className="font-[family-name:var(--font-local-display)] text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            {content.headline}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
            {content.subheadline}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={waLink(site.whatsapp, content.ctaTexto)}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl px-6 py-3 text-sm font-bold"
              style={{ background: primary, color: onPrimary }}
            >
              {content.ctaTexto}
            </a>
            <a
              href="#servicos"
              className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold"
            >
              Ver serviços
            </a>
          </div>
        </div>
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero} alt="" className="aspect-[4/3] w-full object-cover" />
          ) : (
            <div
              className="flex aspect-[4/3] items-end p-6 text-white"
              style={{
                background: `linear-gradient(145deg, ${primary}, ${secondary})`,
              }}
            >
              <p className="text-sm font-semibold">
                {site.nome_empresa} · {site.cidade}
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="bg-white py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-[family-name:var(--font-local-display)] text-2xl font-bold">
            Sobre nós
          </h2>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600">
            {content.sobreNos}
          </p>
        </div>
      </section>

      <section id="servicos" className="py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-[family-name:var(--font-local-display)] text-3xl font-bold">
            Serviços
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {content.servicos.map((s) => (
              <article
                key={s.titulo}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h3 className="text-lg font-bold">{s.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {s.descricao}
                </p>
                <a
                  href={waLink(
                    site.whatsapp,
                    `Olá! Quero saber mais sobre "${s.titulo}".`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex rounded-lg px-3 py-2 text-sm font-bold"
                  style={{ background: primary, color: onPrimary }}
                >
                  Solicitar orçamento no WhatsApp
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
      <ModulesBlock site={site} content={content} primary={primary} />
      <TestimonialsFaq
        content={content}
        primary={primary}
        secondary={secondary}
      />

      <footer className="border-t border-slate-200 bg-white px-4 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold">{site.nome_empresa}</p>
            <p className="text-sm text-slate-500">
              {content.enderecoSugestao} · {content.horarioFuncionamento}
            </p>
          </div>
          <a
            href={waLink(site.whatsapp)}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-bold"
            style={{ color: primary }}
          >
            WhatsApp · {site.dominio}
          </a>
        </div>
      </footer>
      <FloatingWhatsApp site={site} message={content.ctaTexto} />
    </div>
  );
}
