"use client";

import { Check, Loader2, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import type { ConteudoSite } from "@/lib/saas/types";

type UberPublic = {
  uber_direct_enabled: boolean;
  uber_direct_mode: "demo" | "production";
  uber_pickup_address: string;
  uber_pickup_phone: string;
  uber_pickup_name: string;
  can_offer_freight?: boolean;
};

type Props = {
  siteId: string;
  content: ConteudoSite;
  storeName?: string;
  onSaved?: (uber: UberPublic) => void;
};

export function UberDirectSettingsPanel({
  siteId,
  content,
  storeName,
  onSaved,
}: Props) {
  const [enabled, setEnabled] = useState(Boolean(content.uber_direct_enabled));
  const [pickupAddress, setPickupAddress] = useState(
    content.uber_pickup_address || content.enderecoSugestao || "",
  );
  const [pickupPhone, setPickupPhone] = useState(
    content.uber_pickup_phone || content.owner_phone || "",
  );
  const [pickupName, setPickupName] = useState(
    content.uber_pickup_name || storeName || "",
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEnabled(Boolean(content.uber_direct_enabled));
    setPickupAddress(
      content.uber_pickup_address || content.enderecoSugestao || "",
    );
    setPickupPhone(content.uber_pickup_phone || content.owner_phone || "");
    setPickupName(content.uber_pickup_name || storeName || "");
  }, [content, storeName]);

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    if (enabled && (!pickupAddress.trim() || !pickupPhone.trim())) {
      setError(
        "Para ativar entregas sob demanda, informe o endereço completo e o telefone de coleta da loja.",
      );
      setSaving(false);
      return;
    }
    try {
      const res = await fetch("/api/lojista/uber-direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          siteId,
          uber_direct_enabled: enabled,
          uber_pickup_address: pickupAddress.trim(),
          uber_pickup_phone: pickupPhone.trim(),
          uber_pickup_name: pickupName.trim() || storeName || "",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        warning?: string;
        uber?: UberPublic;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível salvar.");
      }
      if (data.uber) onSaved?.(data.uber);
      setMessage(
        data.warning ||
          (enabled
            ? "Entregas sob demanda ativadas. O frete Uber Direct é calculado e despachado pela conta central MyStore."
            : "Entregas sob demanda desativadas."),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_2px_20px_rgba(0,0,0,0.03)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
            Configurações · Entregas
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-[1.15rem] font-semibold tracking-tight text-zinc-900">
            <Truck className="size-5" strokeWidth={1.5} aria-hidden />
            Entregas Uber Direct
          </h2>
          <p className="mt-1 max-w-xl text-[13px] text-zinc-500">
            Um clique para oferecer entrega sob demanda. A MyStore opera a conta
            Uber Direct central — você não precisa criar conta nem colar chaves
            de API.
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-800">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="size-4 rounded border-zinc-300"
          />
          Ativar Entregas Sob Demanda (Uber Direct)
        </label>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
          Nome no pickup
          <input
            value={pickupName}
            onChange={(e) => setPickupName(e.target.value)}
            placeholder="Nome da loja para o entregador"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
          Endereço completo de coleta
          <input
            value={pickupAddress}
            onChange={(e) => setPickupAddress(e.target.value)}
            placeholder="Rua, número, bairro, cidade, CEP"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
            required={enabled}
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
          Telefone de coleta (+55…)
          <input
            value={pickupPhone}
            onChange={(e) => setPickupPhone(e.target.value)}
            placeholder="+5514999999999"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
            required={enabled}
          />
        </label>
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
      >
        {saving ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Check className="size-4" aria-hidden />
        )}
        Salvar
      </button>

      {message ? (
        <p className="mt-3 rounded-xl bg-[#F5F5F7] px-3 py-2 text-[13px] text-zinc-600">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-800">
          {error}
        </p>
      ) : null}
    </section>
  );
}
