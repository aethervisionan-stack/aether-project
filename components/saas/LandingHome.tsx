"use client";

import Link from "next/link";
import { ArrowRight, Check, Smartphone } from "lucide-react";
import { Suspense } from "react";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";
import { vt } from "@/components/saas/VitrineShell";

const APP_FEE_PCT = 27;
const VITRINE_MONTHLY = 70;
const SAMPLE_FAT = 10_000;
const SAMPLE_APP_FEE = Math.round(SAMPLE_FAT * (APP_FEE_PCT / 100));
const SAMPLE_SAVE = SAMPLE_APP_FEE - VITRINE_MONTHLY;

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

function scrollToCriar() {
  const el = document.getElementById("criar");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Luminous Apple/Linear landing — visual only; pricing copy stays R$70 / R$20. */
export function LandingHome() {
  return (
    <>
      {/* Luminous hero */}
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
            <p className="text-[13px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
              Vitrine
            </p>
            <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-white/80 px-3.5 py-1.5 text-[12px] font-semibold text-emerald-800 shadow-[0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-sm ring-1 ring-amber-200/40">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              Selo · 0% comissão · R$&nbsp;70/mês
            </span>

            <h1 className="mt-5 text-[2rem] font-semibold tracking-tight text-zinc-900 sm:text-[2.75rem] sm:leading-[1.12]">
              Seu site ou loja profissional para vendas automáticas em minutos
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-zinc-500 sm:text-[16px]">
              Site institucional ou cardápio digital com Pix e pedidos no
              WhatsApp — sem comissão de aplicativo.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToCriar}
                className={vt.btnDark}
              >
                Criar minha vitrine
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
              <Link href="/parceiros" className={vt.btnGhost}>
                Sou parceiro
              </Link>
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-zinc-500">
              {[
                "Pix direto na conta",
                "Domínio .com.br incluso",
                "Entrega 99 automática",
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

          {/* Phone mockup + economia card */}
          <div className="relative mx-auto w-full max-w-[22rem] lg:max-w-none">
            <div className="relative mx-auto w-[min(100%,17.5rem)]">
              <div className="rounded-[2.25rem] border border-zinc-900/90 bg-zinc-900 p-2.5 shadow-[0_28px_60px_-18px_rgba(24,24,27,0.45)]">
                <div className="overflow-hidden rounded-[1.75rem] bg-white">
                  <div className="flex items-center justify-between bg-zinc-50 px-4 py-2.5">
                    <span className="text-[11px] font-semibold text-zinc-800">
                      Minha Loja
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <span className="size-1.5 rounded-full bg-emerald-500" />
                      Aberto
                    </span>
                  </div>
                  <div className="space-y-2.5 p-3.5">
                    {[
                      { nome: "Combo Casa", preco: "R$ 32" },
                      { nome: "Burger Prime", preco: "R$ 28" },
                      { nome: "Milkshake", preco: "R$ 16" },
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
                          <p className="text-[11px] tabular-nums text-zinc-500">
                            {row.preco}
                          </p>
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

            <aside
              className="absolute -right-1 bottom-6 w-[min(100%,13.5rem)] rounded-2xl border border-white/70 bg-white/90 p-4 shadow-[0_16px_40px_-12px_rgba(24,24,27,0.28)] backdrop-blur-md ring-1 ring-emerald-200/50 sm:-right-4 sm:bottom-10 lg:right-0"
              aria-label="Economia estimada"
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
                Economia
              </p>
              <p className="mt-1 text-[13px] leading-snug text-zinc-600">
                Em {brl.format(SAMPLE_FAT)}/mês nos apps
              </p>
              <p className="mt-2 text-[22px] font-semibold tabular-nums tracking-tight text-emerald-700">
                {brl.format(SAMPLE_SAVE)}
                <span className="ml-1 text-[12px] font-medium text-zinc-400">
                  /mês
                </span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                Apps {APP_FEE_PCT}% → {brl.format(SAMPLE_APP_FEE)} · Vitrine R$
                &nbsp;{VITRINE_MONTHLY}
              </p>
            </aside>
          </div>
        </div>
      </section>

      {/* Comparison Apps 27% vs Vitrine R$70 */}
      <section
        aria-label="Comparativo Apps versus Vitrine"
        className="border-b border-zinc-200/70 bg-[#F3F4F6]/80"
      >
        <div className={`${vt.container} py-10 sm:py-12`}>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
              Comparativo
            </p>
            <h2 className="mt-2 text-[1.35rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.6rem]">
              Apps {APP_FEE_PCT}% por pedido · Vitrine R$&nbsp;{VITRINE_MONTHLY}
              /mês fixos
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-zinc-500">
              Nos apps a taxa come o ticket. Na Vitrine você paga mensalidade
              fixa e fica com 100% das vendas.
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
                <p className="text-[12px] font-medium text-emerald-700">
                  Vitrine
                </p>
                <p className="mt-2 text-[2rem] font-semibold tabular-nums tracking-tight text-zinc-900">
                  R$&nbsp;{VITRINE_MONTHLY}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                  Mensalidade fixa · 0% de comissão por pedido.
                </p>
              </div>
              <p className="mt-5 text-[13px] font-medium text-emerald-800">
                Economia ~{brl.format(SAMPLE_SAVE)}/mês neste exemplo
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dark zinc affiliate banner */}
      <section className="border-b border-zinc-800 bg-zinc-950">
        <div
          className={`${vt.container} flex flex-col items-start justify-between gap-5 py-8 sm:flex-row sm:items-center sm:py-9`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-500">
              Vitrine Partners
            </p>
            <h2 className="mt-1.5 text-[1.2rem] font-semibold tracking-tight text-white sm:text-[1.35rem]">
              Ganhe R$&nbsp;20/mês eterno por cada loja ativa
            </h2>
            <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-zinc-400 sm:text-[14px]">
              Crie prévias com IA, feche no WhatsApp e receba comissão recorrente
              via Pix.
            </p>
          </div>
          <Link
            href="/parceiros"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-medium text-zinc-900 transition hover:bg-zinc-100"
          >
            Área de parceiros
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      </section>

      {/* Generator */}
      <main id="criar" className={vt.main}>
        <div>
          <h2 className={vt.title}>Monte em minutos</h2>
          <p className={`mt-2 max-w-2xl ${vt.subtitle}`}>
            Digite o nome do negócio — a IA monta site ou loja delivery pronta
            para ativar.
          </p>
        </div>
        <div className={`${vt.card} transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(24,24,27,0.12)]`}>
          <Suspense
            fallback={
              <div className="space-y-4" aria-busy="true" aria-label="Carregando formulário">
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
