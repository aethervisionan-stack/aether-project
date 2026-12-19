"use client";

import { Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { UberPickupAddressFields } from "@/components/saas/UberPickupAddressFields";
import { formatBRL } from "@/lib/saas/commerce";
import type { NeighborhoodFee } from "@/lib/saas/delivery-ops";
import type { OwnDeliveryFeeType } from "@/lib/saas/flexible-delivery";
import type { ConteudoSite } from "@/lib/saas/types";

type DeliveryPublic = {
  uber_direct_enabled: boolean;
  uber_direct_mode: "demo" | "production";
  uber_pickup_address: string;
  uber_pickup_phone: string;
  uber_pickup_name: string;
  delivery_mode: string;
  own_delivery_fee_type: OwnDeliveryFeeType;
  own_delivery_fixed_fee: number;
  own_delivery_estimated_minutes: number;
  own_delivery_enabled?: boolean;
  pickup_enabled?: boolean;
  own_delivery_free_threshold?: number;
  own_delivery_eta_min?: number;
  own_delivery_eta_max?: number;
  can_offer_freight?: boolean;
  offers_uber?: boolean;
  offers_own?: boolean;
  offers_pickup?: boolean;
  uber_direct_coming_soon?: boolean;
};

type Props = {
  siteId: string;
  content: ConteudoSite;
  storeName?: string;
  horario: string;
  onHorarioChange: (value: string) => void;
  onSaved?: (uber: DeliveryPublic) => void;
  onOpsSaved?: (ops: {
    delivery_neighborhoods: NeighborhoodFee[];
    delivery_default_fee: number;
    frete_gratis_min: number;
    own_delivery_fee_type: "fixed" | "by_neighborhood";
    horarioFuncionamento: string;
  }) => void;
};

function moneyInput(value: string): number {
  const n = Number(String(value).replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function UberDirectSettingsPanel({
  siteId,
  content,
  storeName,
  horario,
  onHorarioChange,
  onSaved,
  onOpsSaved,
}: Props) {
  const [ownEnabled, setOwnEnabled] = useState(
    content.own_delivery_enabled !== false,
  );
  const [pickupEnabled, setPickupEnabled] = useState(
    content.pickup_enabled !== false,
  );
  const [feeMode, setFeeMode] = useState<"fixed" | "by_neighborhood">(
    content.own_delivery_fee_type === "by_neighborhood"
      ? "by_neighborhood"
      : "fixed",
  );
  const [fixedFee, setFixedFee] = useState(
    content.own_delivery_fixed_fee
      ? String((content.own_delivery_fixed_fee / 100).toFixed(2))
      : "",
  );
  const [rows, setRows] = useState<NeighborhoodFee[]>(
    content.delivery_neighborhoods || [],
  );
  const [bairro, setBairro] = useState("");
  const [taxa, setTaxa] = useState("");
  const [defaultFee, setDefaultFee] = useState(
    content.delivery_default_fee > 0 ? String(content.delivery_default_fee) : "",
  );
  const [freeMin, setFreeMin] = useState(() => {
    const brl =
      content.frete_gratis_min ||
      (content.own_delivery_free_threshold || 0) / 100;
    return brl > 0 ? String(brl) : "";
  });
  const [etaMin, setEtaMin] = useState(content.own_delivery_eta_min || 30);
  const [etaMax, setEtaMax] = useState(content.own_delivery_eta_max || 45);
  const [pickupAddress, setPickupAddress] = useState(
    content.uber_pickup_address || content.enderecoSugestao || "",
  );
  const [pickupPhone, setPickupPhone] = useState(
    content.uber_pickup_phone || content.owner_phone || "",
  );
  const [pickupComplete, setPickupComplete] = useState(false);
  const [pickupName, setPickupName] = useState(
    content.uber_pickup_name || storeName || "",
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setOwnEnabled(content.own_delivery_enabled !== false);
    setPickupEnabled(content.pickup_enabled !== false);
    setFeeMode(
      content.own_delivery_fee_type === "by_neighborhood"
        ? "by_neighborhood"
        : "fixed",
    );
    setFixedFee(
      content.own_delivery_fixed_fee
        ? String((content.own_delivery_fixed_fee / 100).toFixed(2))
        : "",
    );
    setRows(content.delivery_neighborhoods || []);
    setDefaultFee(
      content.delivery_default_fee > 0 ? String(content.delivery_default_fee) : "",
    );
    const brl =
      content.frete_gratis_min ||
      (content.own_delivery_free_threshold || 0) / 100;
    setFreeMin(brl > 0 ? String(brl) : "");
    setEtaMin(content.own_delivery_eta_min || 30);
    setEtaMax(content.own_delivery_eta_max || 45);
    setPickupAddress(
      content.uber_pickup_address || content.enderecoSugestao || "",
    );
    setPickupPhone(content.uber_pickup_phone || content.owner_phone || "");
    setPickupName(content.uber_pickup_name || storeName || "");
  }, [content, storeName]);

  function addRow() {
    const name = bairro.trim();
    const value = moneyInput(taxa);
    if (!name || !Number.isFinite(value) || value < 0 || !taxa.trim()) {
      setError("Informe o bairro e a taxa.");
      return;
    }
    setRows((prev) => {
      const key = name.toLowerCase();
      const next = prev.filter((row) => row.bairro.toLowerCase() !== key);
      return [...next, { bairro: name, taxa: Number(value.toFixed(2)) }];
    });
    setBairro("");
    setTaxa("");
    setError(null);
  }

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    if (
      (ownEnabled || pickupEnabled) &&
      (!pickupComplete || !pickupAddress.trim())
    ) {
      setError(
        "Preencha o endereço completo da loja (CEP, rua, número, bairro, cidade, UF) e o telefone.",
      );
      setSaving(false);
      return;
    }
    const freeBrl = moneyInput(freeMin);
    const fixedCents = Math.round(moneyInput(fixedFee) * 100);
    try {
      const logistics = await fetch("/api/lojista/uber-direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          siteId,
          own_delivery_enabled: ownEnabled,
          pickup_enabled: pickupEnabled,
          own_delivery_fee_type: feeMode,
          own_delivery_fixed_fee: Math.max(0, fixedCents),
          own_delivery_free_threshold: Math.round(freeBrl * 100),
          own_delivery_eta_min: Math.max(5, Math.round(etaMin)),
          own_delivery_eta_max: Math.max(5, Math.round(etaMax)),
          own_delivery_estimated_minutes: Math.max(5, Math.round(etaMax)),
          uber_pickup_address: pickupAddress.trim(),
          uber_pickup_phone: pickupPhone.trim(),
          uber_pickup_name: pickupName.trim() || storeName || "",
          uber_direct_coming_soon: true,
          force_uber_off: true,
        }),
      });
      const logisticsData = (await logistics.json()) as {
        ok?: boolean;
        error?: string;
        uber?: DeliveryPublic;
      };
      if (!logistics.ok || !logisticsData.ok) {
        throw new Error(logisticsData.error || "Não foi possível salvar a entrega.");
      }

      const fees = await fetch("/api/lojista/operacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          delivery_neighborhoods: rows,
          delivery_default_fee: moneyInput(defaultFee),
          frete_gratis_min: freeBrl,
          own_delivery_fee_type: feeMode,
        }),
      });
      const feesData = (await fees.json()) as { ok?: boolean; error?: string };
      if (!fees.ok || !feesData.ok) {
        throw new Error(feesData.error || "Não foi possível salvar as taxas.");
      }

      const form = new FormData();
      form.append("id", siteId);
      form.append(
        "conteudo_json",
        JSON.stringify({ horarioFuncionamento: horario.trim() }),
      );
      const hours = await fetch("/api/update-site", { method: "POST", body: form });
      const hoursData = (await hours.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!hours.ok) {
        throw new Error(hoursData.error || "Não foi possível salvar o horário.");
      }

      if (logisticsData.uber) onSaved?.(logisticsData.uber);
      onOpsSaved?.({
        delivery_neighborhoods: rows,
        delivery_default_fee: moneyInput(defaultFee),
        frete_gratis_min: freeBrl,
        own_delivery_fee_type: feeMode,
        horarioFuncionamento: horario.trim(),
      });
      setMessage("Entregas, taxas e horários salvos. O checkout já usa esses valores.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
      <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
        🛵 Entregas, Taxas por Bairro & Horários
      </h2>
      <p className="mt-1 text-[13px] font-medium leading-relaxed text-zinc-700">
        Ative os jeitos de receber o pedido, escolha a cobrança do frete e informe o horário da loja.
      </p>

      <div className="mt-4 grid gap-2 min-[520px]:grid-cols-2">
        <label className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-zinc-200 px-3 py-2 text-[13px] font-semibold text-zinc-950">
          Entrega Própria / Motoboy
          <input
            type="checkbox"
            checked={ownEnabled}
            onChange={(e) => setOwnEnabled(e.target.checked)}
            className="size-4 rounded border-zinc-300"
          />
        </label>
        <label className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-zinc-200 px-3 py-2 text-[13px] font-semibold text-zinc-950">
          Retirada no Balcão
          <input
            type="checkbox"
            checked={pickupEnabled}
            onChange={(e) => setPickupEnabled(e.target.checked)}
            className="size-4 rounded border-zinc-300"
          />
        </label>
      </div>

      {ownEnabled ? (
        <div className="mt-4 space-y-3">
          <p className="text-[13px] font-semibold text-zinc-950">Cobrança do frete</p>
          <div className="grid gap-2 min-[520px]:grid-cols-2">
            <button
              type="button"
              onClick={() => setFeeMode("fixed")}
              className={`min-h-11 rounded-full px-3 text-[13px] font-semibold ${
                feeMode === "fixed"
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-300 bg-white text-zinc-950"
              }`}
            >
              Taxa Fixa
            </button>
            <button
              type="button"
              onClick={() => setFeeMode("by_neighborhood")}
              className={`min-h-11 rounded-full px-3 text-[13px] font-semibold ${
                feeMode === "by_neighborhood"
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-300 bg-white text-zinc-950"
              }`}
            >
              Taxa por Bairro
            </button>
          </div>

          {feeMode === "fixed" ? (
            <label className="block text-[13px] font-semibold text-zinc-950">
              Taxa fixa (R$)
              <input
                value={fixedFee}
                onChange={(e) => setFixedFee(e.target.value)}
                placeholder="Ex.: 6,00"
                inputMode="decimal"
                className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
              />
            </label>
          ) : (
            <div>
              <div className="grid gap-2 min-[520px]:grid-cols-[1fr_8rem_auto]">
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
                          setRows((prev) =>
                            prev.filter((item) => item.bairro !== row.bairro),
                          )
                        }
                        className="text-[12px] font-semibold text-zinc-600"
                      >
                        Remover
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[13px] font-medium text-zinc-600">
                  Nenhum bairro cadastrado ainda.
                </p>
              )}
              <label className="mt-3 block text-[13px] font-semibold text-zinc-950">
                Taxa padrão para outros bairros
                <input
                  value={defaultFee}
                  onChange={(e) => setDefaultFee(e.target.value)}
                  placeholder="Ex.: 8"
                  inputMode="decimal"
                  className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
                />
              </label>
            </div>
          )}

          <label className="block text-[13px] font-semibold text-zinc-950">
            Frete grátis acima de R$
            <input
              value={freeMin}
              onChange={(e) => setFreeMin(e.target.value)}
              placeholder="Ex.: 80"
              inputMode="decimal"
              className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
            />
          </label>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 min-[520px]:grid-cols-3">
        <label className="block text-[13px] font-semibold text-zinc-950 min-[520px]:col-span-3 min-[900px]:col-span-1">
          Horário de funcionamento
          <input
            type="text"
            value={horario}
            onChange={(e) => onHorarioChange(e.target.value)}
            placeholder="Ex.: Seg a Dom · 18h às 23h"
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          />
        </label>
        <label className="block text-[13px] font-semibold text-zinc-950">
          ETA mínimo (min)
          <input
            type="number"
            min={5}
            max={240}
            value={etaMin}
            onChange={(e) => setEtaMin(Number(e.target.value) || 30)}
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          />
        </label>
        <label className="block text-[13px] font-semibold text-zinc-950">
          ETA máximo (min)
          <input
            type="number"
            min={5}
            max={240}
            value={etaMax}
            onChange={(e) => setEtaMax(Number(e.target.value) || 45)}
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          />
        </label>
      </div>

      <div className="mt-4 space-y-3">
        <label className="block text-[13px] font-semibold text-zinc-950">
          Nome da loja para o entregador
          <input
            value={pickupName}
            onChange={(e) => setPickupName(e.target.value)}
            placeholder="Nome da loja"
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          />
        </label>
        <UberPickupAddressFields
          key={`${content.uber_pickup_address || ""}|${content.uber_pickup_phone || ""}`}
          initialAddress={
            content.uber_pickup_address || content.enderecoSugestao || ""
          }
          initialPhone={content.uber_pickup_phone || content.owner_phone || ""}
          onChange={({ addressLine, phone, complete }) => {
            setPickupAddress(addressLine);
            setPickupPhone(phone);
            setPickupComplete(complete);
          }}
        />
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-50 min-[520px]:w-auto"
      >
        {saving ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Check className="size-4" aria-hidden />
        )}
        Salvar entregas e horários
      </button>

      {message ? (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-[13px] font-semibold text-emerald-950">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-800">
          {error}
        </p>
      ) : null}

      <p className="mt-4 text-[12px] font-medium leading-relaxed text-zinc-500">
        99 Entregas e Uber Direct entram depois, sem configuração extra neste card.
      </p>
    </section>
  );
}
