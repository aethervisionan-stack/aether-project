"use client";

import { Bike, Flame, Package } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon3D } from "@/components/ui/Icon3D";
import { formatBRL } from "@/lib/saas/commerce";
import { mapsSearchUrl, wazeSearchUrl } from "@/lib/saas/delivery-ops";
import { waLink } from "@/components/saas/layouts/shared";

function playDriverAlert() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    /* o celular pode bloquear o som até o primeiro toque */
  }
}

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
  const [queue, setQueue] = useState<DriverOrder[]>([]);
  const [tab, setTab] = useState<"mine" | "queue">("mine");
  const [settlement, setSettlement] = useState<Settlement>({
    corridasHoje: 0,
    taxasHoje: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [session, setSession] = useState("");
  const [partnerSession, setPartnerSession] = useState(false);
  const [online, setOnline] = useState(false);
  const seenRef = useState(() => new Set<string>())[0];
  const bootedRef = useRef(false);

  const rememberSession = useCallback((nextSession: string) => {
    setSession(nextSession);
    try {
      window.localStorage.setItem("myn-entregador-sessao", nextSession);
      window.localStorage.setItem("myn-entregador-loja", slug);
    } catch {
      /* o cookie HttpOnly mantém o acesso */
    }
  }, [slug]);

  const clearSession = useCallback(() => {
    setSession("");
    setPartnerSession(false);
    try {
      window.localStorage.removeItem("myn-entregador-sessao");
      window.localStorage.removeItem("myn-entregador-loja");
      window.sessionStorage.removeItem(storageKey);
    } catch {
      /* segue para o PIN */
    }
  }, [storageKey]);

  const switchStore = useCallback(async () => {
    clearSession();
    setUnlocked(false);
    try {
      await fetch("/api/entregadores/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      /* a tela de entrada abre mesmo sem o cookie */
    }
    window.location.assign("/entregador");
  }, [clearSession]);

  const openStoreAccess = useCallback(
    async (nextPin = "", nextToken = "") => {
      const res = await fetch("/api/entregadores/acesso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ slug, pin: nextPin, token: nextToken }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        session?: string;
      };
      if (!res.ok || !data.ok || !data.session) {
        throw new Error(data.error || "PIN ou link inválido.");
      }
      rememberSession(data.session);
      return data.session;
    },
    [rememberSession, slug],
  );

  const load = useCallback(
    async (nextPin = pin, nextToken = token, nextSession = session) => {
      let activeSession = nextSession;
      if (!activeSession && (nextPin || nextToken)) {
        activeSession = await openStoreAccess(nextPin, nextToken);
      }
      if (!activeSession) {
        throw new Error("Informe o PIN da loja.");
      }
      const res = await fetch(
        `/api/entregadores/sessao?session=${encodeURIComponent(activeSession)}`,
        { cache: "no-store", credentials: "include" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        slug?: string;
        partner?: boolean;
        orders?: DriverOrder[];
        mine?: DriverOrder[];
        queue?: DriverOrder[];
        disponiveis?: DriverOrder[];
        settlement?: Settlement;
        online?: boolean;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível abrir as entregas.");
      }
      if (data.slug && data.slug !== slug) {
        window.location.replace(`/entregador/${encodeURIComponent(data.slug)}`);
        return;
      }
      const nextOrders = data.mine || data.orders || [];
      const nextQueue = data.disponiveis || data.queue || [];
      const visible = [...nextOrders, ...nextQueue];
      const fresh = visible.filter((order) => !seenRef.has(order.id));
      const freshQueue = nextQueue.filter((order) => !seenRef.has(order.id));
      if (seenRef.size > 0 && fresh.length > 0) playDriverAlert();
      if (nextOrders.length === 0 && freshQueue.length > 0) {
        setTab("queue");
        if (seenRef.size === 0) playDriverAlert();
      }
      for (const order of visible) seenRef.add(order.id);
      setOrders(nextOrders);
      setQueue(nextQueue);
      setSettlement(data.settlement || { corridasHoje: 0, taxasHoje: 0 });
      setOnline(data.online === true);
      setPartnerSession(data.partner === true);
      setSession(activeSession);
      try {
        window.localStorage.setItem("myn-entregador-sessao", activeSession);
        window.localStorage.setItem("myn-entregador-loja", data.slug || slug);
      } catch {
        /* o cookie HttpOnly mantém o acesso */
      }
      setUnlocked(true);
      setError(null);
    },
    [openStoreAccess, pin, seenRef, session, slug, token],
  );

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    async function boot() {
      try {
        const savedSession = window.localStorage.getItem("myn-entregador-sessao") || "";
        const savedStore = window.localStorage.getItem("myn-entregador-loja") || "";
        if (savedStore && savedStore !== slug) {
          clearSession();
          window.location.replace(`/entregador?loja=${encodeURIComponent(slug)}`);
          return;
        }
        if (savedSession) {
          try {
            await load("", "", savedSession);
            return;
          } catch {
            clearSession();
          }
        }
        if (initialToken) {
          await load("", initialToken, "");
          return;
        }
        const saved = window.sessionStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as { pin?: string; token?: string };
          if (parsed.token) setToken(parsed.token);
          if (parsed.pin) setPin(parsed.pin);
          if (parsed.token || parsed.pin) {
            await load(parsed.pin || "", parsed.token || initialToken, "");
          }
        }
      } catch (err) {
        setUnlocked(false);
        setError(err instanceof Error ? err.message : "Não foi possível entrar.");
      }
    }
    void boot();
  }, [clearSession, initialToken, load, storageKey]);

  useEffect(() => {
    if (!unlocked) return;
    const timer = window.setInterval(() => {
      void load().catch(() => undefined);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [load, unlocked]);

  useEffect(() => {
    if (!unlocked || !slug) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    let cancelled = false;
    let channel: { unsubscribe?: () => void } | null = null;
    void import("@supabase/supabase-js").then(({ createClient }) => {
      if (cancelled) return;
      const client = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const sub = client
        .channel(`entregador-${slug}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "loja_pedido_status" },
          () => {
            void load().catch(() => undefined);
          },
        )
        .subscribe();
      channel = { unsubscribe: () => void client.removeChannel(sub) };
    });
    return () => {
      cancelled = true;
      channel?.unsubscribe?.();
    };
  }, [load, slug, unlocked]);

  async function runOrderAction(
    orderId: string,
    action: "confirmar" | "pegar" | "pular" | "devolver",
  ) {
    setBusyId(orderId);
    setError(null);
    try {
      const res = await fetch("/api/entregadores/sessao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ session, action, orderId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        settlement?: Settlement;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível atualizar este pedido.");
      }
      if (data.settlement) setSettlement(data.settlement);
      if (action === "pegar") setTab("mine");
      await load();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Falha ao atualizar o pedido.";
      await load().catch(() => undefined);
      setError(message);
    } finally {
      setBusyId(null);
    }
  }

  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center bg-zinc-950 px-4 py-8 text-white">
        <p className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-zinc-400">
          <Icon3D icon={Bike} variant="emerald" />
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
            void load(pin, "", "").catch((err) =>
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
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-zinc-400">
              <Icon3D icon={Bike} variant="emerald" />
              Entregas de agora
            </p>
            <h1 className="mt-1 text-[1.35rem] font-semibold leading-tight">{storeName}</h1>
          </div>
          <button
            type="button"
            onClick={() => void switchStore()}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-zinc-600 px-3 text-[12px] font-semibold text-white"
          >
            Trocar Loja / Sair
          </button>
        </div>
        {partnerSession ? (
          <button
            type="button"
            onClick={() => {
              const next = !online;
              setOnline(next);
              void fetch("/api/entregadores/status", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ session, online: next }),
              })
                .then(async (res) => {
                  const data = (await res.json().catch(() => ({}))) as {
                    ok?: boolean;
                    online?: boolean;
                    error?: string;
                  };
                  if (!res.ok || data.ok !== true) {
                    throw new Error(data.error || "Não foi possível atualizar o status.");
                  }
                  setOnline(data.online === true);
                  await load("", "", session);
                })
                .catch((err) => {
                  setOnline(!next);
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Não foi possível atualizar o status.",
                  );
                });
            }}
            className={`mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-2xl px-3 text-[14px] font-semibold ${
              online ? "bg-emerald-500 text-white" : "bg-zinc-800 text-white"
            }`}
          >
            {online
              ? "Estou Online (Disponível para Entregas)"
              : "Estou Offline"}
          </button>
        ) : null}
        {partnerSession && !online ? (
          <p className="mt-2 text-[13px] font-semibold text-amber-300">
            Você está Offline — ative Online para receber novas entregas na fila
          </p>
        ) : null}
        <p className="mt-2 inline-flex items-center gap-2 text-[14px] font-semibold text-emerald-300">
          <Icon3D icon={Package} size="sm" variant="emerald" />
          Hoje: {settlement.corridasHoje} corrida
          {settlement.corridasHoje === 1 ? "" : "s"} · {formatBRL(settlement.taxasHoje)} em taxas
        </p>
      </header>

      {error ? (
        <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-[14px] font-semibold text-amber-950">
          {error}
        </p>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab("mine")}
          className={`group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-2 text-[13px] font-semibold ${
            tab === "mine" ? "bg-zinc-950 text-white" : "border border-zinc-300 bg-white text-zinc-950"
          }`}
        >
          <Icon3D icon={Flame} size="sm" active={tab === "mine"} variant="emerald" />
          Minhas Entregas ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("queue")}
          className={`group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-2 text-[13px] font-semibold ${
            tab === "queue" ? "bg-zinc-950 text-white" : "border border-zinc-300 bg-white text-zinc-950"
          } ${
            queue.length > 0
              ? "animate-pulse ring-2 ring-emerald-400 bg-emerald-50 text-emerald-950"
              : ""
          }`}
        >
          <Icon3D icon={Package} size="sm" active={tab === "queue"} variant="emerald" />
          Disponíveis na Fila ({queue.length})
        </button>
      </div>

      {(tab === "queue" ? queue : orders).length === 0 ? (
        <p className="mt-6 text-center text-[15px] font-semibold text-zinc-700">
          {tab === "queue"
            ? "Nenhum pedido disponível na fila agora."
            : "Nenhuma entrega exclusiva agora."}
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {(tab === "queue" ? queue : orders).map((order) => {
            const address = order.address.trim();
            const troco =
              !order.paidOnline && order.changeFor > order.total
                ? order.changeFor - order.total
                : 0;
            const wa = waLink(
              order.whatsapp,
              `Olá! Sou o entregador da ${storeName} e já estou saindo/chegando com seu pedido.`,
            );
            const queueCard = tab === "queue";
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
                    ? "PIX PAGO"
                    : "COBRAR NA ENTREGA"}
                </p>
                {troco > 0 ? (
                  <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-950">
                    Troco para {formatBRL(order.changeFor)} · levar {formatBRL(troco)}
                  </p>
                ) : null}
                {queueCard ? (
                  <div className="mt-3 grid gap-2">
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void runOrderAction(order.id, "pegar")}
                      className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-zinc-950 text-[16px] font-semibold text-white disabled:opacity-50"
                    >
                      {busyId === order.id ? (
                        "Pegando…"
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <Icon3D icon={Bike} size="sm" variant="emerald" />
                          Pegar Essa Entrega
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void runOrderAction(order.id, "pular")}
                      className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-zinc-300 bg-white text-[14px] font-semibold text-zinc-700 disabled:opacity-50"
                    >
                      Pular
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 grid gap-2">
                    <a
                      href={wazeSearchUrl(address || storeName)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-zinc-950 text-[16px] font-semibold text-white"
                    >
                      Waze
                    </a>
                    <a
                      href={mapsSearchUrl(address || storeName)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-14 items-center justify-center rounded-2xl border border-zinc-300 bg-white text-[16px] font-semibold text-zinc-950"
                    >
                      Maps
                    </a>
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-emerald-600 text-[16px] font-semibold text-white"
                    >
                      WhatsApp Cliente
                    </a>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void runOrderAction(order.id, "confirmar")}
                      className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-emerald-700 text-[16px] font-semibold text-white disabled:opacity-50"
                    >
                      {busyId === order.id ? "Confirmando…" : "Confirmar Entrega"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void runOrderAction(order.id, "devolver")}
                      className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-zinc-300 bg-white text-[13px] font-semibold text-zinc-700 disabled:opacity-50"
                    >
                      Devolver para Fila
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
