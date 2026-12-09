"use client";

import {
  Check,
  Loader2,
  Bike,
  Sparkles,
  Truck,
  Store,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AjudaLabel } from "@/components/saas/AjudaTooltip";
import { UberPickupAddressFields } from "@/components/saas/UberPickupAddressFields";
import { AJUDA } from "@/lib/saas/ajuda-copy";
import type { ConteudoSite } from "@/lib/saas/types";
import type { OwnDeliveryFeeType } from "@/lib/saas/flexible-delivery";
import { formatBRL } from "@/lib/saas/commerce";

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
  onSaved?: (uber: DeliveryPublic) => void;
};

export function UberDirectSettingsPanel({
  siteId,
  content,
  storeName,
  onSaved,
}: Props) {
  const [ownEnabled, setOwnEnabled] = useState(
    content.own_delivery_enabled !== false,
  );
  const [pickupEnabled, setPickupEnabled] = useState(
    content.pickup_enabled !== false,
  );
  const [ownFeeType, setOwnFeeType] = useState<OwnDeliveryFeeType>(
    content.own_delivery_fee_type || "fixed",
  );
  const [ownFeeCents, setOwnFeeCents] = useState(
    content.own_delivery_fixed_fee || 600,
  );
  const [freeThresholdCents, setFreeThresholdCents] = useState(
    content.own_delivery_free_threshold || 6000,
  );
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
    setOwnFeeType(content.own_delivery_fee_type || "fixed");
    setOwnFeeCents(content.own_delivery_fixed_fee || 600);
    setFreeThresholdCents(content.own_delivery_free_threshold || 6000);
    setEtaMin(content.own_delivery_eta_min || 30);
    setEtaMax(content.own_delivery_eta_max || 45);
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
    try {
      const res = await fetch("/api/lojista/uber-direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          siteId,
          own_delivery_enabled: ownEnabled,
          pickup_enabled: pickupEnabled,
          own_delivery_fee_type: ownFeeType,
          own_delivery_fixed_fee: Math.max(0, Math.round(ownFeeCents)),
          own_delivery_free_threshold: Math.max(
            0,
            Math.round(freeThresholdCents),
          ),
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
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        warning?: string;
        uber?: DeliveryPublic;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível salvar.");
      }
      if (data.uber) {
        onSaved?.(data.uber);
      }
      setMessage(
        data.warning ||
          "Logística salva. Métodos ativos: Entrega Própria e Retirada. 99 Entregas e Uber Direct em breve.",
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
            Configurações · Logística & Entrega
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-[1.15rem] font-semibold tracking-tight text-zinc-900">
            <Truck className="size-5" strokeWidth={1.5} aria-hidden />
            Logística & Entrega
          </h2>
          <p className="mt-1 max-w-xl text-[13px] text-zinc-500">
            Ative Entrega Própria e Retirada. Entregas automáticas parceiras
            entram quando a homologação for liberada na assinatura.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <div
          className={`rounded-2xl border p-4 ${
            ownEnabled
              ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900"
              : "border-zinc-200 bg-white"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bike className="size-5 text-zinc-800" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="text-[14px] font-semibold text-zinc-900">
                  Entrega Própria / Motoboy Local
                </p>
                <span className="mt-0.5 inline-block rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                  Ativo agora
                </span>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium text-zinc-600">
              <input
                type="checkbox"
                checked={ownEnabled}
                onChange={(e) => setOwnEnabled(e.target.checked)}
                className="size-4 rounded border-zinc-300"
              />
              Ativar
            </label>
          </div>
          {ownEnabled ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
                Tipo de taxa
                <select
                  value={ownFeeType}
                  onChange={(e) =>
                    setOwnFeeType(e.target.value as OwnDeliveryFeeType)
                  }
                  className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
                >
                  <option value="fixed">Taxa fixa</option>
                  <option value="by_neighborhood">Por bairro</option>
                  <option value="free">Sempre grátis</option>
                </select>
              </label>
              {ownFeeType !== "free" ? (
                <>
                  <label className="block text-[12px] font-medium text-zinc-600">
                    Taxa fixa (R$)
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={(ownFeeCents / 100).toFixed(2)}
                      onChange={(e) => {
                        const brl = Number(e.target.value);
                        setOwnFeeCents(
                          Number.isFinite(brl) ? Math.round(brl * 100) : 0,
                        );
                      }}
                      className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
                    />
                    <span className="mt-1 block text-[11px] text-zinc-400">
                      Ex.: {formatBRL(6)}
                    </span>
                  </label>
                  <label className="block text-[12px] font-medium text-zinc-600">
                    Frete grátis a partir de (R$)
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={(freeThresholdCents / 100).toFixed(0)}
                      onChange={(e) => {
                        const brl = Number(e.target.value);
                        setFreeThresholdCents(
                          Number.isFinite(brl) ? Math.round(brl * 100) : 0,
                        );
                      }}
                      className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
                    />
                    <span className="mt-1 block text-[11px] text-zinc-400">
                      Ex.: {formatBRL(60)} · 0 = desliga o limiar
                    </span>
                  </label>
                </>
              ) : null}
              <label className="block text-[12px] font-medium text-zinc-600">
                <AjudaLabel texto={AJUDA.tempoEntregaPropria} light>
                  ETA mínimo (min)
                </AjudaLabel>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={etaMin}
                  onChange={(e) => setEtaMin(Number(e.target.value) || 30)}
                  className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
                />
              </label>
              <label className="block text-[12px] font-medium text-zinc-600">
                ETA máximo (min)
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={etaMax}
                  onChange={(e) => setEtaMax(Number(e.target.value) || 45)}
                  className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
                />
                <span className="mt-1 block text-[11px] text-zinc-400">
                  Cliente vê ~{Math.min(etaMin, etaMax)}–{Math.max(etaMin, etaMax)}{" "}
                  min
                </span>
              </label>
            </div>
          ) : null}
        </div>

        <div
          className={`rounded-2xl border p-4 ${
            pickupEnabled
              ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900"
              : "border-zinc-200 bg-white"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Store className="size-5 text-zinc-800" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="text-[14px] font-semibold text-zinc-900">
                  Retirada no Balcão / Loja
                </p>
                <span className="mt-0.5 inline-block rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                  Ativo agora
                </span>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium text-zinc-600">
              <input
                type="checkbox"
                checked={pickupEnabled}
                onChange={(e) => setPickupEnabled(e.target.checked)}
                className="size-4 rounded border-zinc-300"
              />
              Ativar
            </label>
          </div>
          <p className="mt-3 text-[12px] leading-snug text-zinc-500">
            Grátis para o cliente. O endereço da loja aparece no checkout na
            hora da retirada.
          </p>
        </div>
      </div>

      <div
        aria-disabled
        className="relative mt-3 cursor-not-allowed overflow-hidden rounded-2xl border border-zinc-200/90 bg-gradient-to-br from-zinc-50 via-white to-zinc-100/80 p-5 opacity-95"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900/90 text-white">
              <Sparkles className="size-5" strokeWidth={1.5} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold tracking-tight text-zinc-800 sm:text-[15px]">
                Entregas Automáticas Parceiras: 99 Entregas & Uber Direct (Em
                Breve)
              </p>
              <span className="mt-1.5 inline-block rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 ring-1 ring-amber-200/70">
                Em breve
              </span>
            </div>
          </div>
        </div>
        <p className="mt-3 max-w-2xl text-[12px] leading-relaxed text-zinc-500 sm:text-[13px]">
          Em homologação junto às parceiras. Incluso na mensalidade de R$70/mês
          — libera automaticamente na assinatura, sem custo extra nem
          configuração manual no painel.
        </p>
        <button
          type="button"
          disabled
          className="mt-4 inline-flex h-9 cursor-not-allowed items-center rounded-xl border border-zinc-200 bg-white/80 px-3 text-[12px] font-medium text-zinc-400"
        >
          Indisponível no momento
        </button>
      </div>

      <div className="mt-5 space-y-3">
        <p className="text-[12px] font-medium text-zinc-700">
          Endereço da loja (retirada / entrega própria)
        </p>
        <label className="block text-[12px] font-medium text-zinc-600">
          Nome da loja para o entregador
          <input
            value={pickupName}
            onChange={(e) => setPickupName(e.target.value)}
            placeholder="Nome da loja"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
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
        className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
      >
        {saving ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Check className="size-4" aria-hidden />
        )}
        Salvar logística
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
