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
  const [drawerOpen, setDrawerOpen] = useState(false);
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

  function applySavedSite(next: SiteRecord) {
    setSite(next);
    setLiveContent(
      withContentDefaults(next.conteudo_json, {
        cidade: next.cidade,
        estilo: next.estilo,
      }),
    );
  }

  return (
    <>
      <div className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 text-slate-900 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <p className="text-sm text-slate-500">
            {isPending ? (
              <>
                Prévia ·{" "}
                <span className="font-semibold text-slate-800">
                  {site.dominio}
                </span>
              </>
            ) : (
              <>
                Publicado ·{" "}
                <span className="font-semibold text-emerald-700">
                  {site.dominio}
                </span>
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-2xl border border-slate-200/80 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setDevice("mobile")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  device === "mobile"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500"
                }`}
                aria-pressed={device === "mobile"}
              >
                <Smartphone className="size-3.5" aria-hidden />
                Celular
              </button>
              <button
                type="button"
                onClick={() => setDevice("desktop")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  device === "desktop"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500"
                }`}
                aria-pressed={device === "desktop"}
              >
                <Monitor className="size-3.5" aria-hidden />
                Computador
              </button>
            </div>
            {isPending && (
              <button
                type="button"
                onClick={() => setCheckoutOpen(true)}
                className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm"
              >
                Ativar domínio oficial
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        className={`mx-auto transition-all duration-300 ${
          device === "mobile" ? "max-w-[430px] px-3 py-4 sm:py-6" : "w-full"
        }`}
      >
        <div
          className={
            device === "mobile"
              ? "overflow-hidden rounded-2xl border border-slate-200/80 shadow-sm"
              : undefined
          }
        >
          <GeneratedSite
            site={{ ...site, conteudo_json: content }}
            device={device}
            contentOverride={content}
            ownerMode={drawerOpen}
            onContentChange={patchContent}
          />
        </div>
      </div>

      <PersonalizarVisual
        site={site}
        content={content}
        onChange={(partial) => patchContent(partial)}
        onSiteMetaChange={(patch) =>
          setSite((prev) => ({ ...prev, ...patch }))
        }
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onSaved={applySavedSite}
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
