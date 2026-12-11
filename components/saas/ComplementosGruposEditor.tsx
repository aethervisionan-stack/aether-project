"use client";

import { Plus, Trash2 } from "lucide-react";
import type { ComplementGroup } from "@/lib/saas/commerce";
import { parsePriceInput } from "@/lib/saas/commerce";
import {
  emptyComplementGroup,
  presetComplementGroup,
} from "@/lib/saas/complementos";

function freshId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ComplementosGruposEditor({
  groups,
  onChange,
  disabled,
}: {
  groups: ComplementGroup[];
  onChange: (next: ComplementGroup[]) => void;
  disabled?: boolean;
}) {
  function patchGroup(id: string, patch: Partial<ComplementGroup>) {
    onChange(groups.map((group) => (group.id === id ? { ...group, ...patch } : group)));
  }

  function addPreset(kind: "adicionais" | "ponto" | "borda" | "bebida") {
    onChange([...groups, presetComplementGroup(kind)]);
  }

  return (
    <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-2.5">
      <p className="text-[12px] font-semibold text-zinc-950">
        🍔 Complementos & Opções do Produto (Padrão Delivery)
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => addPreset("adicionais")}
          className="rounded-full border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-800"
        >
          + Grupo de Adicionais
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => addPreset("ponto")}
          className="rounded-full border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-800"
        >
          + Ponto da Carne
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => addPreset("borda")}
          className="rounded-full border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-800"
        >
          + Borda Recheada
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => addPreset("bebida")}
          className="rounded-full border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-800"
        >
          + Bebida do Combo
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange([...groups, emptyComplementGroup()])}
          className="rounded-full bg-zinc-950 px-2 py-1 text-[11px] font-semibold text-white"
        >
          + Grupo
        </button>
      </div>
      {groups.map((group) => (
        <div key={group.id} className="space-y-2 rounded-lg border border-zinc-100 bg-zinc-50 p-2">
          <div className="flex items-center gap-2">
            <input
              value={group.titulo}
              disabled={disabled}
              onChange={(event) => patchGroup(group.id, { titulo: event.target.value })}
              placeholder="Título do grupo"
              className="h-8 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 text-[12px] font-semibold"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(groups.filter((row) => row.id !== group.id))}
              className="rounded-lg p-1.5 text-zinc-400 hover:text-red-600"
              aria-label="Excluir grupo"
            >
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-zinc-700">
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={group.obrigatorio}
                disabled={disabled}
                onChange={(event) => {
                  const obrigatorio = event.target.checked;
                  patchGroup(group.id, {
                    obrigatorio,
                    min: obrigatorio ? Math.max(1, group.min) : group.min,
                  });
                }}
              />
              {group.obrigatorio ? "Obrigatório" : "Opcional"}
            </label>
            <label className="inline-flex items-center gap-1">
              Mín
              <input
                type="number"
                min={0}
                max={30}
                disabled={disabled}
                value={group.min}
                onChange={(event) =>
                  patchGroup(group.id, { min: Number(event.target.value) || 0 })
                }
                className="h-7 w-12 rounded border border-zinc-200 bg-white px-1"
              />
            </label>
            <label className="inline-flex items-center gap-1">
              Máx
              <input
                type="number"
                min={1}
                max={30}
                disabled={disabled}
                value={group.max}
                onChange={(event) =>
                  patchGroup(group.id, { max: Number(event.target.value) || 1 })
                }
                className="h-7 w-12 rounded border border-zinc-200 bg-white px-1"
              />
            </label>
          </div>
          <ul className="space-y-1">
            {group.opcoes.map((option) => (
              <li key={option.id} className="flex items-center gap-1">
                <input
                  value={option.nome}
                  disabled={disabled}
                  onChange={(event) =>
                    patchGroup(group.id, {
                      opcoes: group.opcoes.map((row) =>
                        row.id === option.id ? { ...row, nome: event.target.value } : row,
                      ),
                    })
                  }
                  placeholder="Nome da opção"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 text-[12px]"
                />
                <input
                  value={String(option.preco)}
                  disabled={disabled}
                  inputMode="decimal"
                  onChange={(event) =>
                    patchGroup(group.id, {
                      opcoes: group.opcoes.map((row) =>
                        row.id === option.id
                          ? { ...row, preco: parsePriceInput(event.target.value) }
                          : row,
                      ),
                    })
                  }
                  aria-label="Preço extra"
                  className="h-8 w-16 rounded-lg border border-zinc-200 bg-white px-2 text-[12px]"
                />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    patchGroup(group.id, {
                      opcoes: group.opcoes.map((row) =>
                        row.id === option.id ? { ...row, pausado: !row.pausado } : row,
                      ),
                    })
                  }
                  className={`h-8 rounded-lg px-2 text-[10px] font-semibold ${
                    option.pausado
                      ? "bg-amber-100 text-amber-950"
                      : "bg-emerald-50 text-emerald-900"
                  }`}
                >
                  {option.pausado ? "Pausada" : "Ativa"}
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    patchGroup(group.id, {
                      opcoes: group.opcoes.filter((row) => row.id !== option.id),
                    })
                  }
                  className="rounded-lg p-1 text-zinc-400 hover:text-red-600"
                  aria-label="Excluir opção"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              patchGroup(group.id, {
                opcoes: [
                  ...group.opcoes,
                  { id: freshId("opt"), nome: "", preco: 0 },
                ],
              })
            }
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-700"
          >
            <Plus className="size-3" aria-hidden />
            Opção
          </button>
        </div>
      ))}
    </div>
  );
}
