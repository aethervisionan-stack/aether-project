"use client";

import { useEffect, useState } from "react";
import { waLink } from "@/components/saas/layouts/shared";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";

type Etapa = "recebido" | "preparo" | "saiu" | "entregue";
type Fulfillment = "delivery" | "pickup";

type StatusPayload = {
  ok?: boolean;
  id?: string;
  etapa?: string;
  fulfillment?: string;
  storeName?: string;
  storeWhatsapp?: string;
};

const STEPS: { id: Etapa; title: string; text: string }[] = [
  {
    id: "recebido",
    title: "✅ Pedido Recebido",
    text: "Seu pedido foi enviado para a loja e está aguardando confirmação.",
  },
  {
    id: "preparo",
    title: "👨‍🍳 Em Preparo",
    text: "A cozinha já está preparando o seu pedido com todo cuidado!",
  },
  {
    id: "saiu",
    title: "🛵 Saiu para Entrega",
    text: "Atenção! Seu pedido acabou de sair para entrega — fique atento para receber o entregador!",
  },
  {
    id: "entregue",
    title: "🎉 Pedido Entregue",
    text: "Pedido concluído! Bom apetite e obrigado por pedir direto com a gente.",
  },
];

function storageKey(slug: string): string {
  return `myn_ultimo_pedido_${slug}`;
}

function asEtapa(value: string | undefined): Etapa {
  if (value === "preparo" || value === "saiu" || value === "entregue") return value;
  return "recebido";
}

let sharedAudio: AudioContext | null = null;

export function primePedidoAlerts() {
  if (typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx && !sharedAudio) sharedAudio = new Ctx();
    void sharedAudio?.resume();
  } catch {
    /* o aviso visual segue mesmo sem áudio */
  }
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      void Notification.requestPermission();
    }
  } catch {
    /* o navegador pode recusar a permissão */
  }
}

export function rememberPedido(slug: string, orderId: string) {
  if (typeof window === "undefined" || !slug || !orderId) return;
  try {
    window.localStorage.setItem(storageKey(slug), orderId);
  } catch {
    /* o acompanhamento desta visita continua na tela */
  }
}

function playChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!sharedAudio) sharedAudio = new Ctx();
    const ctx = sharedAudio;
    void ctx.resume();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = now + index * 0.12;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    /* sem áudio neste aparelho */
  }
}

function alertOutForDelivery(storeName: string, pickup: boolean) {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* vibração é opcional */
  }
  playChime();
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const title = pickup
      ? `🛍️ Seu pedido em ${storeName} está pronto para retirada!`
      : `🛵 Seu pedido em ${storeName} saiu para entrega! Aguarde o entregador.`;
    new Notification(title);
  } catch {
    /* a notificação do sistema pode estar bloqueada */
  }
}

export function PedidoAoVivoTracker({
  slug,
  storeName,
  storeWhatsapp,
  launchId,
  clearCartBar = false,
}: {
  slug: string;
  storeName: string;
  storeWhatsapp: string;
  launchId?: string | null;
  clearCartBar?: boolean;
}) {
  const [orderId, setOrderId] = useState("");
  const [open, setOpen] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>("recebido");
  const [fulfillment, setFulfillment] = useState<Fulfillment>("delivery");
  const [shopName, setShopName] = useState(storeName);
  const [shopPhone, setShopPhone] = useState(storeWhatsapp);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setShopName(storeName);
    setShopPhone(storeWhatsapp);
  }, [storeName, storeWhatsapp]);

  useEffect(() => {
    if (!slug) return;
    try {
      const saved = window.localStorage.getItem(storageKey(slug)) || "";
      if (saved) setOrderId(saved);
    } catch {
      /* sem pedido salvo neste navegador */
    }
  }, [slug]);

  useEffect(() => {
    if (!launchId) return;
    rememberPedido(slug, launchId);
    setOrderId(launchId);
    setOpen(true);
    setEtapa("recebido");
    setMissing(false);
    primePedidoAlerts();
  }, [launchId, slug]);

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let alerted = false;

    async function pull() {
      try {
        const res = await fetch(
          `/api/loja/pedido-status?id=${encodeURIComponent(orderId)}`,
          { cache: "no-store" },
        );
        if (cancelled) return;
        if (res.status === 404) {
          setMissing(true);
          return;
        }
        const data = (await res.json()) as StatusPayload;
        if (!res.ok || !data.ok) return;
        setMissing(false);
        const next = asEtapa(data.etapa);
        const mode: Fulfillment = data.fulfillment === "pickup" ? "pickup" : "delivery";
        setFulfillment(mode);
        if (data.storeName) setShopName(data.storeName);
        if (data.storeWhatsapp) setShopPhone(data.storeWhatsapp);
        setEtapa((prev) => {
          if (next === "saiu" && prev !== "saiu" && !alerted) {
            alerted = true;
            alertOutForDelivery(data.storeName || storeName, mode === "pickup");
          }
          if (next === "entregue") {
            try {
              window.localStorage.removeItem(storageKey(slug));
            } catch {
              /* o pedido concluído só some do botão */
            }
          }
          return next;
        });
      } catch {
        /* a próxima consulta tenta de novo */
      }
    }

    void pull();
    const timer = window.setInterval(() => void pull(), 5000);

    let supabase: ReturnType<typeof createSupabaseBrowserClient> | null = null;
    let realtime: { unsubscribe: () => Promise<unknown> } | null = null;
    try {
      supabase = createSupabaseBrowserClient();
      realtime = supabase
        .channel(`pedido-status-${orderId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "loja_pedido_status",
            filter: `id=eq.${orderId}`,
          },
          (payload) => {
            const row = (payload.new || {}) as { etapa?: string; fulfillment?: string };
            const next = asEtapa(row.etapa);
            const mode: Fulfillment = row.fulfillment === "pickup" ? "pickup" : "delivery";
            if (row.fulfillment) setFulfillment(mode);
            setEtapa((prev) => {
              if (next === "saiu" && prev !== "saiu" && !alerted) {
                alerted = true;
                alertOutForDelivery(storeName, mode === "pickup");
              }
              return next;
            });
          },
        )
        .subscribe();
    } catch {
      /* o polling de 5s cobre a oscilação do realtime */
    }

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      try {
        if (supabase && realtime) void supabase.removeChannel(realtime as never);
      } catch {
        /* canal já encerrado */
      }
    };
  }, [orderId, slug, storeName]);

  if (!orderId || etapa === "entregue") {
    if (!open) return null;
  }

  const active = STEPS.findIndex((step) => step.id === etapa);
  const pickup = fulfillment === "pickup";
  const steps = STEPS.map((step) =>
    step.id === "saiu" && pickup
      ? {
          ...step,
          title: "🛍️ Pronto para Retirada",
          text: "Atenção! Seu pedido está pronto para retirada — pode vir buscar na loja.",
        }
      : step,
  );
  const short = orderId.slice(0, 8).toUpperCase();
  const wa = waLink(
    shopPhone,
    `Olá! Sou o pedido #${short} e preciso avisar algo sobre a entrega.`,
  );
  const showFloat = Boolean(orderId) && etapa !== "entregue" && !open;
  const banner = pickup
    ? "🛍️ SEU PEDIDO ESTÁ PRONTO PARA RETIRADA! Pode vir buscar na loja."
    : "🛵 SEU PEDIDO SAIU PARA ENTREGA! Fique atento ao portão/campainha para receber seu pedido.";

  return (
    <>
      {showFloat ? (
        <button
          type="button"
          onClick={() => {
            primePedidoAlerts();
            setOpen(true);
          }}
          className={`fixed left-1/2 z-[46] inline-flex h-11 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center rounded-full bg-[#10B981] px-4 text-center text-[13px] font-semibold text-[#052E22] shadow-lg ${
            clearCartBar
              ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom))]"
              : "bottom-[max(1rem,env(safe-area-inset-bottom))]"
          }`}
        >
          🛵 Acompanhar meu pedido #{short}
        </button>
      ) : null}

      {open && orderId ? (
        <div className="fixed inset-0 z-[85] flex items-end justify-center bg-zinc-950/55 p-3 sm:items-center">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pedido-ao-vivo-titulo"
            className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {etapa === "saiu" ? (
              <p className="rounded-2xl bg-[#10B981] px-4 py-3 text-[14px] font-semibold leading-relaxed text-[#052E22]">
                {banner}
              </p>
            ) : null}
            <p className="mt-3 text-[12px] font-semibold tracking-[0.08em] text-zinc-500 uppercase">
              {shopName}
            </p>
            <h2 id="pedido-ao-vivo-titulo" className="mt-1 text-[1.25rem] font-semibold text-zinc-950">
              Pedido #{short}
            </h2>
            {missing ? (
              <p className="mt-2 text-[13px] font-medium text-zinc-600">
                A loja está registrando o pedido. A linha do tempo atualiza sozinha.
              </p>
            ) : null}
            <ol className="mt-5 space-y-0">
              {steps.map((step, index) => {
                const done = index < active;
                const current = index === active;
                return (
                  <li key={step.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span
                        className={`mt-1 size-3.5 rounded-full ${
                          done || current ? "bg-[#10B981]" : "bg-zinc-200"
                        } ${current ? "animate-pulse" : ""}`}
                      />
                      {index < steps.length - 1 ? (
                        <span
                          className={`w-0.5 flex-1 ${done ? "bg-[#10B981]" : "bg-zinc-200"}`}
                          style={{ minHeight: 36 }}
                        />
                      ) : null}
                    </div>
                    <div className={`pb-5 ${current ? "" : done ? "opacity-80" : "opacity-45"}`}>
                      <p className="text-[15px] font-semibold text-zinc-950">{step.title}</p>
                      {current || done ? (
                        <p className="mt-1 text-[13px] font-medium leading-relaxed text-zinc-700">
                          {step.text}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
            </div>
            <div className="shrink-0 space-y-2 border-t border-zinc-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {wa !== "#" ? (
              <a
                href={wa}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-zinc-950 px-3 text-center text-[13px] font-semibold text-white"
              >
                📲 Falar com a Loja no WhatsApp
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-11 w-full items-center justify-center text-[13px] font-semibold text-zinc-600"
            >
              Continuar na loja
            </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
