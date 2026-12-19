"use client";

import { useEffect, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";
import { waLink } from "@/components/saas/layouts/shared";

export function MotoboyEntregasPanel({
  siteId,
  storeName,
}: {
  siteId: string;
  storeName: string;
}) {
  const [slug, setSlug] = useState("");
  const [token, setToken] = useState("");
  const [pin, setPin] = useState("");
  const [phone, setPhone] = useState("");
  const [corridas, setCorridas] = useState(0);
  const [taxas, setTaxas] = useState(0);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const link =
    slug && token && typeof window !== "undefined"
      ? `${window.location.origin}/entregador/${slug}?token=${encodeURIComponent(token)}`
      : "";

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(
          `/api/lojista/entregador?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          ok?: boolean;
          slug?: string;
          token?: string;
          pin?: string;
          motoboy_whatsapp?: string;
          corridasHoje?: number;
          taxasHoje?: number;
        };
        if (!res.ok || !data.ok || cancelled) return;
        setSlug(data.slug || "");
        setToken(data.token || "");
        setPin(data.pin || "");
        setPhone(data.motoboy_whatsapp || "");
        setCorridas(Number(data.corridasHoje) || 0);
        setTaxas(Number(data.taxasHoje) || 0);
      } catch {
        /* o card tenta de novo no próximo foco */
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [siteId]);

  async function savePin() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/lojista/entregador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          pin,
          motoboy_whatsapp: phone,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        token?: string;
        pin?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível salvar o PIN.");
      }
      if (data.token) setToken(data.token);
      if (data.pin) setPin(data.pin);
      setMsg("PIN e WhatsApp do motoboy salvos.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setMsg(link);
    }
  }

  const wa = waLink(
    phone,
    `Link das entregas da ${storeName}: ${link}${pin ? ` · PIN ${pin}` : ""}`,
  );

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
          🛵 Link Direto do Motoboy
        </h2>
        <p className="mt-1 text-[13px] font-medium leading-relaxed text-zinc-700">
          O entregador abre o portal no celular, vê só os pedidos em rota e confirma a entrega.
        </p>
        <label className="mt-4 block text-[13px] font-semibold text-zinc-950">
          PIN de 4 dígitos
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D+/g, "").slice(0, 4))}
            inputMode="numeric"
            placeholder="0000"
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[16px] font-semibold tracking-[0.3em] text-zinc-950"
          />
        </label>
        <label className="mt-3 block text-[13px] font-semibold text-zinc-950">
          WhatsApp do motoboy
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="WhatsApp do entregador"
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          />
        </label>
        <button
          type="button"
          disabled={saving || pin.length !== 4}
          onClick={() => void savePin()}
          className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          {saving ? "Salvando…" : "Salvar PIN do entregador"}
        </button>
        <div className="mt-3 grid gap-2 min-[520px]:grid-cols-2">
          <button
            type="button"
            disabled={!link}
            onClick={() => void copyLink()}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 disabled:opacity-40"
          >
            {copied ? "Link copiado" : "📋 Copiar Link do Entregador"}
          </button>
          <a
            href={phone && link ? wa : undefined}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex min-h-11 items-center justify-center rounded-full px-4 text-[13px] font-semibold text-white ${
              phone && link ? "bg-emerald-600" : "pointer-events-none bg-zinc-300"
            }`}
          >
            📲 Enviar Link no WhatsApp do Motoboy
          </a>
        </div>
        {link ? (
          <p className="mt-3 break-all text-[12px] font-medium text-zinc-600">{link}</p>
        ) : null}
        {msg ? (
          <p className="mt-2 text-[13px] font-semibold text-zinc-950">{msg}</p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
          💰 Acerto do Dia (Entregadores)
        </h2>
        <p className="mt-1 text-[13px] font-medium text-zinc-700">
          Soma automática das corridas concluídas hoje para acertar o motoboy no fim do turno.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-zinc-50 px-3 py-3">
            <p className="text-[12px] font-semibold text-zinc-600">Corridas hoje</p>
            <p className="mt-1 text-[1.4rem] font-semibold tabular-nums text-zinc-950">
              {corridas}
            </p>
          </div>
          <div className="rounded-2xl bg-zinc-50 px-3 py-3">
            <p className="text-[12px] font-semibold text-zinc-600">Taxas de entrega</p>
            <p className="mt-1 text-[1.4rem] font-semibold tabular-nums text-zinc-950">
              {formatBRL(taxas)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
