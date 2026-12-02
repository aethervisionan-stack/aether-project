"use client";

import {
  Clock3,
  Headphones,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  withContentDefaults,
  type SiteRecord,
} from "@/lib/saas/types";

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function waLink(whatsapp: string, message?: string): string {
  const wa = digitsOnly(whatsapp);
  if (!wa) return "#";
  const phone = wa.startsWith("55") ? wa : `55${wa}`;
  const base = `https://wa.me/${phone}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

const SERVICE_ICONS = [Wrench, Sparkles, ShieldCheck, Zap, Headphones, Star];

export function GeneratedSite({
  site,
  device = "desktop",
}: {
  site: SiteRecord;
  device?: "desktop" | "mobile";
}) {
  const content = useMemo(
    () => withContentDefaults(site.conteudo_json, {
      cidade: site.cidade,
      estilo: site.estilo,
    }),
    [site.conteudo_json, site.cidade, site.estilo],
  );

  const logo = site.imagens_urls?.[0];
  const gallery = site.imagens_urls?.slice(1) || [];
  const heroPhoto = gallery[0] || logo;
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const primary = content.corPrimaria;
  const secondary = content.corSecundaria;
  const dark = site.estilo === "Moderno Escuro";

  const rootStyle = {
    ["--site-primary" as string]: primary,
    ["--site-secondary" as string]: secondary,
  } as React.CSSProperties;

  const cityLabel = site.cidade.split(",")[0]?.trim() || site.cidade;

  return (
    <div
      style={rootStyle}
      className={`agency-site min-h-screen ${
        dark ? "agency-dark bg-[#070b10] text-[#e8eef5]" : "agency-light bg-[#f4f7fa] text-[#0f172a]"
      } ${device === "mobile" ? "agency-mobile-frame" : ""}`}
    >
      <header className="agency-glass sticky top-0 z-40 border-b border-white/10 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt={`Logo ${site.nome_empresa}`}
                className="size-10 rounded-full object-cover ring-2 ring-[var(--site-primary)]/30"
              />
            ) : (
              <div
                className="flex size-10 items-center justify-center rounded-full text-sm font-bold text-white"
                style={{ background: primary }}
              >
                {site.nome_empresa.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{site.nome_empresa}</p>
              <p className={`truncate text-xs ${dark ? "text-white/55" : "text-slate-500"}`}>
                {site.cidade}
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-5 text-sm font-medium md:flex">
            <a href="#sobre" className="opacity-75 transition hover:opacity-100">
              Sobre
            </a>
            <a href="#servicos" className="opacity-75 transition hover:opacity-100">
              Serviços
            </a>
            <a href="#depoimentos" className="opacity-75 transition hover:opacity-100">
              Depoimentos
            </a>
            <a href="#faq" className="opacity-75 transition hover:opacity-100">
              FAQ
            </a>
          </nav>

          <a
            href={waLink(site.whatsapp, `Olá! Vim pelo site ${site.dominio}`)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            style={{ background: primary }}
          >
            <MessageCircle className="size-4" aria-hidden />
            WhatsApp
          </a>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-50" aria-hidden>
          <div
            className="absolute -left-24 top-0 size-80 rounded-full blur-3xl"
            style={{ background: `${primary}55` }}
          />
          <div
            className="absolute -right-20 bottom-0 size-96 rounded-full blur-3xl"
            style={{ background: `${secondary}40` }}
          />
        </div>

        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-16">
          <div>
            <span
              className="mb-4 inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-white"
              style={{ background: primary }}
            >
              Referência em {cityLabel}
            </span>
            <h1 className="font-[family-name:var(--font-vt-display)] text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.25rem]">
              {content.headline}
            </h1>
            <p className={`mt-4 max-w-xl text-base leading-relaxed sm:text-lg ${dark ? "text-white/70" : "text-slate-600"}`}>
              {content.subheadline}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={waLink(site.whatsapp, content.ctaTexto)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex rounded-full px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
                style={{ background: primary }}
              >
                {content.ctaTexto}
              </a>
              <a
                href="#servicos"
                className={`inline-flex rounded-full border px-6 py-3 text-sm font-semibold transition ${
                  dark
                    ? "border-white/20 bg-white/5 text-white hover:bg-white/10"
                    : "border-slate-300 bg-white text-slate-800 hover:border-slate-400"
                }`}
              >
                Ver serviços
              </a>
            </div>
          </div>

          <button
            type="button"
            onClick={() => heroPhoto && setLightbox(heroPhoto)}
            className={`group relative overflow-hidden rounded-[1.75rem] text-left ${
              dark ? "ring-1 ring-white/10" : "shadow-[0_24px_60px_rgba(15,23,42,0.12)]"
            }`}
            disabled={!heroPhoto}
          >
            {heroPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={heroPhoto}
                alt={`${site.nome_empresa} em destaque`}
                className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            ) : (
              <div
                className="flex aspect-[4/3] items-end p-6"
                style={{
                  background: `linear-gradient(145deg, ${primary}, ${secondary})`,
                }}
              >
                <p className="text-sm font-medium text-white/90">
                  {site.nome_empresa} · {site.cidade}
                </p>
              </div>
            )}
          </button>
        </div>
      </section>

      <section className={`${dark ? "bg-white/5" : "bg-white"} border-y ${dark ? "border-white/10" : "border-slate-200/80"}`}>
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6">
          {content.diferenciais.map((item, i) => {
            const Icon = [Zap, ShieldCheck, Headphones][i] || Star;
            return (
              <div key={item} className="flex items-center gap-3">
                <span
                  className="flex size-10 items-center justify-center rounded-2xl text-white"
                  style={{ background: i === 1 ? secondary : primary }}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <p className="text-sm font-semibold leading-snug">{item}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="sobre" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="font-[family-name:var(--font-vt-display)] text-3xl font-semibold tracking-tight">
          Sobre nós
        </h2>
        <p className={`mt-4 max-w-3xl text-base leading-relaxed sm:text-lg ${dark ? "text-white/70" : "text-slate-600"}`}>
          {content.sobreNos}
        </p>
      </section>

      <section
        id="servicos"
        className={`py-14 ${dark ? "bg-black/25" : "bg-slate-100/70"}`}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-[family-name:var(--font-vt-display)] text-3xl font-semibold tracking-tight">
            Serviços
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {content.servicos.map((servico, index) => {
              const Icon = SERVICE_ICONS[index % SERVICE_ICONS.length];
              const msg = `Olá! Quero solicitar orçamento de "${servico.titulo}" com a ${site.nome_empresa}.`;
              return (
                <article
                  key={`${servico.titulo}-${index}`}
                  className={`agency-service group rounded-3xl p-5 transition duration-300 hover:-translate-y-1 ${
                    dark
                      ? "border border-white/10 bg-white/5 hover:border-[var(--site-primary)]/50"
                      : "border border-slate-200 bg-white shadow-sm hover:shadow-lg"
                  }`}
                >
                  <span
                    className="mb-4 inline-flex size-11 items-center justify-center rounded-2xl text-white"
                    style={{ background: primary }}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="text-lg font-semibold">{servico.titulo}</h3>
                  <p className={`mt-2 text-sm leading-relaxed ${dark ? "text-white/65" : "text-slate-600"}`}>
                    {servico.descricao}
                  </p>
                  <a
                    href={waLink(site.whatsapp, msg)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 inline-flex text-sm font-semibold transition group-hover:underline"
                    style={{ color: primary }}
                  >
                    Solicitar orçamento no WhatsApp
                  </a>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {gallery.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="font-[family-name:var(--font-vt-display)] text-3xl font-semibold tracking-tight">
            Galeria
          </h2>
          <div className="mt-8 grid auto-rows-[140px] grid-cols-2 gap-3 md:auto-rows-[180px] md:grid-cols-4">
            {gallery.map((url, i) => (
              <button
                key={`${url}-${i}`}
                type="button"
                onClick={() => setLightbox(url)}
                className={`overflow-hidden rounded-2xl ${
                  i === 0 ? "md:col-span-2 md:row-span-2" : "md:col-span-2"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Foto de ${site.nome_empresa}`}
                  className="size-full object-cover transition duration-500 hover:scale-[1.03]"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      <section id="depoimentos" className={`py-14 ${dark ? "bg-white/5" : "bg-white"}`}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-[family-name:var(--font-vt-display)] text-3xl font-semibold tracking-tight">
            Quem já confiou
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {content.depoimentos.map((dep) => (
              <blockquote
                key={`${dep.nome}-${dep.cargo}`}
                className={`rounded-3xl p-5 ${
                  dark
                    ? "border border-white/10 bg-black/20"
                    : "border border-slate-200 bg-slate-50"
                }`}
              >
                <div className="mb-3 flex gap-1" style={{ color: secondary }}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="size-3.5 fill-current" aria-hidden />
                  ))}
                </div>
                <p className={`text-sm leading-relaxed ${dark ? "text-white/75" : "text-slate-700"}`}>
                  “{dep.texto}”
                </p>
                <footer className="mt-4">
                  <p className="text-sm font-semibold">{dep.nome}</p>
                  <p className={`text-xs ${dark ? "text-white/50" : "text-slate-500"}`}>
                    {dep.cargo}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <h2 className="font-[family-name:var(--font-vt-display)] text-3xl font-semibold tracking-tight">
          Perguntas frequentes
        </h2>
        <div className="mt-8 space-y-3">
          {content.faq.map((item, index) => {
            const open = openFaq === index;
            return (
              <div
                key={`${item.pergunta}-${index}`}
                className={`overflow-hidden rounded-2xl border ${
                  dark ? "border-white/10 bg-white/5" : "border-slate-200 bg-white"
                }`}
              >
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left text-sm font-semibold"
                  onClick={() => setOpenFaq(open ? null : index)}
                  aria-expanded={open}
                >
                  {item.pergunta}
                  <span
                    className={`text-lg transition ${open ? "rotate-45" : ""}`}
                    style={{ color: primary }}
                  >
                    +
                  </span>
                </button>
                {open && (
                  <p className={`border-t px-4 py-3 text-sm leading-relaxed ${
                    dark
                      ? "border-white/10 text-white/65"
                      : "border-slate-100 text-slate-600"
                  }`}
                  >
                    {item.resposta}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <footer className={`border-t px-4 py-12 ${dark ? "border-white/10" : "border-slate-200"}`}>
        <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-[1.2fr_1fr_1fr] sm:px-2">
          <div>
            <p className="text-lg font-semibold">{site.nome_empresa}</p>
            <p className={`mt-2 flex items-start gap-2 text-sm ${dark ? "text-white/60" : "text-slate-600"}`}>
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
              Atendimento em {site.cidade}
            </p>
            <p className={`mt-2 flex items-start gap-2 text-sm ${dark ? "text-white/60" : "text-slate-600"}`}>
              <Clock3 className="mt-0.5 size-4 shrink-0" aria-hidden />
              Seg–Sáb · 08h às 18h
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Contato</p>
            <a
              href={waLink(site.whatsapp)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-2 text-sm font-medium"
              style={{ color: primary }}
            >
              <MessageCircle className="size-4" aria-hidden />
              WhatsApp
            </a>
            <p className={`mt-2 text-sm ${dark ? "text-white/55" : "text-slate-500"}`}>
              {site.dominio}
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Créditos</p>
            <p className={`mt-2 text-sm ${dark ? "text-white/55" : "text-slate-500"}`}>
              Site gerado por Vitrine · presença digital para negócios locais
            </p>
          </div>
        </div>
      </footer>

      <a
        href={waLink(site.whatsapp, `Olá! Vim pelo site ${site.dominio}`)}
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-black/20 transition hover:scale-[1.03]"
        aria-label="Falar no WhatsApp"
      >
        <MessageCircle className="size-5" aria-hidden />
        WhatsApp
      </a>

      {lightbox && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white"
            onClick={() => setLightbox(null)}
            aria-label="Fechar"
          >
            <X className="size-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox}
            alt="Foto ampliada"
            className="max-h-[85vh] max-w-full rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
