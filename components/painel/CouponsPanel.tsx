"use client";

import { useEffect, useState } from "react";
import {
  couponLabel,
  type StoreCoupon,
} from "@/lib/saas/delivery-ops";

export function CouponsPanel({
  siteId,
  initialCoupons,
}: {
  siteId: string;
  initialCoupons: StoreCoupon[];
}) {
  const [coupons, setCoupons] = useState<StoreCoupon[]>(initialCoupons);
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<"percent" | "fixed">("percent");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setCoupons(initialCoupons);
  }, [initialCoupons]);

  function addCoupon() {
    const nextCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const amount = Number(String(value).replace(",", "."));
    if (!nextCode || !Number.isFinite(amount) || amount <= 0) {
      setMsg("Informe o código e o desconto.");
      return;
    }
    if (kind === "percent" && amount > 90) {
      setMsg("O desconto em % vai até 90.");
      return;
    }
    setCoupons((prev) => {
      const rest = prev.filter((row) => row.code !== nextCode);
      return [
        ...rest,
        { code: nextCode, kind, value: Number(amount.toFixed(2)), active: true },
      ];
    });
    setCode("");
    setValue("");
    setMsg(null);
  }

  async function save(next = coupons) {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/lojista/operacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, store_coupons: next }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        store_coupons?: StoreCoupon[];
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível salvar os cupons.");
      }
      if (data.store_coupons) setCoupons(data.store_coupons);
      setMsg("Cupons salvos. O checkout da vitrine valida o código na hora.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4">
      <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
        Cupons Promocionais
      </h2>
      <p className="mt-1 text-[13px] font-semibold leading-relaxed text-zinc-950">
        Crie códigos como VOLTA10 ou SEXTOU. O cliente aplica no checkout da vitrine.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_8rem_7rem_auto]">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="VOLTA10"
          className="min-h-11 rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value === "fixed" ? "fixed" : "percent")}
          className="min-h-11 rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
        >
          <option value="percent">% </option>
          <option value="fixed">R$</option>
        </select>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={kind === "percent" ? "10" : "10,00"}
          inputMode="decimal"
          className="min-h-11 rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
        />
        <button
          type="button"
          onClick={addCoupon}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white"
        >
          Adicionar
        </button>
      </div>
      {coupons.length ? (
        <ul className="mt-3 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
          {coupons.map((coupon) => (
            <li
              key={coupon.code}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
            >
              <span className="text-[14px] font-semibold text-zinc-950">
                {coupon.code} · {couponLabel(coupon)} ·{" "}
                {coupon.active ? "ativo" : "pausado"}
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCoupons((prev) =>
                      prev.map((row) =>
                        row.code === coupon.code
                          ? { ...row, active: !row.active }
                          : row,
                      ),
                    )
                  }
                  className="text-[12px] font-semibold text-zinc-700"
                >
                  {coupon.active ? "Pausar" : "Ativar"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCoupons((prev) =>
                      prev.filter((row) => row.code !== coupon.code),
                    )
                  }
                  className="text-[12px] font-semibold text-zinc-600"
                >
                  Remover
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] font-semibold text-zinc-600">
          Nenhum cupom ainda. Cadastre VOLTA10 para a recompra dos clientes sumidos.
        </p>
      )}
      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-40"
      >
        {saving ? "Salvando…" : "Salvar cupons"}
      </button>
      {msg ? (
        <p className="mt-2 text-[13px] font-semibold text-zinc-950">{msg}</p>
      ) : null}
    </section>
  );
}
