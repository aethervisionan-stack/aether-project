"use client";

import { Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { Icon3D } from "@/components/ui/Icon3D";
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
  const [tone, setTone] = useState<"ok" | "warn">("ok");
  const [justAdded, setJustAdded] = useState<string | null>(null);

  useEffect(() => {
    setCoupons(initialCoupons);
  }, [initialCoupons]);

  function addCoupon() {
    const nextCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const amount = Number(String(value).replace(",", "."));
    if (!nextCode || !Number.isFinite(amount) || amount <= 0) {
      setTone("warn");
      setMsg("Informe o código e o desconto.");
      return;
    }
    if (kind === "percent" && amount > 90) {
      setTone("warn");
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
    setJustAdded(nextCode);
    setTone("ok");
    setMsg(`${nextCode} entrou na lista. Toque em Salvar cupons para publicar no checkout.`);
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
      setJustAdded(null);
      setTone("ok");
      setMsg("Cupons salvos. O checkout da vitrine valida o código na hora.");
    } catch (err) {
      setTone("warn");
      setMsg(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4">
      <h2 className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-tight text-zinc-950">
        <Icon3D icon={Ticket} variant="amber" />
        Cupons Promocionais
      </h2>
      <p className="mt-1 text-[13px] font-medium leading-relaxed text-zinc-700">
        Crie códigos como VOLTA10 ou SEXTOU. O cliente aplica no checkout da vitrine.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-2 min-[520px]:grid-cols-2 min-[900px]:grid-cols-[1fr_7rem_7rem_auto]">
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
          <option value="percent">%</option>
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
              className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 ${
                justAdded === coupon.code ? "bg-emerald-50" : ""
              }`}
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
                  className="min-h-11 text-[12px] font-semibold text-zinc-700"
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
                  className="min-h-11 text-[12px] font-semibold text-zinc-600"
                >
                  Remover
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] font-medium text-zinc-600">
          Nenhum cupom ainda. Cadastre VOLTA10 ou SEXTOU para a próxima campanha.
        </p>
      )}
      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-40 min-[520px]:w-auto"
      >
        {saving ? "Salvando…" : "Salvar cupons"}
      </button>
      {msg ? (
        <p
          className={`mt-2 rounded-xl px-3 py-2 text-[13px] font-semibold ${
            tone === "ok"
              ? "bg-emerald-50 text-emerald-950"
              : "bg-amber-50 text-amber-950"
          }`}
        >
          {msg}
        </p>
      ) : null}
    </section>
  );
}
