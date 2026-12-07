"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  Globe2,
  MessageCircle,
  Pencil,
  Smartphone,
  Sparkles,
  Truck,
  Wallet,
} from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { VitrineLogo } from "@/components/VitrineLogo";
import { HomeLiveDemos } from "@/components/saas/HomeLiveDemos";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";
import { vt } from "@/components/saas/VitrineShell";

const APP_FEE_PCT = 27;
const MYSTORE_MONTHLY = 70;
const PLANO1_HOJE = 100;
const PLANO2_HOJE = 300;
const SAMPLE_FAT = 10_000;
const SAMPLE_APP_FEE = Math.round(SAMPLE_FAT * (APP_FEE_PCT / 100));
const SAMPLE_SAVE = SAMPLE_APP_FEE - MYSTORE_MONTHLY;

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

const FEATURES: {
  title: string;
  body: string;
  icon: ReactNode;
}[] = [
  {
    title: "Lucro líquido seu",
    body: "Zero comissão de 27%. Pedidos no WhatsApp e Pix direto na sua conta — liberdade de vender sem app.",
    icon: <Wallet className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: "IA em 2 minutos",
    body: "Digite o nome do negócio — a IA monta site ou loja delivery pronta para vender.",
    icon: <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: "Edição no celular",
    body: "Troque fotos, nomes e descrições na hora, direto do WhatsApp ou do painel.",
    icon: <Pencil className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: "Pix na conta",
    body: "Cliente paga Pix e o valor cai na conta do lojista — sem intermediário de app.",
    icon: <MessageCircle className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: ".com.br + SEO",
    body: "Domínio .com.br incluso e estrutura pensada para aparecer no Google local.",
    icon: <Globe2 className="size-5" strokeWidth={1.75} aria-hidden />,
  },
  {
    title: "Entrega 99",
    body: "Pedidos com entrega disparam motoqueiro parceiro da 99 de forma automática.",
    icon: <Truck className="size-5" strokeWidth={1.75} aria-hidden />,
  },
];

const STEPS = [
  {
    n: "1",
    title: "Conte quem você é",
    body: "Nome do negócio, nicho e cidade. Leva menos de um minuto.",
  },
  {
    n: "2",
    title: "A IA monta a loja",
    body: "Cardápio ou tabela HD, cores, textos e layout prontos — edite no celular se quiser.",
  },
  {
    n: "3",
    title: "Publique e venda",
    body: "Ative Pix, WhatsApp e entrega 99. Pedidos sem comissão de aplicativo.",
  },
];

function scrollToCriar() {
  const el = document.getElementById("criar");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Client landing — prices only in the final Home “Monte em minutos” section. */
export function LandingHome() {
  return (
    <>
      {/* 2 · Hero */}
      <section className="relative isolate overflow-hidden border-b border-zinc-200/60">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background: `
              radial-gradient(ellipse 70% 55% at 12% 18%, rgba(16, 185, 129, 0.12), transparent 58%),
              radial-gradient(ellipse 55% 45% at 88% 12%, rgba(245, 158, 11, 0.10), transparent 55%),
              radial-gradient(ellipse 50% 40% at 70% 85%, rgba(16, 185, 129, 0.06), transparent 60%),
              linear-gradient(180deg, #FAFAFA 0%, #F3F4F6 100%)
            `,
          }}
        />

        <div
          className={`${vt.container} grid items-center gap-10 py-12 sm:gap-12 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-20`}
        >
          <div className="min-w-0">
            <h1 className="text-[2rem] font-semibold tracking-tight text-zinc-900 sm:text-[2.75rem] sm:leading-[1.12]">
              Seu site ou loja profissional para vendas automáticas em minutos
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-zinc-500 sm:text-[16px]">
              Lucro líquido na sua conta: zero comissão de {APP_FEE_PCT}%, Pix
              direto, pedidos no WhatsApp e liberdade de vender sem app.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToCriar}
                className={vt.btnDark}
              >
                Criar minha loja
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
              <Link href="/parceiros" className={vt.btnGhost}>
                Sou parceiro
              </Link>
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-zinc-500">
              {[
                "Pix direto na conta",
                "Zero comissão de 27%",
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

          <div className="relative mx-auto w-full max-w-[22rem] lg:max-w-none">
            <div className="relative mx-auto w-[min(100%,17.5rem)]">
              <div className="rounded-[2.25rem] border border-zinc-900/90 bg-zinc-900 p-2.5 shadow-[0_28px_60px_-18px_rgba(24,24,27,0.45)]">
                <div className="overflow-hidden rounded-[1.75rem] bg-white">
                  <div className="flex items-center justify-between bg-zinc-50 px-4 py-2.5">
                    <span className="text-[11px] font-semibold text-zinc-800">
                      Gordo Burguer
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <span className="size-1.5 rounded-full bg-emerald-500" />
                      Aberto
                    </span>
                  </div>
                  <div className="space-y-2.5 p-3.5">
                    {[
                      { nome: "Combo Smash", tag: "Mais pedido" },
                      { nome: "X-Bacon", tag: "Clássico" },
                      { nome: "Milkshake", tag: "Sobremesa" },
                    ].map((row) => (
                      <div
                        key={row.nome}
                        className="flex items-center gap-2.5 rounded-xl border border-zinc-100 bg-zinc-50/80 px-2.5 py-2"
                      >
                        <div className="size-9 shrink-0 rounded-lg bg-gradient-to-br from-amber-100 to-emerald-100" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-semibold text-zinc-800">
                            {row.nome}
                          </p>
                          <p className="text-[11px] text-zinc-500">{row.tag}</p>
                        </div>
                        <span className="rounded-lg bg-zinc-900 px-2 py-1 text-[10px] font-semibold text-white">
                          +
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-zinc-100 bg-zinc-50 px-3.5 py-2.5 text-center text-[10px] font-medium text-zinc-500">
                    Pedido via Pix · 0% taxa
                  </div>
                </div>
              </div>
              <Smartphone
                className="pointer-events-none absolute -right-3 -top-3 size-8 rotate-12 text-zinc-300"
                strokeWidth={1.25}
                aria-hidden
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3 · Features */}
      <section className="border-b border-zinc-200/70 bg-white">
        <div className={`${vt.container} py-10 sm:py-14`}>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
              Por que MyStore
            </p>
            <h2 className="mt-2 text-[1.45rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.75rem]">
              Operação completa sem comissão de aplicativo
            </h2>
          </div>
          <ul className="mx-auto mt-8 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li
                key={f.title}
                className="flex h-full flex-col rounded-2xl border border-zinc-200/80 bg-[#FAFAFA] p-5 shadow-[0_2px_20px_rgba(0,0,0,0.02)]"
              >
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-zinc-900 text-white">
                  {f.icon}
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-zinc-900">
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
        <div className={`${vt.container} py-10 sm:py-14`}>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
              Como funciona
            </p>
            <h2 className="mt-2 text-[1.45rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.75rem]">
              Três passos até a primeira venda
            </h2>
          </div>
          <ol className="mx-auto mt-8 grid max-w-5xl gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <li
                key={s.n}
                className="relative flex h-full flex-col rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_2px_20px_rgba(0,0,0,0.03)]"
              >
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-zinc-900 text-[13px] font-semibold text-white">
                  {s.n}
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-zinc-900">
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

      {/* 6 · Comparativo (sem preços de ativação) */}
      <section
        aria-label="Comparativo Apps versus MyStore"
        className="border-b border-zinc-200/70 bg-[#F3F4F6]/80"
      >
        <div className={`${vt.container} py-10 sm:py-12`}>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
              Comparativo
            </p>
            <h2 className="mt-2 text-[1.35rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.6rem]">
              Apps {APP_FEE_PCT}% por pedido · MyStore mensalidade fixa
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-zinc-500">
              Nos apps a taxa come o ticket. No MyStore você ativa a loja, paga
              mensalidade fixa depois de 30 dias e fica com 100% das vendas.
            </p>
          </div>

          <div className="mx-auto mt-8 grid max-w-3xl items-stretch gap-4 sm:grid-cols-2">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_2px_20px_rgba(0,0,0,0.03)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(24,24,27,0.18)] sm:p-8">
              <div>
                <p className="text-[12px] font-medium text-zinc-500">
                  iFood / 99Food
                </p>
                <p className="mt-2 text-[2rem] font-semibold tabular-nums tracking-tight text-zinc-900">
                  {APP_FEE_PCT}%
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                  Comissão típica por pedido — sobe com o faturamento.
                </p>
              </div>
              <p className="mt-5 text-[13px] font-medium tabular-nums text-zinc-700">
                Ex.: {brl.format(SAMPLE_FAT)} → {brl.format(SAMPLE_APP_FEE)}
                /mês
              </p>
            </div>

            <div className="flex h-full flex-col justify-between rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-white to-emerald-50/60 p-6 shadow-[0_2px_20px_rgba(0,0,0,0.03)] ring-1 ring-amber-200/30 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(16,185,129,0.25)] sm:p-8">
              <div>
                <VitrineLogo
                  size="sm"
                  href={false}
                  className="text-emerald-800"
                />
                <p className="mt-2 text-[2rem] font-semibold tabular-nums tracking-tight text-zinc-900">
                  0%
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                  Comissão por pedido · lucro líquido na sua conta.
                </p>
              </div>
              <p className="mt-5 text-[13px] font-medium text-emerald-800">
                Economia ~{brl.format(SAMPLE_SAVE)}/mês neste exemplo
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7 · Monte em minutos — ÚNICOS preços de ativação */}
      <main id="criar" className={`${vt.main} scroll-mt-24`}>
        <div>
          <h2 className={vt.title}>Monte em minutos</h2>
          <p className={`mt-2 max-w-2xl ${vt.subtitle}`}>
            Digite o nome do negócio — a IA monta site ou loja delivery pronta
            para ativar. Escolha criação rápida ou detalhada.
          </p>
        </div>

        <div className="mx-auto grid max-w-4xl gap-4 lg:grid-cols-2">
          <article className="flex h-full flex-col rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_2px_20px_rgba(0,0,0,0.03)] sm:p-8">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
              Plano 1
            </p>
            <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-zinc-900">
              Subdomínio MyStore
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
            <p className="mt-3 inline-flex w-fit items-center rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-800 ring-1 ring-emerald-500/20">
              +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
            </p>
            <ul className="mt-4 space-y-2 text-[13px] text-zinc-600">
              {(
                [
                  {
                    text: "Plano Inteligente de Migração (Apps → Site Próprio) incluso",
                    highlight: true,
                  },
                  {
                    text: "IA que cria nome e legenda automática ao enviar suas fotos",
                    highlight: false,
                  },
                  {
                    text: "SEO Local / indexação Google GRÁTIS",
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
                      ? "inline-flex items-start gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-900 ring-1 ring-emerald-500/20"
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

          <article className="flex h-full flex-col rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-white to-emerald-50/50 p-6 shadow-[0_2px_20px_rgba(0,0,0,0.03)] ring-1 ring-emerald-100 sm:p-8">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-emerald-700/80">
              Plano 2 · Recomendado
            </p>
            <h3 className="mt-2 text-[1.25rem] font-semibold tracking-tight text-zinc-900">
              Domínio .com.br + SEO Google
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
            <p className="mt-3 inline-flex w-fit items-center rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-800 ring-1 ring-emerald-500/20">
              +{APP_FEE_PCT}% de lucro mensal sobre o faturamento total
            </p>
            <ul className="mt-4 space-y-2 text-[13px] text-zinc-600">
              {(
                [
                  {
                    text: "Plano Inteligente de Migração (Apps → Site Próprio) incluso",
                    highlight: true,
                  },
                  {
                    text: "IA que cria nome e legenda automática ao enviar suas fotos",
                    highlight: false,
                  },
                  {
                    text: "SEO Local / indexação Google GRÁTIS",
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
                      ? "inline-flex items-start gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-[13px] font-semibold text-emerald-900 ring-1 ring-emerald-500/20"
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
                className={vt.btnDark}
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

        <div
          className={`${vt.card} transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(24,24,27,0.12)]`}
        >
          <Suspense
            fallback={
              <div
                className="space-y-4"
                aria-busy="true"
                aria-label="Carregando formulário"
              >
                <div className="h-4 w-40 animate-pulse rounded-full bg-zinc-100" />
                <div className="h-11 animate-pulse rounded-xl bg-zinc-100" />
                <div className="h-11 animate-pulse rounded-xl bg-zinc-100" />
                <div className="h-28 animate-pulse rounded-2xl bg-zinc-100" />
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
