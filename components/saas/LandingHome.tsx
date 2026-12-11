"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Cloud,
  Globe2,
  ImageIcon,
  Lock,
  MessageCircle,
  PenLine,
  Rocket,
  Scale,
  Sparkles,
  Store,
  Wallet,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { VibrantIconBadge } from "@/components/VibrantIconBadge";
import type { VibrantIconTheme } from "@/components/VibrantIconBadge";
import { VitrineLogo } from "@/components/VitrineLogo";
import { HomeBurgerMiniPreview } from "@/components/saas/HomeBurgerMiniPreview";
import { HomeFaq } from "@/components/saas/HomeFaq";
import { HomeLiveDemos } from "@/components/saas/HomeLiveDemos";
import { vt } from "@/components/saas/VitrineShell";

const APP_FEE_PCT = 27;
const MYSTORE_MONTHLY = 70;
const PLANO1_HOJE = 100;
const PLANO2_HOJE = 300;

const FEATURES: {
  title: string;
  body: string;
  icon: LucideIcon;
  theme: VibrantIconTheme;
}[] = [
  {
    title: "Pix direto na sua conta",
    body: "Cliente paga e o dinheiro cai no seu Pix — sem app intermediário comendo a margem.",
    icon: Wallet,
    theme: "emerald",
  },
  {
    title: "Agenda automática para serviços",
    body: "Salão, manicure, barbearia, estética e pet: cliente escolhe horário e confirma no WhatsApp.",
    icon: CalendarDays,
    theme: "violet",
  },
  {
    title: "Fotos com IA Vision",
    body: "Envie a foto do prato ou do procedimento — a IA nomeia, descreve e deixa a vitrine irresistível.",
    icon: Sparkles,
    theme: "sky",
  },
  {
    title: "Fundos em motion 4K",
    body: "Sua loja respira com vídeos e atmosferas reais — não parece template genérico.",
    icon: ImageIcon,
    theme: "amber",
  },
  {
    title: ".com.br no Google",
    body: "Domínio próprio e sua loja aparecendo nas buscas do Google da sua cidade — o cliente te acha antes do concorrente no app.",
    icon: Globe2,
    theme: "rose",
  },
  {
    title: "Pedidos e reservas no WhatsApp",
    body: "Tudo fecha onde você já atende — ticket limpo, confirmação rápida, zero comissão por pedido.",
    icon: MessageCircle,
    theme: "zinc",
  },
];

const STEPS: {
  n: string;
  title: string;
  body: string;
  icon: LucideIcon;
  theme: VibrantIconTheme;
}[] = [
  {
    n: "1",
    title: "Diga o nome do negócio",
    body: "Nicho e cidade. Menos de um minuto — sem briefing eterno.",
    icon: PenLine,
    theme: "sky",
  },
  {
    n: "2",
    title: "A IA monta a vitrine",
    body: "Cardápio ou tabela de serviços HD, cores e layout prontos para editar no celular.",
    icon: Sparkles,
    theme: "violet",
  },
  {
    n: "3",
    title: "Primeira venda ou agenda",
    body: "Ative WhatsApp + Pix. Em minutos o cliente já pede ou marca horário com você.",
    icon: Rocket,
    theme: "emerald",
  },
];

const INFRA: {
  label: string;
  body: string;
  icon: LucideIcon;
  theme: VibrantIconTheme;
}[] = [
  {
    label: "Stripe",
    body: "Pagamentos e Connect",
    icon: Wallet,
    theme: "violet",
  },
  {
    label: "Gemini",
    body: "IA Vision & copy",
    icon: Sparkles,
    theme: "sky",
  },
  {
    label: "Edge",
    body: "CDN global",
    icon: Cloud,
    theme: "emerald",
  },
  {
    label: "SSL",
    body: "HTTPS em toda loja",
    icon: Lock,
    theme: "zinc",
  },
];

const COMPARE_ROWS = [
  {
    label: "Comissão por pedido",
    apps: `~${APP_FEE_PCT}% do faturamento`,
    myn: "0%",
  },
  {
    label: "Cliente e dados",
    apps: "Ficam no app",
    myn: "Seus — WhatsApp e site",
  },
  {
    label: "Marca na vitrine",
    apps: "Dilui no feed do app",
    myn: "Sua marca, domínio e SEO",
  },
  {
    label: "Recebimento",
    apps: "Repasse com taxa",
    myn: "Pix direto na sua conta",
  },
  {
    label: "Custo mensal",
    apps: "Sobe com o volume",
    myn: `R$ ${MYSTORE_MONTHLY}/mês após 30 dias`,
  },
] as const;

function scrollToCriar() {
  const el = document.getElementById("criar");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Full-bleed gastronomic slow-motion loop (HTTP 200 video/mp4). */
const HERO_LIVE_VIDEO =
  "https://assets.mixkit.co/videos/47159/47159-720.mp4";
/** Matched 4K still (Unsplash w=2560) used as video poster. */
const HERO_LIVE_POSTER =
  "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=2560&q=92&fm=jpg";

const HERO_METRICS = [
  { label: "0% comissão", hint: "por pedido" },
  { label: "Pix direto", hint: "na sua conta" },
  { label: "Agenda IA", hint: "automática" },
  { label: "Setup rápido", hint: "em minutos" },
] as const;

/** Client landing — prices only in the final Home “Monte em minutos” section. */
export function LandingHome() {
  return (
    <>
      {/* 2 · Hero — cinematic full-bleed 4K */}
      <section className="relative isolate min-h-[88vh] overflow-hidden border-b border-zinc-900/80">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={HERO_LIVE_POSTER}
            className="absolute inset-0 h-full w-full scale-105 object-cover"
          >
            <source src={HERO_LIVE_VIDEO} type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/60 to-zinc-950/95" />
        </div>

        <div
          className={`${vt.container} grid min-h-[88vh] items-center gap-12 py-16 sm:gap-14 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:py-24`}
        >
          <div className="min-w-0">
            <span className={`${vt.glassBadgeDark} group`}>
              <VibrantIconBadge icon={Zap} theme="amber" size="xs" />
              Prévia ao vivo · foto 4K
            </span>
            <h1 className="mt-5 text-[2rem] font-semibold tracking-tight text-white sm:text-[2.75rem] sm:leading-[1.12]">
              Pare de perder cerca de 1/3 do faturamento para os apps
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/70 sm:text-[16px]">
              Tenha um site e uma agenda que impressionam na hora. Pedidos e
              reservas no WhatsApp, Pix direto na sua conta — a marca MYN
              trabalha para você com uma proposta que vai fazer você faturar
              mais fora dos apps, vamos fazer seu lucro crescer.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToCriar}
                className={`group ${vt.btnBlackGlassPulse}`}
              >
                Criar minha loja
                <VibrantIconBadge icon={ArrowRight} theme="emerald" size="xs" />
              </button>
              <Link
                href="/demo/hamburgueria"
                className={`group ${vt.btnBlackGlassGhost}`}
              >
                Ver prévia
                <VibrantIconBadge icon={Store} theme="sky" size="xs" />
              </Link>
            </div>

            <p className="mt-6 text-[13px] font-medium tracking-tight text-white/65">
              Garantia de 30 dias · sem comissão por pedido · suporte humano no
              WhatsApp.
            </p>

            <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              {HERO_METRICS.map((item) => (
                <li
                  key={item.label}
                  className="rounded-2xl border border-white/12 bg-black/35 px-3.5 py-3 shadow-[0_1px_0_rgba(255,255,255,0.06)_inset] backdrop-blur-md"
                >
                  <p className="text-[13px] font-semibold tracking-tight text-white">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/50">{item.hint}</p>
                </li>
              ))}
            </ul>
          </div>

          <HomeBurgerMiniPreview />
        </div>
      </section>

      {/* 2b · Infra strip */}
      <section
        aria-label="Infraestrutura"
        className="border-b border-zinc-200/60 bg-white/70 backdrop-blur-sm"
      >
        <div className={`${vt.container} py-8 sm:py-10`}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {INFRA.map((item) => (
              <li
                key={item.label}
                className="group flex items-center gap-3 rounded-2xl border border-zinc-200/70 bg-zinc-50/70 px-4 py-3.5 shadow-[0_1px_0_rgba(255,255,255,0.75)_inset] backdrop-blur-md transition duration-200 hover:border-zinc-300/80 hover:bg-white/90"
              >
                <VibrantIconBadge
                  icon={item.icon}
                  theme={item.theme}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold tracking-tight text-zinc-900">
                    {item.label}
                  </p>
                  <p className="truncate text-[12px] text-zinc-500">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3 · Features */}
      <section className="border-b border-zinc-200/70 bg-white">
        <div className={`${vt.container} py-20 sm:py-28`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={vt.glassBadge}>Por que MYN</span>
            <h2 className="mt-4 text-[1.45rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.75rem]">
              Tudo que o app promete — sem entregar sua margem
            </h2>
          </div>
          <ul className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li
                key={f.title}
                className="group flex h-full flex-col rounded-2xl border border-zinc-200/70 bg-[#FAFAFA]/90 p-6 shadow-[0_2px_24px_rgba(24,24,27,0.03)] backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300/80 hover:shadow-[0_16px_40px_-16px_rgba(24,24,27,0.16)]"
              >
                <VibrantIconBadge icon={f.icon} theme={f.theme} />
                <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-zinc-900">
                  {f.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-500">
                  {f.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4 · Steps */}
      <section className="border-b border-zinc-200/70 bg-[#FAFAFA]">
        <div className={`${vt.container} py-20 sm:py-28`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={vt.glassBadge}>Como funciona</span>
            <h2 className="mt-4 text-[1.45rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.75rem]">
              Do zero à primeira venda ou agenda — em minutos
            </h2>
          </div>
          <ol className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <li
                key={s.n}
                className="group relative flex h-full flex-col rounded-2xl border border-zinc-200/70 bg-white/90 p-7 shadow-[0_2px_24px_rgba(24,24,27,0.03)] backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300/80 hover:shadow-[0_16px_40px_-16px_rgba(24,24,27,0.14)]"
              >
                <div className="flex items-center gap-3">
                  <VibrantIconBadge icon={s.icon} theme={s.theme} />
                  <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                    Passo {s.n}
                  </span>
                </div>
                <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-zinc-900">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-500">
                  {s.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 5 · Niche demos */}
      <HomeLiveDemos />

      {/* 6 · Comparativo table */}
      <section
        aria-label="Comparativo Apps versus MYN"
        className="border-b border-zinc-200/70 bg-[#F3F4F6]/80"
      >
        <div className={`${vt.container} py-20 sm:py-28`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={`${vt.glassBadge} group mx-auto`}>
              <VibrantIconBadge icon={Scale} theme="amber" size="xs" />
              Comparativo
            </span>
            <h2 className="mt-4 text-[1.45rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.75rem]">
              Apps comem cerca de 1/3 · MYN fica do seu lado
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[14px] leading-relaxed text-zinc-500">
              Nos apps a comissão sobe com cada pedido. No MYN você fica
              com 100% das vendas — e só vê valores na hora de escolher o plano.
            </p>
          </div>

          <div className={`${vt.tableWrap} mx-auto mt-12 max-w-4xl`}>
            <table className="w-full min-w-[32rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-200/80 bg-zinc-50/80">
                  <th className="px-5 py-4 text-[12px] font-medium uppercase tracking-[0.08em] text-zinc-400 sm:px-6">
                    Critério
                  </th>
                  <th className="px-5 py-4 text-[13px] font-semibold tracking-tight text-zinc-600 sm:px-6">
                    Apps (iFood / 99Food)
                  </th>
                  <th className="px-5 py-4 text-[13px] font-semibold tracking-tight text-zinc-950 sm:px-6">
                    <span className="group inline-flex items-center gap-2">
                      <VibrantIconBadge
                        icon={Store}
                        theme="emerald"
                        size="sm"
                      />
                      <VitrineLogo size="sm" href={false} />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => (
                  <tr
                    key={row.label}
                    className="border-b border-zinc-100 last:border-0"
                  >
                    <th
                      scope="row"
                      className="px-5 py-4 text-[13px] font-medium tracking-tight text-zinc-700 sm:px-6"
                    >
                      {row.label}
                    </th>
                    <td className="px-5 py-4 text-[13px] text-zinc-500 sm:px-6">
                      {row.apps}
                    </td>
                    <td className="px-5 py-4 text-[13px] font-semibold tracking-tight text-zinc-900 sm:px-6">
                      {row.myn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 7 · FAQ — above pricing, no plan prices */}
      <HomeFaq />

      {/* 8 · Monte em minutos — ÚNICOS preços de ativação */}
      <main id="criar" className={`${vt.main} scroll-mt-24 py-20 sm:py-28`}>
        <div>
          <span className={vt.glassBadge}>Planos</span>
          <h2 className={`mt-4 ${vt.title}`}>Escolha o plano e monte em minutos</h2>
          <p className={`mt-3 max-w-2xl ${vt.subtitle}`}>
            Aqui entram os valores. Ative a loja ou a agenda, publique e comece
            a vender — a IA monta tudo a partir do nome do negócio.
          </p>
        </div>

        <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-3">
          <article className="group flex h-full flex-col rounded-2xl border border-zinc-200/80 bg-white/90 p-6 shadow-[0_2px_24px_rgba(24,24,27,0.04)] backdrop-blur-sm sm:p-8">
            <VibrantIconBadge icon={Store} theme="zinc" />
            <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
              Plano 1
            </p>
            <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-zinc-900">
              Endereço gratuito da sua loja (mynewstore.com.br)
            </h3>
            <p className="mt-3 text-[2rem] font-semibold tabular-nums tracking-tight text-zinc-900">
              R$&nbsp;{PLANO1_HOJE}
              <span className="ml-1 text-[14px] font-medium text-zinc-500">
                hoje
              </span>
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-zinc-500">
              R$&nbsp;{PLANO1_HOJE} de ativação · depois R$&nbsp;
              {MYSTORE_MONTHLY}/mês após 30 dias de carência.
            </p>
            <p className="mt-3 inline-flex w-fit items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[13px] font-semibold text-emerald-800 backdrop-blur-sm">
              +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
            </p>
            <ul className="mt-4 space-y-2 text-[13px] text-zinc-600">
              {(
                [
                  {
                    text: "Entrega própria com taxa fixa e retirada na loja (Entregas automáticas 99 e Uber Direct em breve)",
                    highlight: true,
                  },
                  {
                    text: "Plano Inteligente de Migração (Apps → Site Próprio) incluso",
                    highlight: true,
                  },
                  {
                    text: "IA que cria nome e legenda automática ao enviar suas fotos",
                    highlight: false,
                  },
                  {
                    text: "Sua loja aparecendo nas buscas do Google da sua cidade (Grátis)",
                    highlight: false,
                  },
                  {
                    text: `Hospedagem, manutenção e todas as atualizações no R$ ${MYSTORE_MONTHLY}`,
                    highlight: false,
                  },
                  { text: "Pix na conta do lojista", highlight: false },
                  { text: "0% de comissão", highlight: false },
                  { text: "Garantia 30 dias", highlight: false },
                ] as const
              ).map((item) => (
                <li
                  key={item.text}
                  className={
                    item.highlight
                      ? "inline-flex items-start gap-1.5 rounded-xl border border-emerald-500/15 bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-900"
                      : "inline-flex items-center gap-1.5"
                  }
                >
                  <Check
                    className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
                    strokeWidth={2}
                    aria-hidden
                  />
                  {item.text}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-6">
              <Link
                href="/criar-loja?plano=1"
                className={`group ${vt.btnBlackGlass}`}
              >
                Escolher Plano 1
                <VibrantIconBadge icon={ArrowRight} theme="emerald" size="xs" />
              </Link>
            </div>
          </article>

          <article className="group relative flex h-full flex-col rounded-2xl border-2 border-zinc-950 bg-white p-6 shadow-[0_12px_40px_-16px_rgba(24,24,27,0.35)] sm:p-8">
            <span className="absolute -top-3 left-6 inline-flex items-center rounded-full bg-zinc-950 px-3 py-1 text-[11px] font-semibold tracking-tight text-white">
              Recomendado
            </span>
            <VibrantIconBadge icon={Globe2} theme="emerald" />
            <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-500">
              Plano 2 · Recomendado
            </p>
            <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-zinc-900">
              Domínio .com.br + Google da sua cidade
            </h3>
            <p className="mt-3 text-[2rem] font-semibold tabular-nums tracking-tight text-zinc-900">
              R$&nbsp;{PLANO2_HOJE}
              <span className="ml-1 text-[14px] font-medium text-zinc-500">
                hoje
              </span>
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-zinc-500">
              R$&nbsp;{PLANO2_HOJE} de ativação com domínio .com.br · depois
              R$&nbsp;{MYSTORE_MONTHLY}/mês após 30 dias.
            </p>
            <p className="mt-3 inline-flex w-fit items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[13px] font-semibold text-emerald-800 backdrop-blur-sm">
              +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
            </p>
            <ul className="mt-4 space-y-2 text-[13px] text-zinc-600">
              {(
                [
                  {
                    text: "Entrega própria com taxa fixa e retirada na loja (Entregas automáticas 99 e Uber Direct em breve)",
                    highlight: true,
                  },
                  {
                    text: "Plano Inteligente de Migração (Apps → Site Próprio) incluso",
                    highlight: true,
                  },
                  {
                    text: "IA que cria nome e legenda automática ao enviar suas fotos",
                    highlight: false,
                  },
                  {
                    text: "Sua loja aparecendo nas buscas do Google da sua cidade (Grátis)",
                    highlight: false,
                  },
                  {
                    text: `Hospedagem, manutenção e todas as atualizações no R$ ${MYSTORE_MONTHLY}`,
                    highlight: false,
                  },
                  { text: "Pix na conta do lojista", highlight: false },
                  { text: "0% de comissão", highlight: false },
                  { text: "Garantia 30 dias", highlight: false },
                ] as const
              ).map((item) => (
                <li
                  key={item.text}
                  className={
                    item.highlight
                      ? "inline-flex items-start gap-1.5 rounded-xl border border-emerald-500/15 bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-900"
                      : "inline-flex items-center gap-1.5"
                  }
                >
                  <Check
                    className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
                    strokeWidth={2}
                    aria-hidden
                  />
                  {item.text}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-6">
              <Link
                href="/criar-loja?plano=2"
                className={`group ${vt.btnBlackGlassPulse}`}
              >
                Escolher Plano 2
                <VibrantIconBadge icon={ArrowRight} theme="emerald" size="xs" />
              </Link>
            </div>
          </article>

          <article
            aria-label="Projeto Sob Medida · Especialista M Y N"
            className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-800/15 bg-[linear-gradient(165deg,#fafafa_0%,#f4f4f5_42%,#ececef_100%)] p-6 shadow-[0_8px_40px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04] sm:p-8"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-zinc-400/40 to-transparent"
            />
            <VibrantIconBadge icon={Sparkles} theme="violet" />
            <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">
              Sob Medida · Exclusivo
            </p>
            <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-zinc-900">
              Site ou Loja Feito Sob Medida por um Especialista
            </h3>
            <p className="mt-3 text-[1.65rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.85rem]">
              Orçamento Sob Consulta
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-zinc-500">
              Projeto desenhado do zero de acordo com as necessidades e
              complexidade do seu negócio.
            </p>
            <ul className="mt-4 space-y-2 text-[13px] text-zinc-600">
              {(
                [
                  "Desenvolvimento 100% personalizado por um especialista do time M Y N",
                  "Layout, funcionalidades e integrações exclusivas sob medida",
                  "Acompanhamento direto 1 a 1 pelo WhatsApp do início à entrega",
                  "Pix direto na sua conta e 0% de comissão por pedido",
                  "Domínio próprio .com.br + SEO configurado no Google",
                  "Ideal para operações exigentes e projetos fora do padrão",
                ] as const
              ).map((text) => (
                <li key={text} className="inline-flex items-start gap-1.5">
                  <Check
                    className="mt-0.5 size-3.5 shrink-0 text-zinc-800"
                    strokeWidth={2}
                    aria-hidden
                  />
                  {text}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-6">
              <a
                href="https://wa.me/5514991997866?text=Ol%C3%A1!%20Tenho%20interesse%20no%20projeto%20Sob%20Medida%20da%20M%20Y%20N%20e%20gostaria%20de%20contar%20como%20quero%20que%20seja%20feito%20o%20meu%20site%2Floja."
                target="_blank"
                rel="noopener noreferrer"
                className={`group ${vt.btnBlackGlass}`}
              >
                Falar com Especialista no WhatsApp
                <VibrantIconBadge
                  icon={MessageCircle}
                  theme="emerald"
                  size="xs"
                />
              </a>
            </div>
          </article>
        </div>
      </main>
    </>
  );
}
