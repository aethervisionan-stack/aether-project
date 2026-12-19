"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  composePickupAddressLine,
  emptyPickupAddress,
  fetchViaCep,
  maskCep,
  parsePickupAddressLine,
  type PickupAddressParts,
} from "@/lib/saas/viacep";

type Props = {
  /** Prefill from saved free-text address */
  initialAddress?: string;
  initialPhone?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  inputClassName?: string;
  onChange: (next: {
    addressLine: string;
    phone: string;
    parts: PickupAddressParts;
    complete: boolean;
  }) => void;
};

const DEFAULT_INPUT =
  "mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px] disabled:opacity-60";

function cleanFictionalPhone(raw: string): string {
  const digits = String(raw || "").replace(/\D+/g, "");
  if (!digits || digits === "5511999999999" || digits === "11999999999") {
    return "";
  }
  return raw;
}

function isComplete(parts: PickupAddressParts, phone: string): boolean {
  return Boolean(
    parts.cep.replace(/\D+/g, "").length === 8 &&
      parts.rua.trim() &&
      parts.bairro.trim() &&
      parts.cidade.trim() &&
      parts.uf.trim().length === 2 &&
      parts.numero.trim() &&
      phone.trim(),
  );
}

export function UberPickupAddressFields({
  initialAddress = "",
  initialPhone = "",
  disabled,
  required = true,
  className,
  inputClassName = DEFAULT_INPUT,
  onChange,
}: Props) {
  const [parts, setParts] = useState<PickupAddressParts>(() =>
    parsePickupAddressLine(initialAddress),
  );
  const [phone, setPhone] = useState(() => cleanFictionalPhone(initialPhone));
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    onChangeRef.current({
      addressLine: composePickupAddressLine(parts),
      phone,
      parts,
      complete: isComplete(parts, phone),
    });
  }, [parts, phone]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  function patchParts(patch: Partial<PickupAddressParts>) {
    setParts((prev) => ({ ...prev, ...patch }));
  }

  async function lookupCep(raw: string) {
    const digits = raw.replace(/\D+/g, "");
    if (digits.length !== 8) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setCepLoading(true);
    setCepError(null);
    try {
      const data = await fetchViaCep(digits, ctrl.signal);
      if (!data) {
        setCepError("CEP não encontrado. Preencha o endereço manualmente.");
        return;
      }
      setParts((prev) => ({
        ...prev,
        cep: data.cep,
        rua: data.logradouro || prev.rua,
        bairro: data.bairro || prev.bairro,
        cidade: data.localidade || prev.cidade,
        uf: data.uf || prev.uf,
        complemento: prev.complemento || data.complemento || "",
      }));
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setCepError("Não foi possível consultar o CEP. Tente de novo.");
    } finally {
      setCepLoading(false);
    }
  }

  return (
    <div className={className}>
      <p className="text-[12px] font-medium text-zinc-700">
        Endereço de retirada da loja
        {required ? <span className="text-red-500"> *</span> : null}
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
        Digite os 8 dígitos do CEP para preencher rua, bairro, cidade e UF.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="block text-[12px] font-medium text-zinc-600">
          CEP
          <div className="relative">
            <input
              value={parts.cep}
              onChange={(e) => {
                const next = maskCep(e.target.value);
                patchParts({ cep: next });
                if (next.replace(/\D+/g, "").length === 8) {
                  void lookupCep(next);
                }
              }}
              onBlur={() => void lookupCep(parts.cep)}
              placeholder="00000-000"
              inputMode="numeric"
              autoComplete="postal-code"
              className={inputClassName}
              disabled={disabled}
              required={required}
            />
            {cepLoading ? (
              <Loader2
                className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-zinc-400"
                aria-hidden
              />
            ) : null}
          </div>
        </label>
        <label className="block text-[12px] font-medium text-zinc-600">
          Número
          <input
            value={parts.numero}
            onChange={(e) => patchParts({ numero: e.target.value })}
            placeholder="123"
            className={inputClassName}
            disabled={disabled}
            required={required}
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
          Rua / Logradouro
          <input
            value={parts.rua}
            onChange={(e) => patchParts({ rua: e.target.value })}
            placeholder="Rua das Flores"
            className={inputClassName}
            disabled={disabled}
            required={required}
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600">
          Bairro
          <input
            value={parts.bairro}
            onChange={(e) => patchParts({ bairro: e.target.value })}
            placeholder="Centro"
            className={inputClassName}
            disabled={disabled}
            required={required}
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600">
          Complemento
          <input
            value={parts.complemento}
            onChange={(e) => patchParts({ complemento: e.target.value })}
            placeholder="Loja 2, fundos…"
            className={inputClassName}
            disabled={disabled}
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600">
          Cidade
          <input
            value={parts.cidade}
            onChange={(e) => patchParts({ cidade: e.target.value })}
            placeholder="Cidade"
            className={inputClassName}
            disabled={disabled}
            required={required}
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600">
          UF
          <input
            value={parts.uf}
            onChange={(e) =>
              patchParts({
                uf: e.target.value
                  .replace(/[^a-zA-Z]/g, "")
                  .toUpperCase()
                  .slice(0, 2),
              })
            }
            placeholder="SP"
            maxLength={2}
            className={inputClassName}
            disabled={disabled}
            required={required}
          />
        </label>
        <label className="block text-[12px] font-medium text-zinc-600 sm:col-span-2">
          Telefone / WhatsApp da loja
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="WhatsApp da loja"
            inputMode="tel"
            autoComplete="tel"
            className={inputClassName}
            disabled={disabled}
            required={required}
          />
        </label>
      </div>

      {cepError ? (
        <p className="mt-2 text-[12px] text-amber-800">{cepError}</p>
      ) : null}
    </div>
  );
}

export { emptyPickupAddress, composePickupAddressLine };
