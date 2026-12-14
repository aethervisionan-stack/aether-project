"use client";

import { Minus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatBRL, type CatalogAddon, type ComplementGroup } from "@/lib/saas/commerce";
import { nichePhotoFallback } from "@/lib/saas/niche-photos";
import { defaultAddonsForNiche } from "@/lib/saas/niche-themes";
import {
  complementsExtraTotal,
  groupSelectionCount,
  missingRequiredGroups,
  resolveComplementGroups,
  selectedComplements,
  type SelectedComplement,
} from "@/lib/saas/complementos";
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
  complementos_grupos?: ComplementGroup[];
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
    complementos: SelectedComplement[];
  }) => void;
  nicho?: string | null;
  accent?: string;
  index?: number;
  /** Override CTA (e.g. service booking) */
  addLabel?: string;
}) {
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [qtyByOption, setQtyByOption] = useState<Record<string, number>>({});
  const [missingIds, setMissingIds] = useState<string[]>([]);

  const groups = useMemo(() => {
    if (item?.complementos_grupos?.length) {
      return resolveComplementGroups(item);
    }
    return resolveComplementGroups({
      adicionais: defaultAddonsForNiche(nicho, item?.adicionais),
    });
  }, [item, nicho]);

  useEffect(() => {
    if (!open || !item) return;
    setQty(1);
    setNotes("");
    setQtyByOption({});
    setMissingIds([]);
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
  const chosen = selectedComplements(groups, qtyByOption);
  const addonsTotal = complementsExtraTotal(chosen);
  const lineTotal = (item.preco + addonsTotal) * qty;
  const accentColor = accent || "var(--niche-primary, #DC2626)";
  const chosenAddons: CatalogAddon[] = chosen.map((row) => ({
    id: row.opcaoId,
    nome: row.qty > 1 ? `${row.qty}× ${row.nome}` : row.nome,
    preco: row.preco * row.qty,
  }));

  function setOptionQty(group: ComplementGroup, optionId: string, nextQty: number) {
    setQtyByOption((prev) => {
      const current = { ...prev };
      const option = group.opcoes.find((row) => row.id === optionId);
      if (!option || option.pausado) return prev;
      const single = group.max <= 1;
      if (single) {
        for (const row of group.opcoes) current[row.id] = 0;
        const turningOff = (prev[optionId] || 0) > 0 && nextQty <= 0;
        current[optionId] = turningOff && !group.obrigatorio ? 0 : nextQty > 0 ? 1 : 0;
        return current;
      }
      const others = groupSelectionCount(group, prev) - (prev[optionId] || 0);
      const capped = Math.max(0, Math.min(nextQty, Math.max(0, group.max - others)));
      current[optionId] = capped;
      return current;
    });
    setMissingIds((prev) => prev.filter((id) => id !== group.id));
  }

  function tryAdd() {
    if (!item) return;
    const missing = missingRequiredGroups(groups, qtyByOption);
    if (missing.length) {
      setMissingIds(missing.map((group) => group.id));
      const node = document.getElementById(`grupo-${missing[0].id}`);
      node?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    onAdd({ item, qty, addons: chosenAddons, notes, complementos: chosen });
    onClose();
  }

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

          {groups.map((group) => {
            const active = group.opcoes.filter((option) => !option.pausado);
            if (!active.length) return null;
            const count = groupSelectionCount(group, qtyByOption);
            const min = group.obrigatorio ? Math.max(1, group.min || 1) : group.min || 0;
            const missing = missingIds.includes(group.id);
            const single = group.max <= 1;
            return (
              <section
                key={group.id}
                id={`grupo-${group.id}`}
                className={`rounded-2xl border p-3 ${
                  missing ? "border-amber-400 bg-amber-50" : "border-zinc-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">{group.titulo}</p>
                    <p className="text-[12px] text-zinc-500">
                      {group.obrigatorio
                        ? min === group.max
                          ? `Escolha ${min}`
                          : `Escolha de ${min} a ${group.max}`
                        : `Escolha até ${group.max}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        group.obrigatorio
                          ? "bg-red-50 text-red-700"
                          : "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {group.obrigatorio ? "Obrigatório" : "Opcional"}
                    </span>
                    <p className="mt-1 text-[11px] font-semibold tabular-nums text-zinc-500">
                      {count} de {group.max}
                    </p>
                  </div>
                </div>
                <ul className="mt-2 space-y-2">
                  {active.map((option) => {
                    const optionQty = qtyByOption[option.id] || 0;
                    return (
                      <li
                        key={option.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3 py-2.5"
                      >
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          onClick={() =>
                            setOptionQty(
                              group,
                              option.id,
                              single ? (optionQty ? 0 : 1) : optionQty + 1,
                            )
                          }
                        >
                          <span className="block text-sm font-medium text-zinc-900">
                            {option.nome}
                          </span>
                          <span className="text-[12px] tabular-nums text-zinc-500">
                            {option.preco > 0 ? `+ ${formatBRL(option.preco)}` : "Grátis"}
                          </span>
                        </button>
                        {single ? (
                          <input
                            type="radio"
                            name={group.id}
                            checked={optionQty > 0}
                            onChange={() => setOptionQty(group, option.id, 1)}
                            className="size-4"
                            aria-label={option.nome}
                          />
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              className="rounded-full border border-zinc-200 p-1"
                              onClick={() => setOptionQty(group, option.id, optionQty - 1)}
                              aria-label={`Diminuir ${option.nome}`}
                            >
                              <Minus className="size-3.5" />
                            </button>
                            <span className="w-4 text-center text-sm font-bold tabular-nums">
                              {optionQty}
                            </span>
                            <button
                              type="button"
                              className="rounded-full border border-zinc-200 p-1"
                              onClick={() => setOptionQty(group, option.id, optionQty + 1)}
                              aria-label={`Aumentar ${option.nome}`}
                            >
                              <Plus className="size-3.5" />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {missing ? (
                  <p className="mt-2 text-[12px] font-medium text-amber-800">
                    Escolha pelo menos {min} {min === 1 ? "opção" : "opções"} neste grupo.
                  </p>
                ) : null}
              </section>
            );
          })}

          <label className="block text-sm font-semibold text-zinc-700">
            Observações
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: tirar cebola, enviar maionese à parte"
              className="mt-1 min-h-[72px] w-full rounded-xl border border-zinc-200 px-3 py-2 text-base font-normal outline-none focus:border-zinc-400"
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
              onClick={tryAdd}
              className="inline-flex h-12 flex-1 items-center justify-center rounded-xl px-4 text-sm font-bold text-white shadow-sm transition hover:brightness-110"
              style={{ background: accentColor }}
            >
              {addLabel
                ? `${addLabel} • ${formatBRL(lineTotal)}`
                : `Adicionar • ${formatBRL(lineTotal)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
