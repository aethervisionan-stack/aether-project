"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Utensils, Wand2, Zap } from "lucide-react";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";
import { vt } from "@/components/saas/VitrineShell";

function resolvePlano(raw: string | null): "1" | "2" | null {
  const v = String(raw || "").trim();
  if (v === "1" || v === "2") return v;
  return null;
}

function resolveModo(raw: string | null): "express" | "personalizada" | null {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "express") return "express";
  if (v === "personalizada" || v === "detalhada" || v === "detalhado") {
    return "personalizada";
  }
  return null;
}

function buildHref(opts: {
  plano: "1" | "2" | null;
  modo?: "express" | "personalizada";
  ref?: string | null;
}) {
  const params = new URLSearchParams();
  if (opts.plano) params.set("plano", opts.plano);
  if (opts.modo === "express") params.set("modo", "express");
  if (opts.modo === "personalizada") params.set("modo", "personalizada");
  if (opts.ref) params.set("ref", opts.ref);
  const qs = params.toString();
  return qs ? `/criar-loja?${qs}` : "/criar-loja";
}

/** Intermediate step: plan already chosen → Express vs Personalizada → generator. */
export function CriarLojaClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const plano = resolvePlano(searchParams.get("plano"));
  const modo = resolveModo(searchParams.get("modo"));
  const ref = searchParams.get("ref");

  if (modo) {
    return (
      <main className={`${vt.main} scroll-mt-24`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
              {plano === "2"
                ? "Plano 2 · Domínio .com.br"
                : plano === "1"
                  ? "Plano 1 · Endereço gratuito"
                  : "Criar loja"}
            </p>
            <h1 className={vt.title}>
              {modo === "express"
                ? "Criação Express"
                : "Criação Personalizada"}
            </h1>
            <p className={`mt-2 max-w-2xl ${vt.subtitle}`}>
              {modo === "express"
                ? "Layout delivery em cerca de 1 minuto — estilo iFood."
                : "Fluxo completo com modelo, identidade, paleta e cardápio."}
            </p>
          </div>
          <Link
            href={buildHref({ plano, ref })}
            className={vt.btnGhost}
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
            Trocar modo
          </Link>
        </div>

        <div
          className={`${vt.card} transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(24,24,27,0.12)]`}
        >
          <SiteGeneratorForm />
        </div>
      </main>
    );
  }

  return (
    <main className={`${vt.main} scroll-mt-24`}>
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
          {plano === "2"
            ? "Plano 2 selecionado"
            : plano === "1"
              ? "Plano 1 selecionado"
              : "Monte sua loja"}
        </p>
        <h1 className={vt.title}>Como deseja criar?</h1>
        <p className={`mt-2 max-w-2xl ${vt.subtitle}`}>
          Escolha o caminho — Express em 1 minuto ou personalização completa.
          {plano
            ? " O plano que você escolheu já vai junto."
            : " Você pode escolher o plano depois no formulário."}
        </p>
      </div>

      <div className="mx-auto grid max-w-3xl gap-3">
        <button
          type="button"
          onClick={() =>
            router.push(buildHref({ plano, modo: "express", ref }))
          }
          className="rounded-2xl border border-zinc-900 bg-zinc-900 px-5 py-5 text-left text-white shadow-sm transition hover:bg-zinc-800"
        >
          <span className="mb-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-300">
            <Zap className="size-3.5" aria-hidden />
            1 minuto
          </span>
          <span className="block text-lg font-semibold tracking-tight">
            Criação Express — Estilo iFood
          </span>
          <span className="mt-1 block text-sm text-zinc-300">
            Layout delivery neutro. Sem paleta nem estilo — só o essencial para
            publicar.
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            router.push(buildHref({ plano, modo: "personalizada", ref }))
          }
          className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 px-5 py-5 text-left transition hover:border-zinc-300 hover:bg-white"
        >
          <span className="mb-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            <Wand2 className="size-3.5" aria-hidden />
            Completo
          </span>
          <span className="flex items-center gap-2 text-lg font-semibold tracking-tight text-zinc-900">
            <Utensils className="size-4 text-zinc-500" aria-hidden />
            Criação Personalizada
          </span>
          <span className="mt-1 block text-sm text-zinc-500">
            Fluxo com modelo, identidade, paleta, estilo e cardápio organizado.
          </span>
        </button>
      </div>

      <div className="mx-auto max-w-3xl">
        <Link href="/#criar" className={`${vt.btnGhost} mt-2`}>
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
          Voltar aos planos
        </Link>
      </div>
    </main>
  );
}
