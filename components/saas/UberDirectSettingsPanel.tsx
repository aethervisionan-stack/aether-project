"use client";

import { Check, Loader2, Bike, Sparkles, Truck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import type { ConteudoSite } from "@/lib/saas/types";
import type {
  OwnDeliveryFeeType,
  StoreDeliveryMode,
} from "@/lib/saas/flexible-delivery";
import { formatBRL } from "@/lib/saas/commerce";

type DeliveryPublic = {
  uber_direct_enabled: boolean;
  uber_direct_mode: "demo" | "production";
  uber_pickup_address: string;
  uber_pickup_phone: string;
  uber_pickup_name: string;
  delivery_mode: StoreDeliveryMode | "";
  own_delivery_fee_type: OwnDeliveryFeeType;
  own_delivery_fixed_fee: number;
  own_delivery_estimated_minutes: number;
  can_offer_freight?: boolean;
  offers_uber?: boolean;
  offers_own?: boolean;
};

type Props = {
  siteId: string;
  content: ConteudoSite;
  storeName?: string;
  onSaved?: (uber: DeliveryPublic) => void;
};

const MODE_CARDS: {
  id: StoreDeliveryMode;
  title: string;
  badge?: string;
  desc: string;
  icon: typeof Truck;
}[] = [
  {
    id: "uber_auto",
    title: "Entrega Automática via Uber",
    badge: "Recomendado",
    desc: "Entregador automático após o pagamento. O cliente paga a corrida ao finalizar o pedido.",
    icon: Sparkles,
  },
  {
    id: "own_delivery",
    title: "Entrega Própria",
    desc: "Seus entregadores. Defina taxa fixa, por bairro ou grátis, com tempo estimado.",
    icon: Bike,
  },
  {
    id: "both",
    title: "Uber + Entrega Própria (O cliente escolhe)",
    desc: "Na tela de pagamento o cliente escolhe entre entrega da loja ou Entrega Automática via Uber.",
    icon: Users,
  },
];

function resolveInitialMode(content: ConteudoSite): StoreDeliveryMode {
  if (
    content.delivery_mode === "uber_auto" ||
    content.delivery_mode === "own_delivery" ||
    content.delivery_mode === "both"
  ) {
    return content.delivery_mode;
  }
  return content.uber_direct_enabled ? "uber_auto" : "uber_auto";
}

export function UberDirectSettingsPanel({
  siteId,
  content,
  storeName,
  onSaved,
}: Props) {
  const [mode, setMode] = useState<StoreDeliveryMode>(() =>
    resolveInitialMode(content),
  );
  const [ownFeeType, setOwnFeeType] = useState<OwnDeliveryFeeType>(
    content.own_delivery_fee_type || "fixed",
  );
  const [ownFeeCents, setOwnFeeCents] = useState(
    content.own_delivery_fixed_fee || 899,
  );
  const [ownEta, setOwnEta] = useState(
    content.own_delivery_estimated_minutes || 40,
  );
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
    setMode(resolveInitialMode(content));
    setOwnFeeType(content.own_delivery_fee_type || "fixed");
    setOwnFeeCents(content.own_delivery_fixed_fee || 899);
    setOwnEta(content.own_delivery_estimated_minutes || 40);
    setPickupAddress(
      content.uber_pickup_address || content.enderecoSugestao || "",
    );
    setPickupPhone(content.uber_pickup_phone || content.owner_phone || "");
    setPickupName(content.uber_pickup_name || storeName || "");
  }, [content, storeName]);

  const needsUberPickup = mode === "uber_auto" || mode === "both";
  const needsOwnFields = mode === "own_delivery" || mode === "both";

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    if (needsUberPickup && (!pickupAddress.trim() || !pickupPhone.trim())) {
      setError(
        "Para Entrega Automática via Uber ou Uber + Entrega Própria, informe o Endereço de Retirada da Loja e o telefone.",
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
          delivery_mode: mode,
          own_delivery_fee_type: ownFeeType,
          own_delivery_fixed_fee: Math.max(0, Math.round(ownFeeCents)),
          own_delivery_estimated_minutes: Math.max(5, Math.round(ownEta)),
          uber_pickup_address: pickupAddress.trim(),
          uber_pickup_phone: pickupPhone.trim(),
          uber_pickup_name: pickupName.trim() || storeName || "",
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
      if (data.uber) onSaved?.(data.uber);
      setMessage(
        data.warning ||
          "Configurações de entrega salvas. Entrega Automática via Uber pela conta MyNewStore quando aplicável.",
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
            Configurações · Entrega
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-[1.15rem] font-semibold tracking-tight text-zinc-900">
            <Truck className="size-5" strokeWidth={1.5} aria-hidden />
            Configurações de Entrega
          </h2>
          <p className="mt-1 max-w-xl text-[13px] text-zinc-500">
            Escolha como você quer entregar seus pedidos. Entrega Automática via
            Uber pela conta MyNewStore — sem configuração técnica.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {MODE_CARDS.map((card) => {
          const Icon = card.icon;
          const selected = mode === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setMode(card.id)}
              className={`rounded-2xl border p-4 text-left transition ${
                selected
                  ? "border-zinc-900 bg-zinc-50 shadow-sm ring-1 ring-zinc-900"
                  : "border-zinc-200 bg-white hover:border-zinc-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <Icon
                  className="size-5 text-zinc-800"
                  strokeWidth={1.5}
                  aria-hidden
                />
                {card.badge ? (
                  <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                    {card.badge}
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-[14px] font-semibold text-zinc-900">
                {card.title}
              </p>
              <p className="mt-1 text-[12px] leading-snug text-zinc-500">
                {card.desc}
              </p>
            </button>
          );
        })}
      </div>

      {needsUberPickup ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <p className="sm:col-span-2 text-[12px] font-medium text-zinc-700">
            Endereço de Retirada da Loja
          </p>
          <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
            Nome da loja para o entregador
            <input
              value={pickupName}
              onChange={(e) => setPickupName(e.target.value)}
              placeholder="Nome da loja para o entregador"
              className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
            />
          </label>
          <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
            Endereço de Retirada da Loja
            <input
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Rua, número, bairro, cidade, CEP"
              className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
            />
          </label>
          <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
            Telefone da loja (+55…)
            <input
              value={pickupPhone}
              onChange={(e) => setPickupPhone(e.target.value)}
              placeholder="+5514999999999"
              className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
            />
          </label>
        </div>
      ) : null}

      {needsOwnFields ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <p className="sm:col-span-2 text-[12px] font-medium text-zinc-700">
            Entrega própria
          </p>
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
              <option value="free">Grátis</option>
            </select>
          </label>
          {ownFeeType !== "free" ? (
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
                {ownFeeType === "by_neighborhood"
                  ? `Fallback até cadastrar bairros · ${formatBRL(ownFeeCents / 100)}`
                  : formatBRL(ownFeeCents / 100)}
              </span>
            </label>
          ) : null}
          <label className="block text-[12px] font-medium text-zinc-600">
            Tempo estimado (min)
            <input
              type="number"
              min={5}
              max={240}
              value={ownEta}
              onChange={(e) => setOwnEta(Number(e.target.value) || 40)}
              className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
            />
          </label>
        </div>
      ) : null}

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
