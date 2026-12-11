"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Globe2,
  ImageIcon,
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
    title: "Pix direto na conta",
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
    title: "IA Vision que nomeia e legenda fotos",
    body: "Envie a foto do prato ou do procedimento — a IA nomeia, descreve e deixa a vitrine irresistível.",
    icon: Sparkles,
    theme: "sky",
  },
  {
    title: "Fundos 4K em movimento",
    body: "Sua loja respira com vídeos e atmosferas reais — não parece template genérico.",
    icon: ImageIcon,
    theme: "amber",
  },
  {
    title: "Domínio .com.br no Google",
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
    n: "01",
    title: "Informe seu negócio",
    body: "Nome, nicho e cidade. Menos de um minuto — sem briefing eterno.",
    icon: PenLine,
    theme: "sky",
  },
  {
    n: "02",
    title: "A IA monta a vitrine 4K",
    body: "Cardápio ou tabela de serviços HD, cores e layout prontos para editar no celular.",
    icon: Sparkles,
    theme: "violet",
  },
  {
    n: "03",
    title: "Venda ou agende sem comissão",
    body: "Ative WhatsApp + Pix. Em minutos o cliente já pede ou marca horário com você.",
    icon: Rocket,
    theme: "emerald",
  },
];

const COMPARE_ROWS = [
  {
    label: "Papel na operação",
    apps: "Captação de cliente novo",
    myn: "Casa do cliente recorrente",
  },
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
    label: "Margem no recorrente",
    apps: "Consome a cada pedido",
    myn: "Multiplica com 0% comissão",
  },
] as const;

const PLAN_SHARED = [
  {
    text: "Plano Inteligente de Migração (Apps → Site Próprio) incluso",
    highlight: true,
  },
  {
    text: "IA Vision: nome e legenda automática ao enviar fotos",
    highlight: true,
  },
  {
    text: "SEO Google da sua cidade (Grátis)",
    highlight: false,
  },
  {
    text: "Entrega própria com taxa fixa e retirada na loja (99 e Uber Direct em breve)",
    highlight: false,
  },
  {
    text: `Hospedagem, manutenção e atualizações no R$ ${MYSTORE_MONTHLY}`,
    highlight: false,
  },
  { text: "Pix na conta do lojista · 0% de comissão", highlight: false },
  { text: "Garantia 30 dias", highlight: false },
] as const;

function scrollToId(id: string) {
  const el = document.getElementById(id);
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
  { label: `+${APP_FEE_PCT}% lucro líquido`, hint: "fora dos apps" },
  { label: "2 min setup com IA", hint: "vitrine pronta" },
  { label: "30 dias de carência", hint: "na mensalidade" },
] as const;

/** Homogeneous high-conversion home — prices only in the final plans fold. */
export function LandingHome() {
  return (
    <>
      {/* 1 · Hero cinematográfico */}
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
              M Y N · vitrine oficial
            </span>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white md:text-5xl md:leading-[1.08]">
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
                onClick={() => scrollToId("criar")}
                className={`group ${vt.btnBlackGlassPulse}`}
              >
                Criar minha loja
                <VibrantIconBadge icon={ArrowRight} theme="emerald" size="xs" />
              </button>
              <button
                type="button"
                onClick={() => scrollToId("demos")}
                className={`group ${vt.btnBlackGlassGhost}`}
              >
                Explorar modelos ao vivo
                <VibrantIconBadge icon={Store} theme="sky" size="xs" />
              </button>
            </div>

            <ul className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              {HERO_METRICS.map((item) => (
                <li
                  key={item.label}
                  className="rounded-3xl border border-white/12 bg-black/35 px-3.5 py-3.5 shadow-[0_1px_0_rgba(255,255,255,0.06)_inset] backdrop-blur-md"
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

      {/* 2 · Poder da plataforma */}
      <section
        id="recursos"
        className={`${vt.section} scroll-mt-24 bg-white`}
      >
        <div className={`${vt.container} ${vt.sectionPad}`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={vt.glassBadge}>O poder da plataforma</span>
            <h2 className={`mt-4 ${vt.sectionHeading}`}>
              Tudo que o app promete — sem entregar sua margem
            </h2>
            <p className={vt.sectionLead}>
              Seis recursos uniformes para vender, agendar e crescer com a marca
              MYN do seu lado.
            </p>
          </div>
          <ul className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.title} className={`group flex h-full flex-col ${vt.card} bg-[#FAFAFA]`}>
                <VibrantIconBadge icon={f.icon} theme={f.theme} />
                <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-zinc-900">
                  {f.title}
                </h3>
                <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-zinc-500">
                  {f.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3 · Como funciona */}
      <section className={`${vt.section} bg-[#FAFAFA]`}>
        <div className={`${vt.container} ${vt.sectionPad}`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={vt.glassBadge}>Como funciona</span>
            <h2 className={`mt-4 ${vt.sectionHeading}`}>
              Três passos limpos até a primeira venda
            </h2>
            <p className={vt.sectionLead}>
              Do zero à vitrine 4K — sem comissão e sem complicação.
            </p>
          </div>
          <ol className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className={`group flex h-full flex-col ${vt.card}`}>
                <div className="flex items-center gap-3">
                  <VibrantIconBadge icon={s.icon} theme={s.theme} />
                  <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                    {s.n}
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

      {/* 4 · Modelos ao vivo */}
      <HomeLiveDemos />

      {/* 5 · Comparativo */}
      <section
        aria-label="Comparativo Apps versus MYN"
        className={`${vt.section} bg-[#FAFAFA]`}
      >
        <div className={`${vt.container} ${vt.sectionPad}`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={`${vt.glassBadge} group mx-auto`}>
              <VibrantIconBadge icon={Scale} theme="amber" size="xs" />
              Comparativo
            </span>
            <h2 className={`mt-4 ${vt.sectionHeading}`}>
              Apps captam · MYN multiplica a margem
            </h2>
            <p className={vt.sectionLead}>
              Use os apps como vitrine de captação e migre o cliente recorrente
              para o seu site próprio — onde a margem deixa de ser comida.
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

      {/* 6 · FAQ */}
      <HomeFaq />

      {/* 7 · Planos — único lugar com preços */}
      <main
        id="criar"
        className={`${vt.section} scroll-mt-24 bg-white`}
      >
        <div className={`${vt.container} ${vt.sectionPad}`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={vt.glassBadge}>Escolha seu plano</span>
            <h2 className={`mt-4 ${vt.sectionHeading}`}>
              Aqui entram os valores — ative e comece a vender
            </h2>
            <p className={vt.sectionLead}>
              Três caminhos alinhados. A IA monta tudo a partir do nome do
              negócio.
            </p>
          </div>

          <div className="mx-auto mt-12 grid max-w-6xl items-stretch gap-5 lg:grid-cols-3">
            <article className={`group flex h-full flex-col ${vt.card}`}>
              <VibrantIconBadge icon={Store} theme="zinc" />
              <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
                Plano 1
              </p>
              <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-zinc-900">
                Subdomínio M Y N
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
              <p className="mt-3 inline-flex w-fit items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[13px] font-semibold text-emerald-800">
                +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
              </p>
              <ul className="mt-4 space-y-2 text-[13px] text-zinc-600">
                {PLAN_SHARED.map((item) => (
                  <li
                    key={item.text}
                    className={
                      item.highlight
                        ? "inline-flex items-start gap-1.5 rounded-2xl border border-emerald-500/15 bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-900"
                        : "inline-flex items-start gap-1.5"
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
                  className={`group w-full ${vt.btnBlackGlass}`}
                >
                  Escolher Plano 1
                  <VibrantIconBadge icon={ArrowRight} theme="emerald" size="xs" />
                </Link>
              </div>
            </article>

            <article
              className={`group relative flex h-full flex-col ${vt.card} border-2 border-zinc-950 shadow-[0_12px_40px_-16px_rgba(24,24,27,0.35)]`}
            >
              <span className="absolute -top-3 left-6 inline-flex items-center rounded-full bg-zinc-950 px-3 py-1 text-[11px] font-semibold tracking-tight text-white">
                Recomendado
              </span>
              <VibrantIconBadge icon={Globe2} theme="emerald" />
              <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                Plano 2 · Recomendado
              </p>
              <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-zinc-900">
                Domínio .com.br + Google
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
              <p className="mt-3 inline-flex w-fit items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[13px] font-semibold text-emerald-800">
                +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
              </p>
              <ul className="mt-4 space-y-2 text-[13px] text-zinc-600">
                {PLAN_SHARED.map((item) => (
                  <li
                    key={item.text}
                    className={
                      item.highlight
                        ? "inline-flex items-start gap-1.5 rounded-2xl border border-emerald-500/15 bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-900"
                        : "inline-flex items-start gap-1.5"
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
                  className={`group w-full ${vt.btnBlackGlassPulse}`}
                >
                  Escolher Plano 2
                  <VibrantIconBadge icon={ArrowRight} theme="emerald" size="xs" />
                </Link>
              </div>
            </article>

            <article
              aria-label="Projeto Sob Medida · Especialista M Y N"
              className={`group relative flex h-full flex-col overflow-hidden ${vt.card} bg-[#FAFAFA]`}
            >
              <VibrantIconBadge icon={Sparkles} theme="violet" />
              <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">
                Plano 3 · Sob Medida
              </p>
              <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-zinc-900">
                Projeto Sob Medida
              </h3>
              <p className="mt-3 text-[1.65rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.85rem]">
                Orçamento no WhatsApp
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-zinc-500">
                Projeto desenhado do zero conforme a complexidade do seu
                negócio.
              </p>
              <p className="mt-3 inline-flex w-fit items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[13px] font-semibold text-emerald-800">
                +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
              </p>
              <ul className="mt-4 space-y-2 text-[13px] text-zinc-600">
                {(
                  [
                    "Plano Inteligente de Migração incluso",
                    "IA Vision nas fotos + SEO Google grátis",
                    "Desenvolvimento 100% personalizado pelo time M Y N",
                    "Acompanhamento 1 a 1 no WhatsApp",
                    "Pix direto · 0% de comissão",
                    "Garantia 30 dias",
                  ] as const
                ).map((text) => (
                  <li key={text} className="inline-flex items-start gap-1.5">
                    <Check
                      className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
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
                  className={`group w-full ${vt.btnBlackGlass}`}
                >
                  Falar no WhatsApp
                  <VibrantIconBadge
                    icon={MessageCircle}
                    theme="emerald"
                    size="xs"
                  />
                </a>
              </div>
            </article>
          </div>
        </div>
      </main>
    </>
  );
}
