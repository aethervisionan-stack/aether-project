"use client";

import { Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { GeneratedSite } from "@/components/saas/GeneratedSite";
import {
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
  persistAfiliadoRefClient,
  pricingForAfiliadoRef,
  readAfiliadoRefClient,
} from "@/lib/saas/afiliados";
import { isStatusPrevia } from "@/lib/saas/previas";
import {
  withContentDefaults,
  type SiteRecord,
} from "@/lib/saas/types";

export function PreviaPublicClient({ initialSite }: { initialSite: SiteRecord }) {
  const router = useRouter();
  const search = useSearchParams();
  const [site] = useState(initialSite);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const content = useMemo(
    () =>
      withContentDefaults(site.conteudo_json, {
        cidade: site.cidade,
        estilo: site.estilo,
      }),
    [site],
  );

  const refFromSite = normalizeAfiliadoCodigo(content.afiliado_ref);
  const refFromQuery = normalizeAfiliadoCodigo(
    search.get("ref") || search.get("afiliado") || "",
  );

  useEffect(() => {
    const codigo =
      (isAfiliadoCodigoAtivo(refFromQuery) && refFromQuery) ||
      (isAfiliadoCodigoAtivo(refFromSite) && refFromSite) ||
      "";
    if (codigo) persistAfiliadoRefClient(codigo);
  }, [refFromQuery, refFromSite]);

  const afiliadoRef =
    (isAfiliadoCodigoAtivo(refFromQuery) && refFromQuery) ||
    (isAfiliadoCodigoAtivo(refFromSite) && refFromSite) ||
    readAfiliadoRefClient();
  const pricing = pricingForAfiliadoRef(afiliadoRef);
  const stillPrevia = isStatusPrevia(site.status_pagamento);

  useEffect(() => {
    if (search.get("ativar") === "1") {
      void handleAtivar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot on mount query
  }, []);

  async function handleAtivar() {
    setActivating(true);
    setError(null);
    try {
      if (afiliadoRef) persistAfiliadoRefClient(afiliadoRef);

      // Promote path: if still preview, send client to real preview/checkout
      // with affiliate ref preserved. Affiliate can also complete wizard first.
      if (stillPrevia) {
        const res = await fetch("/api/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteId: site.id,
            dominio: site.dominio,
            nomeEmpresa: site.nome_empresa,
            afiliado_ref: afiliadoRef || undefined,
          }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (res.ok && data.url) {
          window.location.href = data.url;
          return;
        }
        // Checkout may reject preview status — fall back to /preview for domain/edit.
        router.push(
          `/preview/${site.id}${
            afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
          }`,
        );
        return;
      }

      router.push(
        `/preview/${site.id}${
          afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
        }`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível iniciar a ativação.",
      );
      setActivating(false);
    }
  }

  return (
    <div className="relative min-h-dvh bg-[#F5F5F7]">
      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex w-full max-w-lg items-center gap-2 rounded-2xl bg-zinc-900/95 px-3 py-2.5 text-white shadow-lg shadow-black/20 ring-1 ring-white/10 backdrop-blur-md sm:gap-3 sm:px-4">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10">
            <Sparkles className="size-4" strokeWidth={1.5} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-white/55">
              Prévia
            </p>
            <p className="truncate text-[13px] text-white/85">
              Site demonstrativo · {pricing.bannerHtmlParts.preco} p/ ativar
            </p>
          </div>
          <button
            type="button"
            disabled={activating}
            onClick={() => void handleAtivar()}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-semibold text-zinc-900 transition hover:bg-zinc-100 disabled:opacity-60 sm:px-4"
          >
            {activating ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
            ) : null}
            Gostei! Quero ativar
          </button>
        </div>
      </div>

      <div className="pt-20 sm:pt-24">
        <GeneratedSite site={site} device="mobile" contentOverride={content} />
      </div>

      {error ? (
        <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-lg rounded-2xl bg-red-600 px-4 py-3 text-[13px] text-white shadow-lg">
            {error}{" "}
            <Link
              href={`/preview/${site.id}`}
              className="underline underline-offset-2"
            >
              Abrir prévia completa
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
