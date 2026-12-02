"use client";

import { useState } from "react";
import { CheckoutModal } from "@/components/saas/CheckoutModal";
import { GeneratedSite } from "@/components/saas/GeneratedSite";
import type { SiteRecord } from "@/lib/saas/types";

export function PreviewClient({ initialSite }: { initialSite: SiteRecord }) {
  const [site, setSite] = useState(initialSite);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const isPending = site.status_pagamento === "pendente";

  return (
    <>
      {isPending && (
        <div className="sticky top-0 z-50 border-b border-amber-500/30 bg-[#142018] text-[#f4f7f5]">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-sm leading-snug">
              Prévia gratuita do seu site — Ative seu domínio agora por{" "}
              <strong className="font-semibold">R$ 150 + R$ 50/mês</strong>
            </p>
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="shrink-0 rounded-full bg-[linear-gradient(120deg,#7dffc8,#ffe08a)] px-4 py-2 text-sm font-bold text-[#06221f]"
            >
              Publicar Meu Site Agora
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

      <GeneratedSite site={site} />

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
