"use client";

import {
  MelhorarFotoStudio,
  dataUrlToFile,
} from "@/components/saas/MelhorarFotoStudio";
import { CATEGORIA_PRESETS } from "@/lib/saas/estilo-visual";
import { compressImageFile } from "@/lib/saas/compress-image";
import {
  formatBRL,
  parsePriceInput,
  type ManualCatalogDraft,
} from "@/lib/saas/commerce";
import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";

type Props = {
  categories: string[];
  onCategoriesChange: (next: string[]) => void;
  drafts: ManualCatalogDraft[];
  onDraftsChange: (next: ManualCatalogDraft[]) => void;
  disabled?: boolean;
  /** Niche for AI product photo generation */
  nicho?: string;
};

export function CategoryOrganizer({
  categories,
  onCategoriesChange,
  drafts,
  onDraftsChange,
  disabled,
  nicho,
}: Props) {
  const [newName, setNewName] = useState("");
  const [renameIndex, setRenameIndex] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");

  function togglePreset(name: string) {
    const exists = categories.some(
      (c) => c.toLowerCase() === name.toLowerCase(),
    );
    if (exists) {
      onCategoriesChange(
        categories.filter((c) => c.toLowerCase() !== name.toLowerCase()),
      );
      // Keep products but they may show under inactive cats — filter display by active
    } else {
      onCategoriesChange([...categories, name]);
    }
  }

  function addCategory() {
    const name = newName.trim();
    if (!name) return;
    if (categories.some((c) => c.toLowerCase() === name.toLowerCase())) {
      setNewName("");
      return;
    }
    onCategoriesChange([...categories, name]);
    setNewName("");
  }

  function deleteCategory(name: string) {
    onCategoriesChange(categories.filter((c) => c !== name));
    onDraftsChange(drafts.filter((d) => d.categoria !== name));
  }

  function commitRename(index: number) {
    const next = renameValue.trim();
    if (!next) {
      setRenameIndex(null);
      return;
    }
    const prev = categories[index];
    const updated = categories.map((c, i) => (i === index ? next : c));
    onCategoriesChange(updated);
    onDraftsChange(
      drafts.map((d) =>
        d.categoria === prev ? { ...d, categoria: next } : d,
      ),
    );
    setRenameIndex(null);
  }

  function addProduct(categoria: string) {
    onDraftsChange([
      ...drafts,
      {
        nome: "",
        preco: "",
        categoria,
        descricao: "",
        imagemFile: null,
        imagemPreviewUrl: undefined,
      },
    ]);
  }

  function updateDraft(globalIndex: number, patch: Partial<ManualCatalogDraft>) {
    onDraftsChange(
      drafts.map((d, i) => (i === globalIndex ? { ...d, ...patch } : d)),
    );
  }

  function removeDraft(globalIndex: number) {
    const d = drafts[globalIndex];
    if (d?.imagemPreviewUrl) URL.revokeObjectURL(d.imagemPreviewUrl);
    onDraftsChange(drafts.filter((_, i) => i !== globalIndex));
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">
          Categorias do cardápio
        </p>
        <p className="mb-2 text-xs text-slate-500">
          Marque as que quiser usar. A ordem abaixo é a ordem na loja.
        </p>
        <div className="flex flex-wrap gap-2">
          {CATEGORIA_PRESETS.map((name) => {
            const active = categories.some(
              (c) => c.toLowerCase() === name.toLowerCase(),
            );
            return (
              <label
                key={name}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={active}
                  disabled={disabled}
                  onChange={() => togglePreset(name)}
                />
                {name}
              </label>
            );
          })}
        </div>
        <div className="mt-3 flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome da nova categoria"
            className="wiz-input flex-1"
            disabled={disabled}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCategory();
              }
            }}
          />
          <button
            type="button"
            disabled={disabled || !newName.trim()}
            onClick={addCategory}
            className="rounded-2xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            + Nova
          </button>
        </div>
      </div>

      {categories.length === 0 && (
        <p className="rounded-2xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
          Marque categorias prontas ou crie uma nova para organizar os produtos.
        </p>
      )}

      {categories.map((cat, catIndex) => {
        const items = drafts
          .map((d, i) => ({ d, i }))
          .filter(({ d }) => d.categoria === cat);
        return (
          <div
            key={`${cat}-${catIndex}`}
            className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              {renameIndex === catIndex ? (
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => commitRename(catIndex)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitRename(catIndex);
                    }
                  }}
                  className="wiz-input"
                  disabled={disabled}
                />
              ) : (
                <button
                  type="button"
                  className="text-sm font-semibold text-slate-900 underline-offset-2 hover:underline"
                  onClick={() => {
                    setRenameIndex(catIndex);
                    setRenameValue(cat);
                  }}
                  disabled={disabled}
                >
                  {cat}
                </button>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={() => deleteCategory(cat)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
              >
                <Trash2 className="size-3.5" /> Excluir
              </button>
            </div>

            <div className="space-y-2">
              {items.map(({ d, i }) => (
                <div
                  key={i}
                  className="grid gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2 sm:grid-cols-2"
                >
                  <input
                    value={d.nome}
                    onChange={(e) => updateDraft(i, { nome: e.target.value })}
                    placeholder="Nome do produto"
                    className="wiz-input"
                    disabled={disabled}
                  />
                  <input
                    value={d.preco}
                    onChange={(e) => updateDraft(i, { preco: e.target.value })}
                    onBlur={() => {
                      const n = parsePriceInput(d.preco);
                      if (!d.preco.trim()) return;
                      updateDraft(i, {
                        preco: n.toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }),
                      });
                    }}
                    inputMode="decimal"
                    placeholder="Preço (ex.: 29,90)"
                    className="wiz-input"
                    disabled={disabled}
                    aria-label={`Preço — ${formatBRL(parsePriceInput(d.preco))}`}
                  />
                  <textarea
                    value={d.descricao}
                    onChange={(e) =>
                      updateDraft(i, { descricao: e.target.value })
                    }
                    placeholder="Descrição curta do produto"
                    className="wiz-input min-h-[56px] sm:col-span-2"
                    disabled={disabled}
                  />
                  <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={disabled}
                        onChange={async (e) => {
                          const raw = e.target.files?.[0];
                          e.target.value = "";
                          if (!raw) return;
                          try {
                            const file = await compressImageFile(raw);
                            if (
                              d.imagemPreviewUrl &&
                              d.imagemPreviewUrl.startsWith("blob:")
                            ) {
                              URL.revokeObjectURL(d.imagemPreviewUrl);
                            }
                            updateDraft(i, {
                              imagemFile: file,
                              imagemPreviewUrl: URL.createObjectURL(file),
                            });
                          } catch (err) {
                            window.alert(
                              err instanceof Error
                                ? err.message
                                : "Não foi possível usar esta foto.",
                            );
                          }
                        }}
                      />
                      {d.imagemPreviewUrl ? "Trocar foto" : "Adicionar foto"}
                    </label>
                    {d.imagemPreviewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={d.imagemPreviewUrl}
                        alt=""
                        className="size-9 rounded-lg object-cover"
                      />
                    )}
                    <MelhorarFotoStudio
                      compact
                      imageSrc={d.imagemPreviewUrl || null}
                      dishName={d.nome}
                      category={d.categoria || cat}
                      descricao={d.descricao}
                      nicho={nicho}
                      disabled={disabled}
                      onApply={(dataUrl) => {
                        if (
                          d.imagemPreviewUrl &&
                          d.imagemPreviewUrl.startsWith("blob:")
                        ) {
                          URL.revokeObjectURL(d.imagemPreviewUrl);
                        }
                        const file = dataUrlToFile(
                          dataUrl,
                          `produto-${i}-4k.jpg`,
                        );
                        updateDraft(i, {
                          imagemFile: file,
                          imagemPreviewUrl: dataUrl,
                        });
                      }}
                    />
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => removeDraft(i)}
                      className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                    >
                      <X className="size-3.5" /> Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={disabled}
              onClick={() => addProduct(cat)}
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-800 underline"
            >
              <Plus className="size-3.5" /> Adicionar produto em {cat}
            </button>
          </div>
        );
      })}
    </div>
  );
}
