"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Globe2,
  ImageIcon,
  MessageCircle,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { VitrineLogo } from "@/components/VitrineLogo";
import { HomeBurgerMiniPreview } from "@/components/saas/HomeBurgerMiniPreview";
import { HomeLiveDemos } from "@/components/saas/HomeLiveDemos";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";
import { Badge } from "@/components/saas/ui";
import { vt } from "@/components/saas/VitrineShell";

const APP_FEE_PCT = 27;
const MYSTORE_MONTHLY = 70;
const PLANO1_HOJE = 100;
const PLANO2_HOJE = 300;

const FEATURES: {
  title: string;
  body: string;
  icon: ReactNode;
}[] = [
  {
    title: "Pix direto na sua conta",
    body: "Cliente paga e o dinheiro cai no seu Pix — sem app intermediário comendo a margem.",
    icon: <Wallet className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: "Agenda automática para serviços",
    body: "Salão, manicure, barbearia, estética e pet: cliente escolhe horário e confirma no WhatsApp.",
    icon: <CalendarDays className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: "Fotos com IA Vision",
    body: "Envie a foto do prato ou do procedimento — a IA nomeia, descreve e deixa a vitrine irresistível.",
    icon: <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: "Fundos em motion 4K",
    body: "Sua loja respira com vídeos e atmosferas reais — não parece template genérico.",
    icon: <ImageIcon className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: ".com.br no Google",
    body: "Domínio próprio e sua loja aparecendo nas buscas do Google da sua cidade — o cliente te acha antes do concorrente no app.",
    icon: <Globe2 className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: "Pedidos e reservas no WhatsApp",
    body: "Tudo fecha onde você já atende — ticket limpo, confirmação rápida, zero comissão por pedido.",
    icon: <MessageCircle className="size-5" strokeWidth={1.75} aria-hidden />,
  },
];

const STEPS = [
  {
    n: "1",
    title: "Diga o nome do negócio",
    body: "Nicho e cidade. Menos de um minuto — sem briefing eterno.",
  },
  {
    n: "2",
    title: "A IA monta a vitrine",
    body: "Cardápio ou tabela de serviços HD, cores e layout prontos para editar no celular.",
  },
  {
    n: "3",
    title: "Primeira venda ou agenda",
    body: "Ative WhatsApp + Pix. Em minutos o cliente já pede ou marca horário com você.",
  },
];

const PLAN_PERKS = [
  {
    text: "Escolha como você quer entregar seus pedidos: Entrega Automática via Uber (paga pelo cliente) ou sua equipe própria",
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
] as const;

function scrollToCriar() {
  const el = document.getElementById("criar");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Client landing — prices only in the final Home “Monte em minutos” section. */
export function LandingHome() {
  return (
    <>
      {/* 2 · Hero */}
      <section className="relative isolate overflow-hidden border-b border-black/5 bg-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background: `
              radial-gradient(ellipse 70% 55% at 12% 18%, rgba(0, 113, 227, 0.06), transparent 58%),
              radial-gradient(ellipse 55% 45% at 88% 12%, rgba(16, 185, 129, 0.05), transparent 55%),
              linear-gradient(180deg, #FFFFFF 0%, #F5F5F7 100%)
            `,
          }}
        />

        <div
          className={`${vt.container} grid items-center gap-10 py-12 sm:gap-12 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-20`}
        >
          <div className="min-w-0">
            <h1 className="text-[2rem] font-semibold tracking-tight text-[#1D1D1F] sm:text-[2.75rem] sm:leading-[1.12]">
              Pare de perder cerca de 1/3 do faturamento para os apps
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#6E6E73] sm:text-[16px]">
              Tenha um site e uma agenda que impressionam na hora. Pedidos e
              reservas no WhatsApp, Pix direto na sua conta — a marca MyStore
              trabalha para você com uma proposta que vai fazer você faturar
              mais fora dos apps, vamos fazer seu lucro crescer.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToCriar}
                className={vt.btnBlue}
              >
                Criar minha loja
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
              <Link href="/demo/hamburgueria" className={vt.btnGhost}>
                Ver prévia ao vivo
              </Link>
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-[#6E6E73]">
              {[
                "Pix direto na conta",
                "Agenda automática",
                "Pedidos no WhatsApp",
              ].map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check
                    className="size-3.5 text-emerald-600"
                    strokeWidth={2}
                    aria-hidden
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <HomeBurgerMiniPreview />
        </div>
      </section>

      {/* 3 · Features */}
      <section className="border-b border-black/5 bg-[#F5F5F7]">
        <div className={`${vt.container} py-12 sm:py-16`}>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[12px] font-semibold tracking-tight text-[#6E6E73]">
              Por que MyStore
            </p>
            <h2 className="mt-2 text-[1.45rem] font-semibold tracking-tight text-[#1D1D1F] sm:text-[1.75rem]">
              Tudo que o app promete — sem entregar sua margem
            </h2>
          </div>
          <ul className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li
                key={f.title}
                className="flex h-full flex-col rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
              >
                <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-[#1D1D1F] text-white">
                  {f.icon}
                </span>
                <h3 className="mt-5 text-[15px] font-semibold tracking-tight text-[#1D1D1F]">
                  {f.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#6E6E73]">
                  {f.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4 · Steps */}
      <section className="border-b border-black/5 bg-white">
        <div className={`${vt.container} py-12 sm:py-16`}>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[12px] font-semibold tracking-tight text-[#6E6E73]">
              Como funciona
            </p>
            <h2 className="mt-2 text-[1.45rem] font-semibold tracking-tight text-[#1D1D1F] sm:text-[1.75rem]">
              Do zero à primeira venda ou agenda — em minutos
            </h2>
          </div>
          <ol className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <li
                key={s.n}
                className="relative flex h-full flex-col rounded-3xl border border-black/5 bg-[#F5F5F7] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
              >
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#0071E3] text-[13px] font-semibold text-white">
                  {s.n}
                </span>
                <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-[#1D1D1F]">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#6E6E73]">
                  {s.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 5 · Apple showcase preview grid */}
      <HomeLiveDemos />

      {/* 6 · Comparativo +27% */}
      <section
        aria-label="Comparativo Apps versus MyStore"
        className="border-b border-black/5 bg-[#F5F5F7]"
      >
        <div className={`${vt.container} py-12 sm:py-16`}>
          <div className="mx-auto max-w-3xl text-center">
            <Badge tone="success" className="mx-auto">
              +{APP_FEE_PCT}% de lucro mensal
            </Badge>
            <h2 className="mt-4 text-[1.35rem] font-semibold tracking-tight text-[#1D1D1F] sm:text-[1.6rem]">
              Apps comem cerca de 1/3 · MyStore fica do seu lado
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-[#6E6E73]">
              Nos apps a comissão sobe com cada pedido. No MyStore você fica com
              100% das vendas — e só vê valores na hora de escolher o plano.
            </p>
          </div>

          <div className="mx-auto mt-10 grid max-w-3xl items-stretch gap-4 sm:grid-cols-2">
            <div className="flex h-full flex-col justify-between rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-8">
              <div>
                <p className="text-[12px] font-semibold text-[#6E6E73]">
                  iFood / 99Food
                </p>
                <p className="mt-2 text-[2.25rem] font-semibold tracking-tight text-[#1D1D1F]">
                  ~1/3
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#6E6E73]">
                  Do faturamento some em comissão — e sobe com o volume.
                </p>
              </div>
              <p className="mt-5 text-[13px] font-semibold text-[#1D1D1F]">
                Quanto mais vende, mais o app lucra em cima de você
              </p>
            </div>

            <div className="flex h-full flex-col justify-between rounded-3xl border border-emerald-200/80 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-emerald-500/10 sm:p-8">
              <div>
                <VitrineLogo
                  size="sm"
                  href={false}
                  className="text-emerald-800"
                />
                <p className="mt-2 text-[2.25rem] font-semibold tracking-tight text-[#1D1D1F]">
                  +{APP_FEE_PCT}%
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#6E6E73]">
                  De lucro mensal sobre o faturamento · 100% das vendas na sua
                  conta.
                </p>
              </div>
              <p className="mt-5 text-[13px] font-semibold text-emerald-700">
                Sua marca, seu cliente, sua margem
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7 · Planos + wizard */}
      <main id="criar" className={`${vt.main} scroll-mt-24`}>
        <div>
          <h2 className={vt.title}>Escolha o plano e monte em minutos</h2>
          <p className={`mt-2 max-w-2xl ${vt.subtitle}`}>
            Aqui entram os valores. Ative a loja ou a agenda, publique e comece
            a vender — a IA monta tudo a partir do nome do negócio.
          </p>
        </div>

        <div className="mx-auto grid max-w-4xl gap-5 lg:grid-cols-2">
          <article className="flex h-full flex-col rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-8">
            <p className="text-[12px] font-semibold tracking-tight text-[#6E6E73]">
              Plano 1
            </p>
            <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-[#1D1D1F]">
              Endereço gratuito da sua loja (mystore.com.br)
            </h3>
            <p className="mt-3 text-[2rem] font-semibold tabular-nums tracking-tight text-[#1D1D1F]">
              R$&nbsp;{PLANO1_HOJE}
              <span className="ml-1 text-[14px] font-medium text-[#6E6E73]">
                hoje
              </span>
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-[#6E6E73]">
              R$&nbsp;{PLANO1_HOJE} de ativação · depois R$&nbsp;
              {MYSTORE_MONTHLY}/mês após 30 dias de carência.
            </p>
            <Badge tone="success" className="mt-3 w-fit">
              +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
            </Badge>
            <ul className="mt-5 space-y-2 text-[13px] text-[#6E6E73]">
              {PLAN_PERKS.map((item) => (
                <li
                  key={item.text}
                  className={
                    item.highlight
                      ? "inline-flex items-start gap-1.5 rounded-xl bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-900 ring-1 ring-emerald-500/20"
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
              <button
                type="button"
                onClick={scrollToCriar}
                className={vt.btnGhost}
              >
                Escolher Plano 1
                <ArrowRight
                  className="size-4"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </button>
            </div>
          </article>

          <article className="relative flex h-full flex-col rounded-3xl border-2 border-[#0071E3]/35 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-[#0071E3]/15 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[12px] font-semibold tracking-tight text-[#0071E3]">
                Plano 2
              </p>
              <Badge tone="blue">Recomendado</Badge>
            </div>
            <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-[#1D1D1F]">
              Domínio .com.br + Google da sua cidade
            </h3>
            <p className="mt-3 text-[2rem] font-semibold tabular-nums tracking-tight text-[#1D1D1F]">
              R$&nbsp;{PLANO2_HOJE}
              <span className="ml-1 text-[14px] font-medium text-[#6E6E73]">
                hoje
              </span>
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-[#6E6E73]">
              R$&nbsp;{PLANO2_HOJE} de ativação com domínio .com.br · depois
              R$&nbsp;{MYSTORE_MONTHLY}/mês após 30 dias.
            </p>
            <Badge tone="success" className="mt-3 w-fit">
              +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
            </Badge>
            <ul className="mt-5 space-y-2 text-[13px] text-[#6E6E73]">
              {PLAN_PERKS.map((item) => (
                <li
                  key={item.text}
                  className={
                    item.highlight
                      ? "inline-flex items-start gap-1.5 rounded-xl bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-900 ring-1 ring-emerald-500/20"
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
              <button
                type="button"
                onClick={scrollToCriar}
                className={vt.btnBlue}
              >
                Escolher Plano 2
                <ArrowRight
                  className="size-4"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </button>
            </div>
          </article>
        </div>

        <div className="mx-auto max-w-3xl rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-8">
          <Suspense
            fallback={
              <div
                className="space-y-4"
                aria-busy="true"
                aria-label="Carregando formulário"
              >
                <div className="h-1 animate-pulse rounded-full bg-[#F5F5F7]" />
                <div className="h-12 animate-pulse rounded-xl bg-[#F5F5F7]" />
                <div className="h-12 animate-pulse rounded-xl bg-[#F5F5F7]" />
                <div className="h-28 animate-pulse rounded-3xl bg-[#F5F5F7]" />
              </div>
            }
          >
            <SiteGeneratorForm />
          </Suspense>
        </div>
      </main>
    </>
  );
}
