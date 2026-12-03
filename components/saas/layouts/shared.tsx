"use client";

import {
  Calculator,
  Clock3,
  MapPin,
  MessageCircle,
  Star,
  X,
} from "lucide-react";
import { useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";
import { inkOnBackground } from "@/lib/saas/personalization";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function waLink(whatsapp: string, message?: string): string {
  const wa = digitsOnly(String(whatsapp || ""));
  if (!wa) return "#";
  const phone = wa.startsWith("55") ? wa : `55${wa}`;
  const base = `https://wa.me/${phone}`;
  const text = typeof message === "string" ? message.trim() : "";
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}

export type LayoutProps = {
  site: SiteRecord;
  content: ConteudoSite;
  device?: "desktop" | "mobile";
};

export function UrgencyBar({
  content,
  primary,
}: {
  content: ConteudoSite;
  primary: string;
}) {
  if (!content.modulos.includes("urgencia")) return null;
  return (
    <div
      className="px-4 py-2 text-center text-xs font-semibold sm:text-sm"
      style={{ background: primary, color: inkOnBackground(primary) }}
    >
      {content.urgenciaTexto}
    </div>
  );
}

export function ModulesBlock({
  site,
  content,
  primary,
  dark,
}: {
  site: SiteRecord;
  content: ConteudoSite;
  primary: string;
  dark?: boolean;
}) {
  const [calcChoice, setCalcChoice] = useState(0);
  const muted = dark ? "text-white/65" : "text-slate-600";
  const card = dark
    ? "border border-white/10 bg-white/5"
    : "border border-slate-200 bg-white";

  return (
    <>
      {/* Catalog strip never on exclusive Site mode; Loja uses TransactionPanel alone */}
      {content.modoPrincipal !== "site" &&
        content.modoPrincipal !== "loja" &&
        content.objetivo === "catalogo" &&
        !content.recursosVendas.includes("loja") &&
        content.catalogo.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="font-[family-name:var(--font-site-display)] text-3xl font-semibold tracking-tight">
            Catálogo / Cardápio
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {content.catalogo.map((item) => (
              <article
                key={item.id || item.nome}
                className={`overflow-hidden rounded-3xl ${card}`}
              >
                {item.imagemUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imagemUrl}
                    alt={item.nome}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : null /* exclusive modes use MediaPlaceholder in TransactionPanel */}
                <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-semibold">{item.nome}</h3>
                  {item.destaque && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                      style={{
                        background: primary,
                        color: inkOnBackground(primary),
                      }}
                    >
                      Destaque
                    </span>
                  )}
                </div>
                {item.descricao && (
                  <p className={`mt-2 text-sm ${muted}`}>{item.descricao}</p>
                )}
                <p className="mt-3 text-base font-bold" style={{ color: primary }}>
                  {formatBRL(item.preco)}
                </p>
                <a
                  href={waLink(
                    site.whatsapp,
                    `Quero pedir: ${item.nome} (${formatBRL(item.preco)})`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex rounded-full px-4 py-2 text-sm font-bold"
                  style={{
                    background: primary,
                    color: inkOnBackground(primary),
                  }}
                >
                  Pedir no WhatsApp
                </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {content.objetivo === "agendamento" && (
        <section className={`py-14 ${dark ? "bg-white/5" : "bg-slate-100/80"}`}>
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 className="font-[family-name:var(--font-site-display)] text-3xl font-semibold tracking-tight">
              Agende seu horário
            </h2>
            <p className={`mt-3 text-sm ${muted}`}>
              Escolha um período e confirme pelo WhatsApp — resposta rápida.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {["Manhã", "Tarde", "Noite"].map((slot) => (
                <a
                  key={slot}
                  href={waLink(
                    site.whatsapp,
                    `Quero agendar um horário no período da ${slot.toLowerCase()}.`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className={`rounded-2xl px-4 py-5 text-center text-sm font-semibold transition hover:-translate-y-0.5 ${card}`}
                >
                  {slot}
                  <span className="mt-1 block text-xs font-normal opacity-70">
                    {content.horarioFuncionamento}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {content.objetivo === "portfolio" && (
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="font-[family-name:var(--font-site-display)] text-3xl font-semibold tracking-tight">
            Números de autoridade
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {content.numerosAutoridade.map((n) => (
              <div key={n.label} className={`rounded-3xl p-6 text-center ${card}`}>
                <p className="text-3xl font-bold" style={{ color: primary }}>
                  {n.valor}
                </p>
                <p className={`mt-2 text-sm ${muted}`}>{n.label}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {content.modulos.includes("como_funciona") && (
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="font-[family-name:var(--font-site-display)] text-3xl font-semibold tracking-tight">
            Como funciona
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {content.comoFunciona.map((passo, i) => (
              <div key={passo.titulo} className={`rounded-3xl p-5 ${card}`}>
                <span
                  className="mb-3 inline-flex size-8 items-center justify-center rounded-full text-sm font-bold"
                  style={{
                    background: primary,
                    color: inkOnBackground(primary),
                  }}
                >
                  {i + 1}
                </span>
                <h3 className="text-base font-semibold">{passo.titulo}</h3>
                <p className={`mt-2 text-sm ${muted}`}>{passo.descricao}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {content.modulos.includes("planos") && (
        <section className={`py-14 ${dark ? "bg-black/20" : "bg-slate-50"}`}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="font-[family-name:var(--font-site-display)] text-3xl font-semibold tracking-tight">
              Planos e pacotes
            </h2>
            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {content.planos.map((plano) => (
                <article
                  key={plano.nome}
                  className={`rounded-3xl p-5 ${card}`}
                  style={
                    plano.destaque
                      ? { boxShadow: `0 0 0 2px ${primary}` }
                      : undefined
                  }
                >
                  <h3 className="text-lg font-semibold">{plano.nome}</h3>
                  <p className="mt-2 text-2xl font-bold" style={{ color: primary }}>
                    {plano.preco}
                  </p>
                  <ul className={`mt-4 space-y-2 text-sm ${muted}`}>
                    {plano.itens.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                  <a
                    href={waLink(
                      site.whatsapp,
                      `Quero o plano ${plano.nome} (${plano.preco})`,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 inline-flex rounded-full px-4 py-2 text-sm font-bold"
                    style={{
                      background: primary,
                      color: inkOnBackground(primary),
                    }}
                  >
                    Escolher no WhatsApp
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {content.modulos.includes("calculadora") && (
        <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <div className={`rounded-3xl p-6 ${card}`}>
            <div className="mb-4 flex items-center gap-2">
              <Calculator className="size-5" style={{ color: primary }} />
              <h2 className="text-xl font-semibold">{content.calculadora.titulo}</h2>
            </div>
            <div className="space-y-2">
              {content.calculadora.opcoes.map((op, i) => (
                <button
                  key={op.label}
                  type="button"
                  onClick={() => setCalcChoice(i)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm transition ${
                    calcChoice === i
                      ? "border-transparent"
                      : dark
                        ? "border-white/10"
                        : "border-slate-200"
                  }`}
                  style={
                    calcChoice === i
                      ? {
                          background: primary,
                          color: inkOnBackground(primary),
                        }
                      : undefined
                  }
                >
                  <span className="font-semibold">{op.label}</span>
                  <span>{op.valorBase}</span>
                </button>
              ))}
            </div>
            <a
              href={waLink(
                site.whatsapp,
                `Simulação: ${content.calculadora.opcoes[calcChoice]?.label} — ${content.calculadora.opcoes[calcChoice]?.valorBase}`,
              )}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex rounded-full px-5 py-3 text-sm font-bold"
              style={{
                background: primary,
                color: inkOnBackground(primary),
              }}
            >
              Pedir orçamento no WhatsApp
            </a>
          </div>
        </section>
      )}

      {content.modulos.includes("localizacao") && (
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className={`grid gap-4 overflow-hidden rounded-3xl md:grid-cols-2 ${card}`}>
            <div className="p-6">
              <h2 className="font-[family-name:var(--font-site-display)] text-2xl font-semibold">
                Onde estamos
              </h2>
              <p className={`mt-4 flex items-start gap-2 text-sm ${muted}`}>
                <MapPin className="mt-0.5 size-4 shrink-0" />
                {content.enderecoSugestao}
              </p>
              <p className={`mt-3 flex items-start gap-2 text-sm ${muted}`}>
                <Clock3 className="mt-0.5 size-4 shrink-0" />
                {content.horarioFuncionamento}
              </p>
            </div>
            <div
              className="min-h-[180px] p-6 text-sm font-medium text-white/90"
              style={{
                background: `linear-gradient(135deg, ${primary}, ${content.corSecundaria})`,
              }}
            >
              <p className="text-xs uppercase tracking-[0.16em] opacity-80">
                Mapa visual
              </p>
              <p className="mt-6 text-lg font-semibold">{site.cidade}</p>
              <p className="mt-2 opacity-80">Atendimento local · região metropolitana</p>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

export function TestimonialsFaq({
  content,
  primary,
  secondary,
  dark,
}: {
  content: ConteudoSite;
  primary: string;
  secondary: string;
  dark?: boolean;
}) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const muted = dark ? "text-white/65" : "text-slate-600";
  const card = dark
    ? "border border-white/10 bg-white/5"
    : "border border-slate-200 bg-white";

  return (
    <>
      <section className={`py-14 ${dark ? "bg-white/5" : "bg-white"}`}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-[family-name:var(--font-site-display)] text-3xl font-semibold tracking-tight">
            Quem já confiou
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {content.depoimentos.map((dep) => (
              <blockquote key={`${dep.nome}-${dep.cargo}`} className={`rounded-3xl p-5 ${card}`}>
                <div className="mb-3 flex gap-1" style={{ color: secondary }}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="size-3.5 fill-current" />
                  ))}
                </div>
                <p className={`text-sm leading-relaxed ${muted}`}>“{dep.texto}”</p>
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

      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <h2 className="font-[family-name:var(--font-site-display)] text-3xl font-semibold tracking-tight">
          Perguntas frequentes
        </h2>
        <div className="mt-8 space-y-3">
          {content.faq.map((item, index) => {
            const open = openFaq === index;
            return (
              <div key={`${item.pergunta}-${index}`} className={`overflow-hidden rounded-2xl ${card}`}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left text-sm font-semibold"
                  onClick={() => setOpenFaq(open ? null : index)}
                >
                  {item.pergunta}
                  <span className={`text-lg transition ${open ? "rotate-45" : ""}`} style={{ color: primary }}>
                    +
                  </span>
                </button>
                {open && (
                  <p className={`border-t px-4 py-3 text-sm leading-relaxed ${muted} ${dark ? "border-white/10" : "border-slate-100"}`}>
                    {item.resposta}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

export function GalleryLightbox({
  site,
  gallery,
  fullscreen,
}: {
  site: SiteRecord;
  gallery: string[];
  fullscreen?: boolean;
}) {
  const [lightbox, setLightbox] = useState<string | null>(null);
  if (!gallery.length) return null;

  return (
    <>
      <section className={`mx-auto px-4 py-14 sm:px-6 ${fullscreen ? "max-w-7xl" : "max-w-6xl"}`}>
        <h2 className="font-[family-name:var(--font-site-display)] text-3xl font-semibold tracking-tight">
          Galeria
        </h2>
        <div
          className={`mt-8 grid gap-3 ${
            fullscreen
              ? "grid-cols-1 md:grid-cols-2"
              : "auto-rows-[140px] grid-cols-2 md:auto-rows-[180px] md:grid-cols-4"
          }`}
        >
          {gallery.map((url, i) => (
            <button
              key={`${url}-${i}`}
              type="button"
              onClick={() => setLightbox(url)}
              className={`overflow-hidden rounded-2xl ${
                !fullscreen && i === 0 ? "md:col-span-2 md:row-span-2" : ""
              } ${fullscreen ? "min-h-[240px]" : ""}`}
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
    </>
  );
}

export function FloatingWhatsApp({
  site,
  message,
}: {
  site: SiteRecord;
  message?: string;
}) {
  return (
    <a
      href={waLink(site.whatsapp, message || `Olá! Vim pelo site ${site.dominio}`)}
      target="_blank"
      rel="noreferrer"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-black/20 transition hover:scale-[1.03]"
      aria-label="Falar no WhatsApp"
    >
      <MessageCircle className="size-5" aria-hidden />
      WhatsApp
    </a>
  );
}
