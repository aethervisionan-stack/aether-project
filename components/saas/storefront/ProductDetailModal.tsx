"use client";

import { Minus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";
import { nichePhotoFallback } from "@/lib/saas/niche-photos";
import {
  defaultAddonsForNiche,
  type CatalogAddon,
} from "@/lib/saas/niche-themes";
import { ProductBadgePill } from "@/components/saas/storefront/ProductBadges";

export type ProductModalItem = {
  id: string;
  nome: string;
  descricao?: string;
  preco: number;
  photoUrl?: string;
  imagemUrl?: string;
  destaque?: boolean;
  badge?: string | null;
  categoria?: string;
  adicionais?: CatalogAddon[];
};

export function ProductDetailModal({
  item,
  open,
  onClose,
  onAdd,
  nicho,
  accent,
  index = 0,
  addLabel,
}: {
  item: ProductModalItem | null;
  open: boolean;
  onClose: () => void;
  onAdd: (payload: {
    item: ProductModalItem;
    qty: number;
    addons: CatalogAddon[];
    notes: string;
  }) => void;
  nicho?: string | null;
  accent?: string;
  index?: number;
  /** Override CTA (e.g. service booking) */
  addLabel?: string;
}) {
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const addons = useMemo(
    () => defaultAddonsForNiche(nicho, item?.adicionais),
    [nicho, item?.adicionais],
  );

  useEffect(() => {
    if (!open || !item) return;
    setQty(1);
    setNotes("");
    setSelected({});
  }, [open, item]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !item) return null;

  const photoRaw = String(item.photoUrl || item.imagemUrl || "").trim();
  const photo = photoRaw || nichePhotoFallback(nicho);
  const chosenAddons = addons.filter((a) => selected[a.id]);
  const addonsTotal = chosenAddons.reduce((s, a) => s + a.preco, 0);
  const lineTotal = (item.preco + addonsTotal) * qty;
  const accentColor = accent || "var(--niche-primary, #DC2626)";

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 sm:items-center"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white text-zinc-900 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={item.nome}
      >
        <div className="relative aspect-[16/10] bg-zinc-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            className="h-full w-full object-cover"
            onError={(e) => {
              const img = e.currentTarget;
              const next = nichePhotoFallback(nicho, img.currentSrc || photo);
              if (img.src !== next) img.src = next;
            }}
          />
          <ProductBadgePill
            destaque={item.destaque}
            badge={item.badge}
            index={index}
            categoria={item.categoria}
          />
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2 shadow-sm"
            aria-label="Fechar"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <h3 className="text-lg font-bold tracking-tight">{item.nome}</h3>
            {item.descricao ? (
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">
                {item.descricao}
              </p>
            ) : null}
            <p className="mt-2 text-xl font-bold" style={{ color: accentColor }}>
              {formatBRL(item.preco)}
            </p>
          </div>

          {addons.length > 0 ? (
            <div>
              <p className="text-sm font-semibold text-zinc-800">Adicionais</p>
              <ul className="mt-2 space-y-2">
                {addons.map((addon) => {
                  const checked = Boolean(selected[addon.id]);
                  return (
                    <li key={addon.id}>
                      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 px-3 py-2.5 text-sm transition hover:bg-zinc-50">
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelected((prev) => ({
                                ...prev,
                                [addon.id]: !prev[addon.id],
                              }))
                            }
                            className="size-4 rounded border-zinc-300"
                          />
                          <span className="font-medium text-zinc-800">
                            {addon.nome}
                          </span>
                        </span>
                        <span className="tabular-nums text-zinc-500">
                          {addon.preco > 0
                            ? `+ ${formatBRL(addon.preco)}`
                            : "Grátis"}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <label className="block text-sm font-semibold text-zinc-700">
            Observações
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: sem cebola, ponto da carne…"
              className="mt-1 min-h-[72px] w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm font-normal outline-none focus:border-zinc-400"
            />
          </label>

          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-3 rounded-full border border-zinc-200 px-2 py-1">
              <button
                type="button"
                className="rounded-full p-1.5 hover:bg-zinc-100"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Diminuir quantidade"
              >
                <Minus className="size-4" />
              </button>
              <span className="w-6 text-center text-sm font-bold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                className="rounded-full p-1.5 hover:bg-zinc-100"
                onClick={() => setQty((q) => q + 1)}
                aria-label="Aumentar quantidade"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onAdd({ item, qty, addons: chosenAddons, notes });
                onClose();
              }}
              className="inline-flex h-12 flex-1 items-center justify-center rounded-xl px-4 text-sm font-bold text-white shadow-sm transition hover:brightness-110"
              style={{ background: accentColor }}
            >
              {addLabel
                ? `${addLabel} · ${formatBRL(lineTotal)}`
                : `Adicionar · ${formatBRL(lineTotal)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
