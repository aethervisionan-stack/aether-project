"use client";

import { Check, ExternalLink, Loader2, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { UBER_DIRECT_AUTH_URL } from "@/lib/saas/uber-direct-constants";
import type { ConteudoSite } from "@/lib/saas/types";

type UberFeeMode =
  | "customer_pays_exact"
  | "customer_pays_with_margin"
  | "free_shipping_above";

type UberPublic = {
  uber_direct_enabled: boolean;
  uber_direct_mode: "demo" | "production";
  uber_customer_id: string;
  uber_client_id: string;
  uber_client_secret: string;
  uber_pickup_address: string;
  uber_pickup_phone: string;
  uber_pickup_name: string;
  uber_fee_mode?: UberFeeMode;
  uber_fee_margin?: number;
  uber_fee_margin_type?: "fixed" | "percent";
  uber_free_shipping_min_order?: number;
  can_offer_freight?: boolean;
};

type Props = {
  siteId: string;
  content: ConteudoSite;
  onSaved?: (uber: UberPublic) => void;
};

export function UberDirectSettingsPanel({ siteId, content, onSaved }: Props) {
  const [enabled, setEnabled] = useState(Boolean(content.uber_direct_enabled));
  const [mode, setMode] = useState<"demo" | "production">(
    content.uber_direct_mode === "production" ? "production" : "demo",
  );
  const [customerId, setCustomerId] = useState(content.uber_customer_id || "");
  const [clientId, setClientId] = useState(content.uber_client_id || "");
  const [clientSecret, setClientSecret] = useState(
    content.uber_client_secret || "",
  );
  const [pickupAddress, setPickupAddress] = useState(
    content.uber_pickup_address || content.enderecoSugestao || "",
  );
  const [pickupPhone, setPickupPhone] = useState(
    content.uber_pickup_phone || "",
  );
  const [pickupName, setPickupName] = useState(
    content.uber_pickup_name || "",
  );
  const [feeMode, setFeeMode] = useState<UberFeeMode>(
    content.uber_fee_mode || "customer_pays_exact",
  );
  const [feeMargin, setFeeMargin] = useState(
    String(content.uber_fee_margin ?? 0),
  );
  const [feeMarginType, setFeeMarginType] = useState<"fixed" | "percent">(
    content.uber_fee_margin_type === "percent" ? "percent" : "fixed",
  );
  const [freeMinOrder, setFreeMinOrder] = useState(
    content.uber_free_shipping_min_order
      ? String(content.uber_free_shipping_min_order)
      : "",
  );
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testOk, setTestOk] = useState<boolean | null>(null);

  useEffect(() => {
    setEnabled(Boolean(content.uber_direct_enabled));
    setMode(content.uber_direct_mode === "production" ? "production" : "demo");
    setCustomerId(content.uber_customer_id || "");
    setClientId(content.uber_client_id || "");
    setClientSecret(content.uber_client_secret || "");
    setPickupAddress(
      content.uber_pickup_address || content.enderecoSugestao || "",
    );
    setPickupPhone(content.uber_pickup_phone || "");
    setPickupName(content.uber_pickup_name || "");
    setFeeMode(content.uber_fee_mode || "customer_pays_exact");
    setFeeMargin(String(content.uber_fee_margin ?? 0));
    setFeeMarginType(
      content.uber_fee_margin_type === "percent" ? "percent" : "fixed",
    );
    setFreeMinOrder(
      content.uber_free_shipping_min_order
        ? String(content.uber_free_shipping_min_order)
        : "",
    );
  }, [content]);

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/lojista/uber-direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          siteId,
          uber_direct_enabled: enabled,
          uber_direct_mode: mode,
          uber_customer_id: customerId,
          uber_client_id: clientId,
          uber_client_secret: clientSecret,
          uber_pickup_address: pickupAddress,
          uber_pickup_phone: pickupPhone,
          uber_pickup_name: pickupName,
          uber_fee_mode: feeMode,
          uber_fee_margin: Number(feeMargin) || 0,
          uber_fee_margin_type: feeMarginType,
          uber_free_shipping_min_order:
            feeMode === "free_shipping_above"
              ? Number(freeMinOrder) || 0
              : 0,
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
      if (data.uber) {
        setClientSecret(data.uber.uber_client_secret);
        onSaved?.(data.uber);
      }
      setMessage(
        data.warning ||
          "Configurações Uber Direct salvas. O segredo fica mascarado após gravar.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  async function testConnection() {
    setTesting(true);
    setError(null);
    setMessage(null);
    setTestOk(null);
    try {
      const res = await fetch("/api/lojista/uber-direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          siteId,
          uber_customer_id: customerId,
          uber_client_id: clientId,
          uber_client_secret: clientSecret,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        authUrl?: string;
        error?: string;
      };
      setTestOk(Boolean(data.ok));
      if (data.ok) {
        setMessage(
          `${data.message || "Conexão OK"} · Auth: ${data.authUrl || UBER_DIRECT_AUTH_URL}`,
        );
      } else {
        setError(
          data.message ||
            data.error ||
            "Falha no teste. Confira Client ID e Client Secret.",
        );
      }
    } catch (err) {
      setTestOk(false);
      setError(err instanceof Error ? err.message : "Falha no teste");
    } finally {
      setTesting(false);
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
          <p className="mt-1 text-[13px] text-zinc-500">
            BYOA: cada loja usa as próprias chaves. Auth real em{" "}
            <span className="font-mono text-[12px] text-zinc-700">
              {UBER_DIRECT_AUTH_URL}
            </span>
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-800">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="size-4 rounded border-zinc-300"
          />
          Ativar Uber Direct
        </label>
      </div>

      <div className="mt-5 rounded-xl border border-zinc-200/80 bg-[#F8F8FA] p-4">
        <p className="text-[13px] font-semibold text-zinc-900">
          Como criar sua conta Uber Direct
        </p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[12px] leading-relaxed text-zinc-600">
          <li>
            Acesse{" "}
            <a
              href="https://direct.uber.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-zinc-900 underline underline-offset-2"
            >
              direct.uber.com
              <ExternalLink className="size-3" aria-hidden />
            </a>{" "}
            e crie / entre na conta Direct.
          </li>
          <li>Cadastre um cartão de cobrança (necessário para produção).</li>
          <li>
            Em Developer, copie o <strong>Customer ID</strong> (UUID da
            organização).
          </li>
          <li>
            Em Developer → App → API credentials, copie{" "}
            <strong>Client ID</strong> e <strong>Client Secret</strong> (o
            secret aparece só uma vez).
          </li>
          <li>
            Cole abaixo e use &quot;Testar Conexão com a Uber&quot; — o teste
            chama o OAuth real (`client_credentials` + scope `eats.deliveries`).
          </li>
        </ol>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
          Modo
          <select
            value={mode}
            onChange={(e) =>
              setMode(e.target.value === "production" ? "production" : "demo")
            }
            className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-[14px] text-zinc-900"
          >
            <option value="demo">Demo (cotação e rastreio simulados)</option>
            <option value="production">Produção (chaves da loja)</option>
          </select>
        </label>
        <label className="block text-[12px] font-medium text-zinc-600">
          Customer ID
          <input
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            placeholder="UUID do Direct Dashboard"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600">
          Client ID
          <input
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="Client ID da aplicação"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
          Client Secret
          <input
            type="password"
            autoComplete="new-password"
            value={clientSecret}
            onChange={(e) => setClientSecret(e.target.value)}
            placeholder="Cola o secret (fica mascarado após salvar)"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
          />
        </label>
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
          Endereço de coleta
          <input
            value={pickupAddress}
            onChange={(e) => setPickupAddress(e.target.value)}
            placeholder="Rua, número, bairro, cidade, CEP"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
          Telefone de coleta (+55…)
          <input
            value={pickupPhone}
            onChange={(e) => setPickupPhone(e.target.value)}
            placeholder="+5514999999999"
            className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
          />
        </label>
      </div>

      <div className="mt-5 rounded-xl border border-zinc-200/80 bg-[#F8F8FA] p-4">
        <p className="text-[13px] font-semibold text-zinc-900">
          Frete no checkout (pass-through)
        </p>
        <p className="mt-1 text-[12px] text-zinc-500">
          A cotação Uber entra no total Pix/Cartão. O despacho real só ocorre
          depois do pagamento confirmado.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
            Quem paga o frete Uber
            <select
              value={feeMode}
              onChange={(e) => setFeeMode(e.target.value as UberFeeMode)}
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-[14px] text-zinc-900"
            >
              <option value="customer_pays_exact">
                Cliente paga o frete exato da Uber
              </option>
              <option value="customer_pays_with_margin">
                Cliente paga frete + margem da loja
              </option>
              <option value="free_shipping_above">
                Frete grátis acima de um valor
              </option>
            </select>
          </label>
          {feeMode === "customer_pays_with_margin" ? (
            <>
              <label className="block text-[12px] font-medium text-zinc-600">
                Tipo de margem
                <select
                  value={feeMarginType}
                  onChange={(e) =>
                    setFeeMarginType(
                      e.target.value === "percent" ? "percent" : "fixed",
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-[14px]"
                >
                  <option value="fixed">Valor fixo (R$)</option>
                  <option value="percent">Percentual (%)</option>
                </select>
              </label>
              <label className="block text-[12px] font-medium text-zinc-600">
                Margem {feeMarginType === "percent" ? "(%)" : "(R$)"}
                <input
                  value={feeMargin}
                  onChange={(e) => setFeeMargin(e.target.value)}
                  inputMode="decimal"
                  placeholder={feeMarginType === "percent" ? "10" : "2.00"}
                  className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
                />
              </label>
            </>
          ) : null}
          {feeMode === "free_shipping_above" ? (
            <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
              Pedido mínimo p/ frete grátis (R$)
              <input
                value={freeMinOrder}
                onChange={(e) => setFreeMinOrder(e.target.value)}
                inputMode="decimal"
                placeholder="80"
                className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px]"
              />
            </label>
          ) : null}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Check className="size-4" aria-hidden />
          )}
          Salvar
        </button>
        <button
          type="button"
          disabled={testing}
          onClick={() => void testConnection()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-900 disabled:opacity-50"
        >
          {testing ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : null}
          Testar Conexão com a Uber
        </button>
      </div>

      {testOk === true ? (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
          {message}
        </p>
      ) : null}
      {testOk !== true && message ? (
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
