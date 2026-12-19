"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Bike,
  Bot,
  Camera,
  Check,
  FileScan,
  Globe,
  Globe2,
  MessageCircle,
  PenLine,
  QrCode,
  Repeat,
  Rocket,
  Scale,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { VitrineLogo } from "@/components/VitrineLogo";
import { HomeBurgerMiniPreview } from "@/components/saas/HomeBurgerMiniPreview";
import { HomeFaq } from "@/components/saas/HomeFaq";
import { HandsOnStudioSection } from "@/components/saas/HandsOnStudioSection";
import { HomeLiveDemos } from "@/components/saas/HomeLiveDemos";
import { Icon3D } from "@/components/ui/Icon3D";
import { vt } from "@/components/saas/VitrineShell";

const APP_FEE_PCT = 27;
const MYSTORE_MONTHLY = 70;
const PLANO1_HOJE = 300;
const PLANO2_HOJE = 400;

const FEATURES: { title: string; body: string; icon: LucideIcon }[] = [
  {
    title: "Cardápio por Print ou PDF em 2 Min",
    body: "Suba um print, foto ou PDF do seu cardápio atual e a IA monta sua vitrine completa na hora, sem digitação manual.",
    icon: FileScan,
  },
  {
    title: "Pix Automático & 0% de Comissão",
    body: "QR Code Pix na hora e Cartão direto na sua conta bancária — pare de entregar quase 30% do seu faturamento aos apps.",
    icon: QrCode,
  },
  {
    title: "Atendente IA 24h no WhatsApp",
    body: "Atendimento cordial e inteligente que tira dúvidas do cardápio e conduz o cliente até o fechamento do pedido.",
    icon: Bot,
  },
  {
    title: "Cozinha Ao Vivo, Voz IA & Impressão",
    body: "Locutor de voz que lê cada pedido em voz alta e impressão térmica automática (58mm/80mm) direto no balcão.",
    icon: Bell,
  },
  {
    title: "Portal do Entregador & Frota",
    body: "Acesso mobile sem app para seus motoboys pegarem entregas na fila, abrirem Waze/Maps em 1 toque e fecharem o acerto Pix.",
    icon: Bike,
  },
  {
    title: "IA Vision & Fundos 4K em Movimento",
    body: "Vitrine cinematográfica com fundos 4K vivos e IA que nomeia e cria descrições vendedoras para cada foto.",
    icon: Camera,
  },
  {
    title: "Recompra VIP & Cupons Relâmpago",
    body: "Resgate clientes sumidos (+15 dias) pelo WhatsApp em 1 clique e ative cupons promocionais para lotar dias fracos.",
    icon: Repeat,
  },
  {
    title: "Domínio Próprio & SEO no Google",
    body: "Sua loja indexada nas buscas do Google da sua cidade para o cliente encontrar você direto, antes dos aplicativos.",
    icon: Globe,
  },
];

const STEPS: { n: string; title: string; body: string; icon: LucideIcon }[] = [
  {
    n: "01",
    title: "Informe seu negócio ou suba seu cardápio",
    body: "Digite o nome e a cidade — ou envie um print ou PDF do seu cardápio atual em menos de um minuto.",
    icon: PenLine,
  },
  {
    n: "02",
    title: "A IA monta a vitrine 4K pronta",
    body: "Produtos, fotos HD, descrições vendedoras e taxas de entrega organizados automaticamente no celular.",
    icon: Sparkles,
  },
  {
    n: "03",
    title: "Venda com Pix direto e 0% de comissão",
    body: "Receba na hora na sua conta bancária, com Atendente IA, cozinha ao vivo e portal para seus motoboys.",
    icon: Rocket,
  },
];

const COMPARE_COLUMNS = [
  {
    id: "apps",
    title: "Apps de Entrega Tradicionais",
    subtitle: "Taxas altas · cliente do aplicativo",
    highlight: false as const,
    points: [
      `~${APP_FEE_PCT}% de comissão em cada venda`,
      "Seu cliente pertence ao aplicativo",
      "Repasse demorado com taxas",
      "Sua marca diluída no meio dos concorrentes",
    ],
  },
  {
    id: "legacy",
    title: "Cardápios Antigos / Engessados",
    subtitle: "PC pesado · visual genérico",
    highlight: false as const,
    points: [
      "Exigem computador e programas pesados",
      "Visual genérico sem impacto 4K",
      "Cadastro manual demorado sem IA",
      "Recursos essenciais travados em planos caros",
    ],
  },
  {
    id: "myn",
    title: "Plataforma M Y N",
    subtitle: "0% comissão · celular em 2 min",
    highlight: true as const,
    points: [
      "0% de comissão · Pix direto na sua conta na hora",
      "100% pelo celular em 2 minutos (zero instalação)",
      "Vitrine 4K em movimento + IA que legenda suas fotos",
      "Delivery + Agenda de Serviços + Domínio .com.br no Google",
      "Portal Mobile do Entregador & Acerto Automático — Waze/Maps em 1 toque e taxas do turno fechadas sozinhas",
      "Tudo liberado com 30 dias de carência na mensalidade",
    ],
  },
] as const;

const PLAN_1_POINTS = [
  "Vitrine 4K completa em subdomínio oficial mynewstore.com.br",
  "Cardápio por Print, Foto ou PDF com IA Vision em 2 minutos",
  "Pix Automático & Cartão direto na sua conta (0% de comissão)",
  "Cozinha Ao Vivo com Locutor de Voz e Impressão Térmica (58/80mm)",
  "Portal Mobile do Entregador & Acerto Automático de Frota",
  "Atendente IA 24h na Vitrine + Recompra VIP e Cupons",
  "Hospedagem, suporte e atualizações inclusos (Garantia 30 dias)",
] as const;

const PLAN_2_POINTS = [
  "Tudo do Plano 1 incluso, mais:",
  "Registro e configuração do seu Domínio Próprio .com.br",
  "Indexação e SEO Local no Google da sua cidade",
  "Autoridade máxima para anúncios no Instagram, TikTok e Google",
  "Migração assistida do seu cardápio atual sem digitação manual",
  "Garantia incondicional de 30 dias + 0% de comissão por pedido",
] as const;

const PLAN_3_POINTS = [
  "Tudo dos Planos 1 e 2, mais:",
  "Desenvolvimento personalizado pelo time técnico M Y N",
  "Fluxos exclusivos para franquias, redes ou operações complexas",
  "Acompanhamento prioritário 1 a 1 no WhatsApp",
  "Portal do Entregador, IA Vision e SEO Google inclusos",
  "0% de comissão por venda · Garantia de 30 dias",
] as const;

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

const HERO_LIVE_VIDEO =
  "https://assets.mixkit.co/videos/47159/47159-720.mp4";
const HERO_LIVE_POSTER =
  "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=2560&q=92&fm=jpg";

const HERO_METRICS = [
  { label: "0% comissão", hint: "por pedido" },
  { label: `+${APP_FEE_PCT}% lucro líquido`, hint: "fora dos apps" },
  { label: "2 min setup com IA", hint: "vitrine pronta" },
  { label: "30 dias de carência", hint: "na mensalidade" },
] as const;

/** Dark vivid glass landing — static CTAs/icons, prices only in plans. */
export function LandingHome() {
  return (
    <>
      {/* 1 · Hero */}
      <section className="relative isolate min-h-[88vh] overflow-hidden border-b border-white/10">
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
          <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/70 to-zinc-950" />
        </div>

        <div
          className={`${vt.container} grid items-center gap-12 py-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:py-24`}
        >
          <div className="min-w-0">
            <span className={`${vt.glassBadgeDark} inline-flex items-center gap-2`}>
              <Icon3D icon={Zap} size="sm" variant="emerald" />
              M Y N · vitrine oficial
            </span>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white md:text-5xl md:leading-[1.08]">
              Pare de perder cerca de 1/3 do faturamento para os apps
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/65 sm:text-[16px]">
              Tenha um site e uma agenda que impressionam na hora. Pedidos e
              reservas no WhatsApp, Pix direto na sua conta — a marca MYN
              trabalha para você com uma proposta que vai fazer você faturar
              mais fora dos apps, vamos fazer seu lucro crescer.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/criar-loja" className={vt.btnBlackGlass}>
                Criar minha loja
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </Link>
              <button
                type="button"
                onClick={() => scrollToId("demos")}
                className={vt.btnBlackGlassGhost}
              >
                Explorar modelos ao vivo
                <Store className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
            </div>

            <ul className="mt-8 grid grid-cols-2 gap-3">
              {HERO_METRICS.map((item) => (
                <li
                  key={item.label}
                  className="rounded-3xl border border-white/12 bg-white/[0.06] px-3.5 py-3.5 backdrop-blur-xl"
                >
                  <p className="text-[13px] font-semibold tracking-tight text-white">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/45">{item.hint}</p>
                </li>
              ))}
            </ul>
          </div>

          <HomeBurgerMiniPreview />
        </div>
      </section>

      {/* 2 · Recursos */}
      <section
        id="recursos"
        className={`${vt.darkSection} scroll-mt-24`}
      >
        <div className={`${vt.container} py-16 md:py-24`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={vt.glassBadgeDark}>Recursos</span>
            <h2 className={`mt-4 ${vt.darkHeading}`}>
              O poder da plataforma, sem entregar a margem
            </h2>
            <p className={vt.darkLead}>
              Capacidades claras para vender, atender, entregar e crescer com a MYN.
            </p>
          </div>
          <ul className="mx-auto mt-12 grid max-w-6xl grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <li key={f.title} className={`group flex h-full flex-col ${vt.darkCard}`}>
                <Icon3D icon={f.icon} size="md" variant="emerald" />
                <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-white">
                  {f.title}
                </h3>
                <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-white/55">
                  {f.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3 · Como funciona */}
      <section className={vt.darkSection}>
        <div className={`${vt.container} py-16 md:py-24`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={vt.glassBadgeDark}>Como funciona</span>
            <h2 className={`mt-4 ${vt.darkHeading}`}>
              Três passos até a primeira venda
            </h2>
            <p className={vt.darkLead}>
              Do zero à vitrine 4K — sem comissão e sem complicação.
            </p>
          </div>
          <div className="relative mx-auto mt-12 max-w-5xl">
            <div
              aria-hidden
              className="pointer-events-none absolute left-[18%] right-[18%] top-5 hidden h-px bg-gradient-to-r from-transparent via-white/35 to-transparent md:block"
            />
            <ol className="grid items-stretch gap-4 md:grid-cols-3 md:gap-6">
            {STEPS.map((s) => (
              <li key={s.n} className="flex h-full flex-col">
                <span className="relative z-10 mb-4 inline-flex size-10 items-center justify-center self-start rounded-full border border-white/25 bg-zinc-950 text-[12px] font-semibold tracking-tight text-white">
                  {s.n}
                </span>
                <div className={`group flex h-full flex-col ${vt.darkCard}`}>
                  <Icon3D icon={s.icon} size="lg" />
                  <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-white">
                    {s.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-white/55">
                    {s.body}
                  </p>
                </div>
              </li>
            ))}
            </ol>
          </div>
        </div>
      </section>

      {/* 4 · Modelos */}
      <HomeLiveDemos />

      <HandsOnStudioSection />

      {/* 5 · Comparativo executivo — 3 colunas */}
      <section
        aria-label="Comparativo Apps de Entrega, Cardápios Antigos e M Y N"
        className={vt.darkSection}
      >
        <div className={`${vt.container} py-16 md:py-24`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={`${vt.glassBadgeDark} mx-auto inline-flex items-center gap-2`}>
              <Icon3D icon={Scale} size="sm" />
              Comparativo executivo
            </span>
            <h2 className={`mt-4 ${vt.darkHeading}`}>
              Por que a M Y N multiplica a margem
            </h2>
            <p className={vt.darkLead}>
              Apps de Entrega Tradicionais captam — e cobram. Cardápios Antigos /
              Engessados travam a operação. A M Y N une vitrine 4K, Pix 0% e
              celular em 2 minutos.
            </p>
          </div>

          <div className="mx-auto mt-12 grid max-w-6xl items-stretch gap-4 pt-2 lg:grid-cols-3">
            {COMPARE_COLUMNS.map((col) => (
              <article
                key={col.id}
                className={`group relative flex h-full flex-col ${vt.darkCard} ${
                  col.highlight
                    ? "border-white/30 bg-gradient-to-b from-white/[0.12] to-white/[0.04] ring-1 ring-emerald-400/30 shadow-[0_0_40px_-12px_rgba(16,185,129,0.45)]"
                    : "opacity-95"
                }`}
              >
                {col.highlight ? (
                  <span className="absolute -top-3 left-6 inline-flex items-center rounded-full border border-emerald-400/30 bg-zinc-950 px-3 py-1 text-[11px] font-semibold tracking-tight text-emerald-300">
                    Em destaque
                  </span>
                ) : null}
                <div className="flex items-start gap-3">
                  {col.highlight ? (
                    <Icon3D icon={Store} size="lg" variant="emerald" />
                  ) : (
                    <Icon3D icon={Scale} size="lg" />
                  )}
                  <div className="min-w-0">
                    <h3 className="text-[1.05rem] font-semibold tracking-tight text-white sm:text-[1.15rem]">
                      {col.title}
                    </h3>
                    <p className="mt-1 text-[12px] leading-relaxed text-white/45">
                      {col.subtitle}
                    </p>
                  </div>
                </div>
                {col.highlight ? (
                  <div className="mt-3">
                    <VitrineLogo size="sm" href={false} inverted />
                  </div>
                ) : null}
                <ul className="mt-5 flex flex-1 flex-col gap-3">
                  {col.points.map((point) => (
                    <li
                      key={point}
                      className={`inline-flex items-start gap-2 text-[13px] leading-relaxed ${
                        col.highlight
                          ? "font-medium text-white"
                          : "text-white/55"
                      }`}
                    >
                      {point.includes("Portal Mobile") ? (
                        <Icon3D icon={Bike} variant="emerald" size="sm" />
                      ) : (
                        <Check
                          className={`mt-0.5 size-3.5 shrink-0 ${
                            col.highlight ? "text-emerald-400" : "text-white/35"
                          }`}
                          strokeWidth={2}
                          aria-hidden
                        />
                      )}
                      {point}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6 · FAQ */}
      <HomeFaq />

      {/* 7 · Planos */}
      <main id="criar" className={`${vt.darkSection} scroll-mt-24`}>
        <div className={`${vt.container} py-16 md:py-24`}>
          <div className="mx-auto max-w-3xl text-center">
            <span className={vt.glassBadgeDark}>Planos</span>
            <h2 className={`mt-4 ${vt.darkHeading}`}>
              Escolha seu plano — único lugar com preços
            </h2>
            <p className={vt.darkLead}>
              Três caminhos alinhados. A IA monta tudo a partir do nome do
              negócio.
            </p>
          </div>

          <div className="mx-auto mt-12 grid max-w-6xl items-stretch gap-5 pt-2 lg:grid-cols-3">
            <article className={`group flex h-full flex-col ${vt.darkCard}`}>
              <Icon3D icon={Store} size="lg" />
              <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.1em] text-white/40">
                Plano 1
              </p>
              <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-white">
                Subdomínio M Y N
              </h3>
              <p className="mt-3 text-[2rem] font-semibold tabular-nums tracking-tight text-white">
                R$&nbsp;{PLANO1_HOJE}
                <span className="ml-1 text-[14px] font-medium text-white/45">
                  hoje
                </span>
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-white/55">
                Depois R$&nbsp;{MYSTORE_MONTHLY}/mês após 30 dias de carência.
              </p>
              <p className="mt-3 inline-flex max-w-full whitespace-normal rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-left text-[13px] font-semibold leading-snug text-emerald-300">
                Economize até {APP_FEE_PCT}% em taxas de aplicativo todo mês
              </p>
              <ul className="mt-4 space-y-2 text-[13px] text-white/65">
                {PLAN_1_POINTS.map((text) => (
                  <li key={text} className="inline-flex items-start gap-1.5">
                    {text.includes("Portal Mobile") ? (
                      <Icon3D icon={Bike} variant="emerald" size="sm" />
                    ) : (
                      <Check
                        className="mt-0.5 size-3.5 shrink-0 text-emerald-400"
                        strokeWidth={2}
                        aria-hidden
                      />
                    )}
                    {text}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-6">
                <Link
                  href="/criar-loja?plano=1"
                  className={`w-full ${vt.btnBlackGlass}`}
                >
                  Escolher Plano 1
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
                </Link>
              </div>
            </article>

            <article
              className={`group relative flex h-full flex-col ${vt.darkCard} border-white/30 bg-gradient-to-b from-white/[0.1] to-white/[0.04] ring-1 ring-white/25`}
            >
              <span className="absolute -top-3 left-6 inline-flex items-center rounded-full border border-white/20 bg-zinc-950 px-3 py-1 text-[11px] font-semibold tracking-tight text-white">
                Recomendado
              </span>
              <Icon3D icon={Globe2} size="lg" variant="emerald" />
              <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.1em] text-white/45">
                Plano 2 · Recomendado
              </p>
              <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-white">
                Domínio .com.br + Google
              </h3>
              <p className="mt-3 text-[2rem] font-semibold tabular-nums tracking-tight text-white">
                R$&nbsp;{PLANO2_HOJE}
                <span className="ml-1 text-[14px] font-medium text-white/45">
                  hoje
                </span>
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-white/55">
                Depois R$&nbsp;{MYSTORE_MONTHLY}/mês após 30 dias.
              </p>
              <p className="mt-3 inline-flex max-w-full whitespace-normal rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-left text-[13px] font-semibold leading-snug text-emerald-300">
                Economize até {APP_FEE_PCT}% em taxas de aplicativo todo mês
              </p>
              <ul className="mt-4 space-y-2 text-[13px] text-white/65">
                {PLAN_2_POINTS.map((text) => (
                  <li key={text} className="inline-flex items-start gap-1.5">
                    {text.includes("Portal") ? (
                      <Icon3D icon={Bike} variant="emerald" size="sm" />
                    ) : (
                      <Check
                        className="mt-0.5 size-3.5 shrink-0 text-emerald-400"
                        strokeWidth={2}
                        aria-hidden
                      />
                    )}
                    {text}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-6">
                <Link
                  href="/criar-loja?plano=2"
                  className={`w-full ${vt.btnBlackGlass}`}
                >
                  Escolher Plano 2
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
                </Link>
              </div>
            </article>

            <article
              aria-label="Projeto Sob Medida · Especialista M Y N"
              className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-zinc-950/95 via-zinc-900/90 to-black/95 p-6 text-white shadow-[0_28px_70px_-15px_rgba(0,0,0,0.65),0_0_40px_-10px_rgba(16,185,129,0.28)] ring-1 ring-inset ring-white/15 backdrop-blur-2xl sm:p-8"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
              <div className="relative z-10 flex h-full flex-col">
              <Icon3D icon={Sparkles} size="lg" variant="amber" />
              <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-300">
                Plano 3 · Sob Medida
              </p>
              <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-white">
                Projeto Sob Medida
              </h3>
              <p className="mt-3 text-[1.65rem] font-semibold tracking-tight text-white sm:text-[1.85rem]">
                Orçamento no WhatsApp
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-zinc-200">
                Projeto do zero conforme a complexidade do seu negócio.
              </p>
              <p className="mt-3 inline-flex max-w-full whitespace-normal rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-left text-[13px] font-semibold leading-snug text-emerald-300">
                Economize até {APP_FEE_PCT}% em taxas de aplicativo todo mês
              </p>
              <ul className="mt-4 space-y-2 text-[13px] text-zinc-200">
                {PLAN_3_POINTS.map((text) => (
                  <li key={text} className="inline-flex items-start gap-1.5">
                    {text.includes("Portal do Entregador") ? (
                      <Icon3D icon={Bike} variant="emerald" size="sm" />
                    ) : (
                      <Check
                        className="mt-0.5 size-3.5 shrink-0 text-emerald-400"
                        strokeWidth={2}
                        aria-hidden
                      />
                    )}
                    {text}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-6">
                <a
                  href="https://wa.me/5514991997866?text=Ol%C3%A1!%20Tenho%20interesse%20no%20projeto%20Sob%20Medida%20da%20M%20Y%20N%20e%20gostaria%20de%20contar%20como%20quero%20que%20seja%20feito%20o%20meu%20site%2Floja."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-zinc-950 shadow-lg transition hover:bg-zinc-100"
                >
                  Falar no WhatsApp
                  <MessageCircle
                    className="size-4"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </a>
              </div>
              </div>
            </article>
          </div>

          <aside className="mx-auto mt-8 max-w-6xl rounded-3xl border border-emerald-500/40 bg-zinc-950 px-6 py-7 sm:px-8 sm:py-8">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
              <Icon3D icon={MessageCircle} variant="emerald" />
              Atendimento & condição especial
            </p>
            <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <h3 className="text-[1.35rem] font-semibold tracking-tight text-white sm:text-[1.6rem]">
                  Quer consultar um desconto especial para ativar sua loja hoje?
                </h3>
                <p className="mt-3 text-[14px] leading-relaxed text-zinc-300 sm:text-[15px]">
                  Chame nossa equipe diretamente pelos ícones oficiais do WhatsApp ou Instagram aqui da página para conversar sobre o seu negócio e consultar uma condição especial de ativação que faça sentido para você — mantendo a carência de 30 dias na mensalidade e 0% de comissão.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <a
                  href="https://wa.me/5514991997866?text=Ol%C3%A1!%20Vi%20os%20planos%20no%20site%20da%20MYN%20e%20gostaria%20de%20consultar%20um%20desconto%20especial%20para%20ativar%20minha%20loja%20hoje."
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp — consultar desconto especial para ativar a loja"
                  className="inline-flex size-12 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 transition hover:bg-emerald-500/20"
                >
                  <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
                    <path
                      fill="currentColor"
                      d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.33.16 11.89c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.86 11.86 0 0 0 5.76 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.16-3.45-8.44zM12.07 21.15h-.01a9.86 9.86 0 0 1-5.02-1.38l-.36-.21-3.74.98 1-3.64-.23-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.9 9.88zm5.42-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.04-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z"
                    />
                  </svg>
                </a>
                <a
                  href="https://www.instagram.com/mynewstore.an/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram oficial M Y N"
                  className="inline-flex size-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/15"
                >
                  <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="currentColor">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
                  </svg>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
