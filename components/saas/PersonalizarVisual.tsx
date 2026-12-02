"use client";

import { formatBRL, tipoSiteFromModo } from "@/lib/saas/commerce";
import {
  ARQUITETURAS,
  PALETAS,
  paletteFromPreset,
  type ArquiteturaSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import type { ConteudoSite } from "@/lib/saas/types";
import { Palette, X } from "lucide-react";
import { useState } from "react";

type Tab = "visual" | "modo" | "cardapio" | "pix";

type Props = {
  content: ConteudoSite;
  onChange: (next: Partial<ConteudoSite>) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const TABS: { id: Tab; label: string }[] = [
  { id: "visual", label: "Visual & Cores" },
  { id: "modo", label: "Alternar Modo Site | Modo Loja" },
  { id: "cardapio", label: "Editar Cardápio/Preços" },
  { id: "pix", label: "Chave Pix e Entrega" },
];

export function PersonalizarVisual({
  content,
  onChange,
  open: openProp,
  onOpenChange,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const setOpen = (v: boolean) => {
    onOpenChange?.(v);
    if (openProp === undefined) setInternalOpen(v);
  };
  const [tab, setTab] = useState<Tab>("visual");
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
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm"
      >
        <Palette className="size-4" aria-hidden />
        Personalizar & Editar Site
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-900/40 p-0 sm:items-stretch sm:justify-end sm:p-0"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-slate-200/80 bg-white text-slate-900 shadow-sm sm:h-full sm:rounded-none sm:rounded-l-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold tracking-tight">
                Personalizar & Editar
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-slate-100 p-2"
                aria-label="Fechar"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3 py-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    tab === t.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-50 text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {tab === "visual" && (
                <>
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                      Arquitetura
                    </p>
                    <div className="space-y-2">
                      {ARQUITETURAS.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => applyArquitetura(a.id)}
                          className={`w-full rounded-2xl border px-3 py-3 text-left text-sm transition ${
                            content.arquitetura === a.id
                              ? "border-slate-900 shadow-sm"
                              : "border-slate-200/80 bg-slate-50"
                          }`}
                        >
                          <span className="font-semibold">{a.title}</span>
                          <span className="mt-1 block text-xs text-slate-500">
                            {a.blurb}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                      Cores
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {PALETAS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          title={p.title}
                          onClick={() => applyPaleta(p.id)}
                          className={`size-9 rounded-full border-2 ${
                            content.paletaPreset === p.id
                              ? "border-slate-900"
                              : "border-white shadow-sm"
                          }`}
                          style={{ background: p.primary }}
                        />
                      ))}
                      <label className="relative size-9 overflow-hidden rounded-full border-2 border-dashed border-slate-300">
                        <input
                          type="color"
                          value={custom}
                          onChange={(e) => {
                            setCustom(e.target.value);
                            applyPaleta("custom", e.target.value);
                          }}
                          className="absolute inset-0 opacity-0"
                        />
                        <span
                          className="block size-full"
                          style={{ background: custom }}
                        />
                      </label>
                    </div>
                  </div>
                </>
              )}

              {tab === "modo" && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-500">
                    Troca a experiência completa da prévia — Site ou Loja, nunca
                    os dois juntos.
                  </p>
                  {(["site", "loja"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        onChange({
                          modoPrincipal: mode,
                          tipoSite: tipoSiteFromModo(mode),
                          recursosVendas:
                            mode === "loja"
                              ? Array.from(
                                  new Set([
                                    ...content.recursosVendas.filter(
                                      (r) => r !== "loja",
                                    ),
                                    "loja" as const,
                                    "galeria_faq" as const,
                                  ]),
                                )
                              : content.recursosVendas.filter(
                                  (r) => r !== "loja",
                                ),
                        })
                      }
                      className={`w-full rounded-2xl border px-4 py-4 text-left ${
                        content.modoPrincipal === mode
                          ? "border-slate-900 shadow-sm"
                          : "border-slate-200/80 bg-slate-50"
                      }`}
                    >
                      <span className="block font-semibold">
                        {mode === "site"
                          ? "Modo Site"
                          : "Modo Loja / Delivery"}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {mode === "site"
                          ? "Institucional e serviços — sem carrinho."
                          : "Cardápio, carrinho e Pix — sem Sobre/Como Funciona."}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {tab === "cardapio" && (
                <div className="space-y-3">
                  {content.catalogo.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200/80 p-3"
                    >
                      <input
                        value={item.nome}
                        onChange={(e) =>
                          onChange({
                            catalogo: content.catalogo.map((c) =>
                              c.id === item.id
                                ? { ...c, nome: e.target.value }
                                : c,
                            ),
                          })
                        }
                        className="wiz-input mb-2"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.01"
                          value={item.preco}
                          onChange={(e) =>
                            onChange({
                              catalogo: content.catalogo.map((c) =>
                                c.id === item.id
                                  ? {
                                      ...c,
                                      preco:
                                        Number.parseFloat(e.target.value) || 0,
                                    }
                                  : c,
                              ),
                            })
                          }
                          className="wiz-input w-28"
                        />
                        <span className="text-xs text-slate-400">
                          {formatBRL(item.preco)}
                        </span>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        catalogo: [
                          ...content.catalogo,
                          {
                            id: `edit-${Date.now()}`,
                            nome: "Novo item",
                            descricao: "",
                            preco: 29.9,
                            categoria: "Mais Pedidos",
                            destaque: false,
                          },
                        ],
                      })
                    }
                    className="text-sm font-semibold text-slate-800 underline"
                  >
                    + Adicionar item
                  </button>
                </div>
              )}

              {tab === "pix" && (
                <div className="space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium">
                      Chave Pix
                    </span>
                    <input
                      value={content.chavePix}
                      onChange={(e) => onChange({ chavePix: e.target.value })}
                      placeholder="CPF, CNPJ, e-mail ou telefone"
                      className="wiz-input"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium">
                      Endereço / área de entrega
                    </span>
                    <input
                      value={content.enderecoSugestao}
                      onChange={(e) =>
                        onChange({ enderecoSugestao: e.target.value })
                      }
                      className="wiz-input"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium">
                      Horário
                    </span>
                    <input
                      value={content.horarioFuncionamento}
                      onChange={(e) =>
                        onChange({ horarioFuncionamento: e.target.value })
                      }
                      className="wiz-input"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
