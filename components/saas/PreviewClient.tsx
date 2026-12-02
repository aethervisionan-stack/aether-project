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
  const [ownerMode, setOwnerMode] = useState(false);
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

  function patchContent(partial: Partial<ConteudoSite> | ConteudoSite) {
    setLiveContent((prev) =>
      withContentDefaults(
        { ...prev, ...partial },
        { cidade: site.cidade, estilo: site.estilo },
      ),
    );
  }

  return (
    <>
      {isPending && (
        <div className="sticky top-0 z-50 border-b border-teal-400/20 bg-[#071018]/95 text-[#e8eef5] backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <p className="text-sm leading-snug">
                Prévia gratuita · ative{" "}
                <strong className="font-semibold">{site.dominio}</strong> e publique
                sua marca no Google
              </p>
              <div className="flex flex-wrap items-center gap-2">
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
                <button
                  type="button"
                  onClick={() =>
                    patchContent({
                      tipoSite:
                        content.tipoSite === "completo"
                          ? "vitrine"
                          : "completo",
                    })
                  }
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/10"
                >
                  Alternar Modo{" "}
                  {content.tipoSite === "completo" ? "Vitrine" : "Completo"}
                </button>
                <button
                  type="button"
                  onClick={() => setOwnerMode((v) => !v)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    ownerMode
                      ? "bg-amber-300 text-slate-900"
                      : "border border-white/15 bg-white/5 text-white"
                  }`}
                >
                  Modo Edição (Dono)
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(true)}
                  className="agency-pulse-cta rounded-full bg-[linear-gradient(120deg,#5eead4,#fde68a)] px-4 py-2 text-sm font-bold text-[#042f2e]"
                >
                  Ativar Meu Domínio Oficial (R$ 150 + R$ 50/mês)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!isPending && (
        <div className="border-b border-emerald-500/25 bg-emerald-950 text-emerald-50">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm sm:px-6">
            <span>Domínio ativo · {site.dominio} publicado com sucesso.</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  patchContent({
                    tipoSite:
                      content.tipoSite === "completo" ? "vitrine" : "completo",
                  })
                }
                className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold"
              >
                Alternar Modo{" "}
                {content.tipoSite === "completo" ? "Vitrine" : "Completo"}
              </button>
              <button
                type="button"
                onClick={() => setOwnerMode((v) => !v)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  ownerMode ? "bg-amber-300 text-slate-900" : "bg-white/10"
                }`}
              >
                Modo Edição (Dono)
              </button>
            </div>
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
            ownerMode={ownerMode}
            onContentChange={patchContent}
          />
        </div>
      </div>

      <PersonalizarVisual
        content={content}
        onChange={(partial) => patchContent(partial)}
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
