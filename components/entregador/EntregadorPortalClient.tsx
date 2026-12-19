"use client";

import { useCallback, useEffect, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";
import { mapsSearchUrl, wazeSearchUrl } from "@/lib/saas/delivery-ops";
import { waLink } from "@/components/saas/layouts/shared";

type DriverOrder = {
  id: string;
  customerName: string;
  whatsapp: string;
  address: string;
  total: number;
  fee: number;
  paidOnline: boolean;
  changeFor: number;
};

type Settlement = {
  corridasHoje: number;
  taxasHoje: number;
};

export function EntregadorPortalClient({
  slug,
  storeName,
  initialToken,
}: {
  slug: string;
  storeName: string;
  initialToken: string;
}) {
  const storageKey = `myn-entregador:${slug}`;
  const [pin, setPin] = useState("");
  const [token, setToken] = useState(initialToken);
  const [unlocked, setUnlocked] = useState(Boolean(initialToken));
  const [orders, setOrders] = useState<DriverOrder[]>([]);
  const [settlement, setSettlement] = useState<Settlement>({
    corridasHoje: 0,
    taxasHoje: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(
    async (nextPin = pin, nextToken = token) => {
      const params = new URLSearchParams({ slug });
      if (nextToken) params.set("token", nextToken);
      if (nextPin) params.set("pin", nextPin);
      const res = await fetch(`/api/entregador?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        orders?: DriverOrder[];
        settlement?: Settlement;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível abrir as entregas.");
      }
      setOrders(data.orders || []);
      setSettlement(data.settlement || { corridasHoje: 0, taxasHoje: 0 });
      setUnlocked(true);
      setError(null);
      try {
        window.sessionStorage.setItem(
          storageKey,
          JSON.stringify({ pin: nextPin, token: nextToken }),
        );
      } catch {
        /* o acesso vale só nesta visita */
      }
    },
    [pin, slug, storageKey, token],
  );

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { pin?: string; token?: string };
        if (parsed.token) setToken(parsed.token);
        if (parsed.pin) setPin(parsed.pin);
        if (parsed.token || parsed.pin) {
          void load(parsed.pin || "", parsed.token || initialToken).catch((err) => {
            setUnlocked(false);
            setError(err instanceof Error ? err.message : "Acesso expirado.");
          });
          return;
        }
      }
    } catch {
      /* segue para o PIN */
    }
    if (initialToken) {
      void load("", initialToken).catch((err) => {
        setUnlocked(false);
        setError(err instanceof Error ? err.message : "Link inválido.");
      });
    }
  }, [initialToken, load, storageKey]);

  useEffect(() => {
    if (!unlocked) return;
    const timer = window.setInterval(() => {
      void load().catch(() => undefined);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load, unlocked]);

  async function confirm(orderId: string) {
    setBusyId(orderId);
    setError(null);
    try {
      const res = await fetch("/api/entregador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, pin, token, orderId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        settlement?: Settlement;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível confirmar.");
      }
      if (data.settlement) setSettlement(data.settlement);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao confirmar.");
    } finally {
      setBusyId(null);
    }
  }

  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center bg-zinc-950 px-4 py-8 text-white">
        <p className="text-[13px] font-semibold uppercase tracking-wide text-zinc-400">
          Portal do entregador
        </p>
        <h1 className="mt-2 text-[1.6rem] font-semibold leading-tight">{storeName}</h1>
        <p className="mt-2 text-[15px] text-zinc-300">
          Digite o PIN de 4 dígitos que o lojista passou.
        </p>
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D+/g, "").slice(0, 4))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="0000"
          className="mt-6 min-h-14 rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-center text-[28px] font-semibold tracking-[0.4em] text-white"
        />
        <button
          type="button"
          disabled={pin.length !== 4}
          onClick={() =>
            void load(pin, "").catch((err) =>
              setError(err instanceof Error ? err.message : "PIN inválido."),
            )
          }
          className="mt-4 inline-flex min-h-14 items-center justify-center rounded-2xl bg-white text-[16px] font-semibold text-zinc-950 disabled:opacity-40"
        >
          Entrar
        </button>
        {error ? (
          <p className="mt-3 text-[14px] font-semibold text-amber-300">{error}</p>
        ) : null}
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-zinc-50 px-3 py-4 text-zinc-950">
      <header className="rounded-2xl bg-zinc-950 px-4 py-4 text-white">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-zinc-400">
          Entregas de agora
        </p>
        <h1 className="mt-1 text-[1.35rem] font-semibold leading-tight">{storeName}</h1>
        <p className="mt-2 text-[14px] font-semibold text-emerald-300">
          Hoje: {settlement.corridasHoje} corrida
          {settlement.corridasHoje === 1 ? "" : "s"} · {formatBRL(settlement.taxasHoje)} em taxas
        </p>
      </header>

      {error ? (
        <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-[14px] font-semibold text-amber-950">
          {error}
        </p>
      ) : null}

      {orders.length === 0 ? (
        <p className="mt-6 text-center text-[15px] font-semibold text-zinc-700">
          Nenhuma entrega em rota agora.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {orders.map((order) => {
            const address = order.address.trim();
            const troco =
              !order.paidOnline && order.changeFor > order.total
                ? order.changeFor - order.total
                : 0;
            const wa = waLink(
              order.whatsapp,
              `Olá! Sou o entregador da ${storeName} e já estou saindo/chegando com seu pedido.`,
            );
            return (
              <li
                key={order.id}
                className="rounded-2xl border border-zinc-200 bg-white p-3"
              >
                <p className="text-[16px] font-semibold">
                  {order.customerName || "Cliente"}
                </p>
                <p className="mt-1 text-[14px] font-medium leading-snug text-zinc-700">
                  {address || "Endereço não informado"}
                </p>
                <p
                  className={`mt-3 rounded-2xl px-3 py-3 text-center text-[15px] font-bold leading-snug ${
                    order.paidOnline
                      ? "bg-emerald-600 text-white"
                      : "bg-amber-400 text-zinc-950"
                  }`}
                >
                  {order.paidOnline
                    ? "✅ PAGO ONLINE (SÓ ENTREGAR)"
                    : `💵 COBRAR ${formatBRL(order.total)} NA ENTREGA`}
                </p>
                {troco > 0 ? (
                  <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-950">
                    Troco para {formatBRL(order.changeFor)} · levar {formatBRL(troco)}
                  </p>
                ) : null}
                <div className="mt-3 grid gap-2">
                  <a
                    href={wazeSearchUrl(address || storeName)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-zinc-950 text-[16px] font-semibold text-white"
                  >
                    🗺️ Abrir no Waze
                  </a>
                  <a
                    href={mapsSearchUrl(address || storeName)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-14 items-center justify-center rounded-2xl border border-zinc-300 bg-white text-[16px] font-semibold text-zinc-950"
                  >
                    📍 Google Maps
                  </a>
                  <a
                    href={wa}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-emerald-600 text-[16px] font-semibold text-white"
                  >
                    💬 Avisar Cliente no WhatsApp
                  </a>
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => void confirm(order.id)}
                    className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-emerald-700 text-[16px] font-semibold text-white disabled:opacity-50"
                  >
                    {busyId === order.id ? "Confirmando…" : "✅ Confirmar Entrega"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
