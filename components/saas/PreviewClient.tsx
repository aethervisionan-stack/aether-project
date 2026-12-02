"use client";

import { Monitor, Smartphone } from "lucide-react";
import { useMemo, useState } from "react";
import { CheckoutModal } from "@/components/saas/CheckoutModal";
import { GeneratedSite } from "@/components/saas/GeneratedSite";
import { PersonalizarVisual } from "@/components/saas/PersonalizarVisual";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

export function PreviewClient({ initialSite }: { initialSite: SiteRecord }) {
  const [site, setSite] = useState(initialSite);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [liveContent, setLiveContent] = useState<ConteudoSite>(() =>
    withContentDefaults(initialSite.conteudo_json, {
      cidade: initialSite.cidade,
      estilo: initialSite.estilo,
    }),
  );
  const isPending = site.status_pagamento === "pendente";

  const content = useMemo(
    () =>
      withContentDefaults(liveContent, {
        cidade: site.cidade,
        estilo: site.estilo,
      }),
    [liveContent, site.cidade, site.estilo],
  );

  return (
    <>
      {isPending && (
        <div className="sticky top-0 z-50 border-b border-teal-400/20 bg-[#071018]/95 text-[#e8eef5] backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              <p className="text-sm leading-snug">
                Prévia gratuita · ative{" "}
                <strong className="font-semibold">{site.dominio}</strong> e publique
                sua marca no Google
              </p>
              <div className="inline-flex rounded-full border border-white/10 bg-white/5 p-1">
                <button
                  type="button"
                  onClick={() => setDevice("mobile")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    device === "mobile"
                      ? "bg-white text-slate-900"
                      : "text-white/70 hover:text-white"
                  }`}
                  aria-pressed={device === "mobile"}
                >
                  <Smartphone className="size-3.5" aria-hidden />
                  Celular
                </button>
                <button
                  type="button"
                  onClick={() => setDevice("desktop")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    device === "desktop"
                      ? "bg-white text-slate-900"
                      : "text-white/70 hover:text-white"
                  }`}
                  aria-pressed={device === "desktop"}
                >
                  <Monitor className="size-3.5" aria-hidden />
                  Computador
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="agency-pulse-cta shrink-0 rounded-full bg-[linear-gradient(120deg,#5eead4,#fde68a)] px-4 py-2.5 text-sm font-bold text-[#042f2e]"
            >
              Ativar Meu Domínio Oficial (R$ 150 + R$ 50/mês)
            </button>
          </div>
        </div>
      )}

      {!isPending && (
        <div className="border-b border-emerald-500/25 bg-emerald-950 text-emerald-50">
          <div className="mx-auto max-w-6xl px-4 py-2.5 text-sm sm:px-6">
            Domínio ativo · {site.dominio} publicado com sucesso.
          </div>
        </div>
      )}

      <div
        className={`mx-auto transition-all duration-300 ${
          device === "mobile" ? "max-w-[430px] px-3 py-4 sm:py-6" : "w-full"
        }`}
      >
        <div
          className={
            device === "mobile"
              ? "overflow-hidden rounded-[1.75rem] border border-slate-800/20 shadow-[0_30px_80px_rgba(7,16,24,0.25)] ring-1 ring-black/5"
              : undefined
          }
        >
          <GeneratedSite
            site={{ ...site, conteudo_json: content }}
            device={device}
            contentOverride={content}
          />
        </div>
      </div>

      <PersonalizarVisual
        content={content}
        onChange={(partial) => {
          setLiveContent((prev) =>
            withContentDefaults(
              { ...prev, ...partial },
              { cidade: site.cidade, estilo: site.estilo },
            ),
          );
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        siteId={site.id}
        dominio={site.dominio}
        onClose={() => setCheckoutOpen(false)}
        onPublished={() => {
          setSite((prev) => ({ ...prev, status_pagamento: "ativo" }));
          setCheckoutOpen(false);
        }}
      />
    </>
  );
}
