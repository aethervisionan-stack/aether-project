"use client";

import { Palette, X } from "lucide-react";
import { useState } from "react";
import {
  ARQUITETURAS,
  PALETAS,
  paletteFromPreset,
  type ArquiteturaSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import type { ConteudoSite } from "@/lib/saas/types";

type Props = {
  content: ConteudoSite;
  onChange: (next: Partial<ConteudoSite>) => void;
};

export function PersonalizarVisual({ content, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(content.corPrimaria);

  function applyArquitetura(arquitetura: ArquiteturaSite) {
    onChange({ arquitetura });
  }

  function applyPaleta(paletaPreset: PaletaPreset, customHex?: string) {
    const colors = paletteFromPreset(
      paletaPreset,
      paletaPreset === "custom" ? customHex || custom : undefined,
    );
    onChange({
      paletaPreset,
      corPrimaria: colors.primary,
      corSecundaria: colors.secondary,
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-full border border-slate-700/40 bg-[#0b1220] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-black/25"
      >
        <Palette className="size-4" aria-hidden />
        Personalizar Visual
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[85] flex items-end justify-center bg-black/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#0b1220] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="text-base font-semibold">Personalizar Visual</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-white/10 p-2"
                aria-label="Fechar"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/50">
                  Arquitetura
                </p>
                <div className="space-y-2">
                  {ARQUITETURAS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => applyArquitetura(a.id)}
                      className={`w-full rounded-xl border px-3 py-3 text-left text-sm transition ${
                        content.arquitetura === a.id
                          ? "border-teal-400 bg-teal-400/10"
                          : "border-white/10 bg-white/5"
                      }`}
                    >
                      <span className="font-semibold">{a.title}</span>
                      <span className="mt-1 block text-xs text-white/55">
                        {a.blurb}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/50">
                  Cor
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {PALETAS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPaleta(p.id)}
                      className={`rounded-xl border px-3 py-3 text-left text-xs font-semibold ${
                        content.paletaPreset === p.id
                          ? "border-teal-400"
                          : "border-white/10 bg-white/5"
                      }`}
                    >
                      <span className="mb-2 flex gap-1">
                        <span
                          className="size-4 rounded-full"
                          style={{ background: p.primary }}
                        />
                        <span
                          className="size-4 rounded-full"
                          style={{ background: p.secondary }}
                        />
                      </span>
                      {p.title}
                    </button>
                  ))}
                  <label
                    className={`rounded-xl border px-3 py-3 text-xs font-semibold ${
                      content.paletaPreset === "custom"
                        ? "border-teal-400"
                        : "border-white/10 bg-white/5"
                    }`}
                  >
                    Cor da marca
                    <input
                      type="color"
                      value={custom}
                      className="mt-2 h-8 w-full cursor-pointer rounded border-0 bg-transparent"
                      onChange={(e) => {
                        setCustom(e.target.value);
                        applyPaleta("custom", e.target.value);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
