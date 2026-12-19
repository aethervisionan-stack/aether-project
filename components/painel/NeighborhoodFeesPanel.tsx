"use client";

import { useEffect, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";
import type { NeighborhoodFee } from "@/lib/saas/delivery-ops";

export function NeighborhoodFeesPanel({
  siteId,
  initialNeighborhoods,
  initialDefaultFee,
  initialFreeMin,
}: {
  siteId: string;
  initialNeighborhoods: NeighborhoodFee[];
  initialDefaultFee: number;
  initialFreeMin: number;
}) {
  const [rows, setRows] = useState<NeighborhoodFee[]>(initialNeighborhoods);
  const [bairro, setBairro] = useState("");
  const [taxa, setTaxa] = useState("");
  const [defaultFee, setDefaultFee] = useState(
    initialDefaultFee > 0 ? String(initialDefaultFee) : "",
  );
  const [freeMin, setFreeMin] = useState(
    initialFreeMin > 0 ? String(initialFreeMin) : "",
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setRows(initialNeighborhoods);
    setDefaultFee(initialDefaultFee > 0 ? String(initialDefaultFee) : "");
    setFreeMin(initialFreeMin > 0 ? String(initialFreeMin) : "");
  }, [initialNeighborhoods, initialDefaultFee, initialFreeMin]);

  function addRow() {
    const name = bairro.trim();
    const value = Number(String(taxa).replace(",", "."));
    if (!name || !Number.isFinite(value) || value < 0) {
      setMsg("Informe o bairro e a taxa.");
      return;
    }
    setRows((prev) => {
      const key = name.toLowerCase();
      const next = prev.filter((row) => row.bairro.toLowerCase() !== key);
      return [...next, { bairro: name, taxa: Number(value.toFixed(2)) }];
    });
    setBairro("");
    setTaxa("");
    setMsg(null);
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/lojista/operacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          delivery_neighborhoods: rows,
          delivery_default_fee: Number(String(defaultFee).replace(",", ".")) || 0,
          frete_gratis_min: Number(String(freeMin).replace(",", ".")) || 0,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível salvar as taxas.");
      }
      setMsg("Tabela de bairros salva. O checkout da vitrine já usa esses valores.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4">
      <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
        📍 Tabela de Taxas de Entrega por Bairro
      </h2>
      <p className="mt-1 text-[13px] font-semibold leading-relaxed text-zinc-950">
        Cadastre o bairro e o valor. No checkout o cliente escolhe o bairro e o frete entra no total.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_8rem_auto]">
        <input
          value={bairro}
          onChange={(e) => setBairro(e.target.value)}
          placeholder="Bairro, ex.: Centro"
          className="min-h-11 rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
        />
        <input
          value={taxa}
          onChange={(e) => setTaxa(e.target.value)}
          placeholder="R$ 5,00"
          inputMode="decimal"
          className="min-h-11 rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
        />
        <button
          type="button"
          onClick={addRow}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white"
        >
          Adicionar
        </button>
      </div>
      {rows.length ? (
        <ul className="mt-3 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
          {rows.map((row) => (
            <li
              key={row.bairro}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <span className="text-[14px] font-semibold text-zinc-950">
                {row.bairro} = {formatBRL(row.taxa)}
              </span>
              <button
                type="button"
                onClick={() =>
                  setRows((prev) => prev.filter((item) => item.bairro !== row.bairro))
                }
                className="text-[12px] font-semibold text-zinc-600"
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] font-semibold text-zinc-600">
          Nenhum bairro cadastrado. A loja segue com a taxa fixa até você salvar a tabela.
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px] font-semibold text-zinc-950">
          Taxa padrão para outros bairros
          <input
            value={defaultFee}
            onChange={(e) => setDefaultFee(e.target.value)}
            placeholder="Ex.: 8"
            inputMode="decimal"
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          />
        </label>
        <label className="block text-[13px] font-semibold text-zinc-950">
          Pedido mínimo para Frete Grátis
          <input
            value={freeMin}
            onChange={(e) => setFreeMin(e.target.value)}
            placeholder="Ex.: 80"
            inputMode="decimal"
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          />
        </label>
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-40"
      >
        {saving ? "Salvando…" : "Salvar taxas de entrega"}
      </button>
      {msg ? (
        <p className="mt-2 text-[13px] font-semibold text-zinc-950">{msg}</p>
      ) : null}
    </section>
  );
}
