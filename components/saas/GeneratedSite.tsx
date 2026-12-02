"use client";

import { MessageCircle, Star } from "lucide-react";
import type { SiteRecord } from "@/lib/saas/types";

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function GeneratedSite({ site }: { site: SiteRecord }) {
  const content = site.conteudo_json;
  const logo = site.imagens_urls?.[0];
  const gallery = site.imagens_urls?.slice(1) || [];
  const theme = themeFor(site.estilo);
  const wa = digitsOnly(site.whatsapp);
  const waHref = wa
    ? `https://wa.me/${wa.startsWith("55") ? wa : `55${wa}`}`
    : "#";

  return (
    <div className={`min-h-screen ${theme.root}`}>
      <header className={`border-b ${theme.headerBorder}`}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt={`Logo ${site.nome_empresa}`}
                className="size-11 rounded-full object-cover ring-2 ring-current/10"
              />
            ) : (
              <div
                className={`flex size-11 items-center justify-center rounded-full text-sm font-bold ${theme.logoFallback}`}
              >
                {site.nome_empresa.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <p className={`text-sm font-semibold ${theme.brand}`}>{site.nome_empresa}</p>
              <p className={`text-xs ${theme.muted}`}>{site.cidade}</p>
            </div>
          </div>
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className={`hidden rounded-full px-4 py-2 text-sm font-semibold sm:inline-flex ${theme.headerCta}`}
          >
            WhatsApp
          </a>
        </div>
      </header>

      <section className={`relative overflow-hidden ${theme.hero}`}>
        <div className="absolute inset-0 opacity-40" aria-hidden>
          <div className={`absolute -left-20 top-0 size-72 rounded-full blur-3xl ${theme.blobA}`} />
          <div className={`absolute -right-16 bottom-0 size-80 rounded-full blur-3xl ${theme.blobB}`} />
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-20">
          <div>
            <p className={`mb-3 text-xs font-semibold uppercase tracking-[0.18em] ${theme.eyebrow}`}>
              {site.dominio}
            </p>
            <h1 className={`max-w-xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl ${theme.headline}`}>
              {content.headline}
            </h1>
            <p className={`mt-4 max-w-lg text-base leading-relaxed sm:text-lg ${theme.sub}`}>
              {content.subheadline}
            </p>
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className={`mt-8 inline-flex rounded-full px-6 py-3 text-sm font-bold ${theme.cta}`}
            >
              {content.ctaTexto}
            </a>
          </div>

          {gallery[0] ? (
            <div className={`overflow-hidden rounded-[1.75rem] ${theme.heroMedia}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={gallery[0]}
                alt={`${site.nome_empresa} em destaque`}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          ) : (
            <div className={`flex aspect-[4/3] items-end rounded-[1.75rem] p-6 ${theme.heroMedia}`}>
              <p className={`text-sm font-medium ${theme.muted}`}>
                {site.nome_empresa} · {site.cidade}
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className={`text-2xl font-semibold tracking-tight sm:text-3xl ${theme.sectionTitle}`}>
          Sobre nós
        </h2>
        <p className={`mt-4 max-w-3xl text-base leading-relaxed sm:text-lg ${theme.body}`}>
          {content.sobreNos}
        </p>
      </section>

      <section className={`py-14 ${theme.servicesBand}`}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className={`text-2xl font-semibold tracking-tight sm:text-3xl ${theme.sectionTitle}`}>
            Serviços
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {content.servicos.map((servico) => (
              <article
                key={servico.titulo}
                className={`rounded-2xl p-5 ${theme.card}`}
              >
                <h3 className={`text-lg font-semibold ${theme.cardTitle}`}>
                  {servico.titulo}
                </h3>
                <p className={`mt-2 text-sm leading-relaxed ${theme.cardBody}`}>
                  {servico.descricao}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {gallery.length > 1 && (
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className={`text-2xl font-semibold tracking-tight sm:text-3xl ${theme.sectionTitle}`}>
            Galeria
          </h2>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
            {gallery.slice(1).map((url) => (
              <div key={url} className={`overflow-hidden rounded-2xl ${theme.galleryFrame}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Foto de ${site.nome_empresa}`}
                  className="aspect-square w-full object-cover"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className={`text-2xl font-semibold tracking-tight sm:text-3xl ${theme.sectionTitle}`}>
          Diferenciais
        </h2>
        <ul className="mt-8 grid gap-3 sm:grid-cols-3">
          {content.diferenciais.map((item) => (
            <li
              key={item}
              className={`flex items-start gap-3 rounded-2xl p-4 ${theme.diffCard}`}
            >
              <Star className={`mt-0.5 size-4 shrink-0 ${theme.diffIcon}`} aria-hidden />
              <span className={`text-sm font-medium leading-relaxed ${theme.diffText}`}>
                {item}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className={`border-t px-4 py-10 text-center ${theme.footer}`}>
        <p className={`text-sm font-semibold ${theme.brand}`}>{site.nome_empresa}</p>
        <p className={`mt-1 text-xs ${theme.muted}`}>
          {site.cidade} · {site.dominio}
        </p>
      </footer>

      <a
        href={waHref}
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-black/20 transition hover:scale-[1.03]"
        aria-label="Falar no WhatsApp"
      >
        <MessageCircle className="size-5" aria-hidden />
        WhatsApp
      </a>
    </div>
  );
}

function themeFor(estilo: SiteRecord["estilo"]) {
  if (estilo === "Moderno Escuro") {
    return {
      root: "bg-[#07110f] text-[#e7f3ef]",
      headerBorder: "border-white/10",
      brand: "text-[#e7f3ef]",
      muted: "text-white/55",
      logoFallback: "bg-emerald-400/20 text-emerald-200",
      headerCta: "bg-white/10 text-white hover:bg-white/15",
      hero: "bg-[linear-gradient(160deg,#0b1a17_0%,#10241f_45%,#0a1412_100%)]",
      blobA: "bg-emerald-400/30",
      blobB: "bg-amber-300/20",
      eyebrow: "text-emerald-300/80",
      headline: "font-[family-name:var(--font-vt-display)] text-white",
      sub: "text-white/70",
      cta: "bg-[linear-gradient(120deg,#7dffc8,#ffe08a)] text-[#06221f]",
      heroMedia: "bg-white/5 ring-1 ring-white/10",
      sectionTitle: "font-[family-name:var(--font-vt-display)] text-white",
      body: "text-white/70",
      servicesBand: "bg-black/25",
      card: "border border-white/10 bg-white/5",
      cardTitle: "text-white",
      cardBody: "text-white/65",
      galleryFrame: "ring-1 ring-white/10",
      diffCard: "border border-white/10 bg-white/[0.04]",
      diffIcon: "text-amber-300",
      diffText: "text-white/80",
      footer: "border-white/10",
    };
  }

  if (estilo === "Acolhedor Local") {
    return {
      root: "bg-[#f3f7f4] text-[#1c2a24]",
      headerBorder: "border-[#d7e4dc]",
      brand: "text-[#1c2a24]",
      muted: "text-[#5d7267]",
      logoFallback: "bg-[#d7efe3] text-[#1f6b4f]",
      headerCta: "bg-[#1f6b4f] text-white hover:brightness-110",
      hero: "bg-[linear-gradient(180deg,#e8f3ec_0%,#f3f7f4_70%)]",
      blobA: "bg-[#9fd8b8]/40",
      blobB: "bg-[#f0c987]/35",
      eyebrow: "text-[#2f7a5c]",
      headline: "font-[family-name:var(--font-vt-display)] text-[#16352a]",
      sub: "text-[#42594c]",
      cta: "bg-[#1f6b4f] text-white",
      heroMedia: "bg-white shadow-[0_20px_50px_rgba(28,42,36,0.08)]",
      sectionTitle: "font-[family-name:var(--font-vt-display)] text-[#16352a]",
      body: "text-[#42594c]",
      servicesBand: "bg-[#e7f0ea]",
      card: "bg-white shadow-[0_10px_30px_rgba(28,42,36,0.06)]",
      cardTitle: "text-[#16352a]",
      cardBody: "text-[#52685c]",
      galleryFrame: "shadow-[0_10px_24px_rgba(28,42,36,0.06)]",
      diffCard: "bg-white",
      diffIcon: "text-[#c9892d]",
      diffText: "text-[#2d4338]",
      footer: "border-[#d7e4dc]",
    };
  }

  // Limpo Corporativo
  return {
    root: "bg-[#f5f7f8] text-[#152028]",
    headerBorder: "border-[#d8e0e6]",
    brand: "text-[#152028]",
    muted: "text-[#667988]",
    logoFallback: "bg-[#d9e7f2] text-[#1d4f73]",
    headerCta: "bg-[#1d4f73] text-white hover:brightness-110",
    hero: "bg-[linear-gradient(145deg,#eef4f8_0%,#f7f9fb_55%,#e8eef3_100%)]",
    blobA: "bg-[#8eb8d4]/30",
    blobB: "bg-[#9bc4ae]/25",
    eyebrow: "text-[#1d4f73]",
    headline: "font-[family-name:var(--font-vt-display)] text-[#102433]",
    sub: "text-[#4a5d6c]",
    cta: "bg-[#1d4f73] text-white",
    heroMedia: "bg-white shadow-[0_18px_40px_rgba(21,32,40,0.08)]",
    sectionTitle: "font-[family-name:var(--font-vt-display)] text-[#102433]",
    body: "text-[#4a5d6c]",
    servicesBand: "bg-white",
    card: "border border-[#dce4ea] bg-[#f8fafb]",
    cardTitle: "text-[#102433]",
    cardBody: "text-[#536677]",
    galleryFrame: "border border-[#dce4ea]",
    diffCard: "border border-[#dce4ea] bg-white",
    diffIcon: "text-[#1d4f73]",
    diffText: "text-[#2a3c4a]",
    footer: "border-[#d8e0e6]",
  };
}
