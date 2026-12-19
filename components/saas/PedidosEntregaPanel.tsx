"use client";

import {
  Bike,
  FlaskConical,
  Loader2,
  Printer,
  MessageCircle,
  Plus,
  Volume2,
  Zap,
} from "lucide-react";
import { Icon3D } from "@/components/ui/Icon3D";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  announceOrderByVoice,
  installKitchenAudioUnlock,
  isKitchenAudioBlocked,
  isManagerVoiceEnabled,
  markOrdersAnnounced,
  playKitchenSiren,
  releaseDemoAnnouncement,
  repeatLastOrder,
  setManagerVoiceEnabled,
  silenceSpeechQueue,
  subscribeKitchenAudio,
  subscribeManagerVoice,
  testManagerVoice,
  unlockBrowserAudio,
  wasOrderAnnounced,
} from "@/lib/voice-announcer";
import {
  ChamarEntregadorModal,
  type EntregaDespacho,
} from "@/components/painel/ChamarEntregadorModal";
import { formatBRL } from "@/lib/saas/commerce";
import { waLink } from "@/components/saas/layouts/shared";
import {
  imprimirComandaMontada,
  ThermalReceiptSlip,
  type ComandaParaImprimir,
  type ThermalPaperMm,
  type ThermalReceiptOrder,
} from "@/components/saas/ThermalReceiptPrint";

type BoardLane = "novos" | "preparo" | "entrega" | "concluidos" | "agenda";

type OrderRow = {
  id: string;
  status: string;
  payMethod?: string;
  fulfillment: string;
  delivery_option?: string;
  fulfillment_status?: string;
  fila_status?: string;
  pagamento_confirmado?: boolean;
  visualizado?: boolean;
  customerName: string;
  whatsapp?: string;
  address: string;
  notes?: string;
  total: number;
  createdAt: string;
  paidAt?: string;
  uberDirectId?: string;
  uberDirectStatus?: string;
  uberTrackingUrl?: string;
  items?: {
    nome: string;
    qty: number;
    subtotal: number;
    obs?: string;
    complementos?: { grupo: string; nome: string; qty: number; preco: number }[];
  }[];
  empresa?: string;
  external_source?: string;
  valorProdutos?: number;
  valorFrete?: number;
  couponDiscount?: number;
  changeFor?: number;
  entregador_id?: string;
  entregador_nome?: string;
  isDemo?: boolean;
};

export type PedidosAppointment = {
  id: string;
  status: string;
  dateLabel: string;
  timeSlot: string;
  customerName: string;
  customerWhatsapp: string;
  total: number;
  services: { nome: string; qty: number }[];
  createdAt: string;
};

type Props = {
  siteId: string;
  storeName?: string;
  storePhone?: string;
  appointments?: PedidosAppointment[];
  onStatsChange?: (stats: {
    vendasHoje: number;
    faturamentoMes: number;
  }) => void;
  onConfirmAppointmentWa?: (appt: PedidosAppointment) => void;
};

const LANES: { id: BoardLane; label: string }[] = [
  { id: "novos", label: "Novos" },
  { id: "preparo", label: "Preparo" },
  { id: "entrega", label: "Entrega" },
  { id: "concluidos", label: "Concluídos" },
  { id: "agenda", label: "Agenda" },
];

function pagoNoPix(o: OrderRow): boolean {
  const method = String(o.payMethod || "").toLowerCase();
  const paid =
    o.pagamento_confirmado === true ||
    o.status === "paid" ||
    Boolean(String(o.paidAt || "").trim());
  return method === "pix" && paid;
}

function displayNumber(order: OrderRow, all: OrderRow[]): string {
  const day = new Date(order.createdAt).toDateString();
  const sameDay = all
    .filter((row) => new Date(row.createdAt).toDateString() === day)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const index = Math.max(1, sameDay.findIndex((row) => row.id === order.id) + 1);
  return `#${String(index).padStart(3, "0")}`;
}

function paymentLabel(order: OrderRow): string {
  const method = String(order.payMethod || "").toLowerCase();
  if (method === "pix") return "PIX PAGO";
  if (method === "card") return "CARTÃO";
  return "DINHEIRO";
}

function despachoDe(o: OrderRow, all: OrderRow[]): EntregaDespacho {
  return {
    id: o.id,
    orderLabel: displayNumber(o, all),
    customerName: o.customerName || "Cliente",
    phone: String(o.whatsapp || ""),
    address: String(o.address || ""),
    total: Number(o.total) || 0,
    pagoNoPix: pagoNoPix(o),
  };
}

function isAwaitingPayment(o: OrderRow): boolean {
  const fila = String(o.fila_status || "").toLowerCase();
  const fs = String(o.fulfillment_status || "").toLowerCase();
  if (fila === "aguardando_pagamento" || fs === "aguardando_pagamento") {
    return true;
  }
  if (o.pagamento_confirmado === false) return true;
  if (o.status === "pending" || o.status === "failed") return true;
  return false;
}

function laneForOrder(o: OrderRow): BoardLane {
  const fs = String(o.fulfillment_status || o.fila_status || o.status || "").toLowerCase();
  if (
    fs === "delivered" ||
    fs === "concluido" ||
    fs === "concluidos" ||
    fs === "done"
  ) {
    return "entrega";
  }
  if (
    fs === "out_for_delivery" ||
    fs === "uber_dispatched" ||
    fs === "em_entrega" ||
    fs === "entrega" ||
    fs === "saiu_para_entrega" ||
    fs === "retirada" ||
    fs === "ready"
  ) {
    return "entrega";
  }
  if (fs === "preparing" || fs === "em_preparo" || fs === "preparo") {
    return "preparo";
  }
  return "novos";
}

function isDemoOrder(o: OrderRow): boolean {
  return o.isDemo === true || o.id === "DEMO-01" || o.external_source === "DEMO";
}

function waitMinutes(iso: string, now: number): number {
  const start = Date.parse(iso);
  if (!Number.isFinite(start)) return 0;
  return Math.max(0, Math.floor((now - start) / 60000));
}

function isConcluded(o: OrderRow): boolean {
  const fs = String(o.fulfillment_status || "").toLowerCase();
  return (
    fs === "delivered" ||
    fs === "concluido" ||
    fs === "concluidos" ||
    fs === "done"
  );
}

function nextLane(lane: BoardLane): BoardLane | null {
  if (lane === "novos") return "preparo";
  if (lane === "preparo") return "entrega";
  if (lane === "entrega") return null;
  return null;
}

function statusForLane(lane: BoardLane): string {
  if (lane === "preparo") return "em_preparo";
  if (lane === "entrega") return "out_for_delivery";
  if (lane === "novos") return "novo";
  return "delivered";
}

function statusWaMessage(
  store: string,
  order: OrderRow,
  lane: BoardLane,
): string {
  const code = `#${order.id.slice(0, 8).toUpperCase()}`;
  const name = order.customerName || "cliente";
  if (lane === "preparo") {
    return `Oi ${name}! Seu pedido ${code} da *${store}* foi aceito e entrou em preparo 🔥 Já já fica pronto.`;
  }
  if (lane === "entrega") {
    return order.fulfillment === "pickup"
      ? `Oi ${name}! Seu pedido ${code} da *${store}* está pronto para retirada no balcão ✅`
      : `Oi ${name}! Seu pedido ${code} da *${store}* saiu para entrega 🛵`;
  }
  return `Oi ${name}! Pedido ${code} da *${store}* concluído. Obrigado! 😊`;
}

let kitchenBellCtx: AudioContext | null = null;

function kitchenBellContext(): AudioContext | null {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    if (!kitchenBellCtx || kitchenBellCtx.state === "closed") {
      kitchenBellCtx = new Ctx();
    }
    if (kitchenBellCtx.state === "suspended") void kitchenBellCtx.resume();
    return kitchenBellCtx;
  } catch {
    return null;
  }
}

/** Double counter bell: two clean strikes, peak under clipping, every 2.5s. */
function playKitchenDoubleBell() {
  const ctx = kitchenBellContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-10, now);
  comp.knee.setValueAtTime(8, now);
  comp.ratio.setValueAtTime(3, now);
  comp.attack.setValueAtTime(0.003, now);
  comp.release.setValueAtTime(0.18, now);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.92, now);
  comp.connect(master);
  master.connect(ctx.destination);

  const strike = (when: number, freq: number) => {
    const fundamental = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    fundamental.type = "sine";
    overtone.type = "sine";
    fundamental.frequency.setValueAtTime(freq, when);
    overtone.frequency.setValueAtTime(freq * 2.01, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.78, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.42);
    const over = ctx.createGain();
    over.gain.setValueAtTime(0.28, when);
    fundamental.connect(gain);
    overtone.connect(over);
    over.connect(gain);
    gain.connect(comp);
    fundamental.start(when);
    overtone.start(when);
    fundamental.stop(when + 0.46);
    overtone.stop(when + 0.46);
  };

  strike(now, 880);
  strike(now + 0.18, 1318);
  window.setTimeout(() => {
    try {
      master.disconnect();
      comp.disconnect();
    } catch {
      /* node already gone */
    }
  }, 800);
}

function advanceLabel(from: BoardLane): string {
  if (from === "novos") return "Aceitar Pedido";
  if (from === "preparo") return "Despachar / Saiu para Entrega";
  return "Concluir Pedido";
}

export function PedidosEntregaPanel({
  siteId,
  storeName = "sua loja",
  storePhone = "",
  appointments = [],
  onStatsChange,
  onConfirmAppointmentWa,
}: Props) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lane, setLane] = useState<BoardLane>("novos");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [extOpen, setExtOpen] = useState(false);
  const [extSaving, setExtSaving] = useState(false);
  const [extNome, setExtNome] = useState("");
  const [extWhats, setExtWhats] = useState("");
  const [extTotal, setExtTotal] = useState("");
  const [extItens, setExtItens] = useState("");
  const [extSource, setExtSource] = useState<"ifood" | "99">("ifood");
  const [despacho, setDespacho] = useState<EntregaDespacho | null>(null);
  const [autoPrint, setAutoPrint] = useState(false);
  const [paperMm, setPaperMm] = useState<ThermalPaperMm>(80);
  const [comandaParaImprimir, setComandaParaImprimir] =
    useState<ComandaParaImprimir | null>(null);
  const [printerHelpOpen, setPrinterHelpOpen] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [audioBlocked, setAudioBlocked] = useState(true);
  const [demoBusy, setDemoBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [motoboyPhone, setMotoboyPhone] = useState("");
  const [fleet, setFleet] = useState<
    { id: string; nome: string; status: string }[]
  >([]);
  const [assigningId, setAssigningId] = useState("");
  const autoPrintKey = `myn-auto-print:${siteId}`;
  const paperKey = `myn-print-mm:${siteId}`;

  useEffect(() => {
    try {
      setAutoPrint(window.localStorage.getItem(autoPrintKey) === "1");
      setPaperMm(window.localStorage.getItem(paperKey) === "58" ? 58 : 80);
    } catch {
      setAutoPrint(false);
    }
  }, [autoPrintKey, paperKey]);

  useEffect(() => {
    setVoiceOn(isManagerVoiceEnabled());
    return subscribeManagerVoice(() => setVoiceOn(isManagerVoiceEnabled()));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/lojista/operacao?siteId=${encodeURIComponent(siteId)}`,
        );
        const data = (await res.json()) as { motoboy_whatsapp?: string };
        if (!cancelled && data.motoboy_whatsapp) {
          setMotoboyPhone(data.motoboy_whatsapp);
        }
      } catch {
        /* o modal ainda lê o número salvo neste aparelho */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/lojista/pedidos?siteId=${encodeURIComponent(siteId)}`,
      );
      const data = (await res.json()) as {
        ok?: boolean;
        orders?: OrderRow[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível carregar pedidos.");
      }
      const next = (data.orders || []).filter((o) => !isAwaitingPayment(o));
      setOrders(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar");
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    void load();
    const t = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(t);
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    async function loadFleet() {
      try {
        const res = await fetch(
          `/api/lojista/entregadores?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store", credentials: "include" },
        );
        const data = (await res.json()) as {
          ok?: boolean;
          drivers?: { id: string; nome: string; status: string }[];
        };
        if (!cancelled && data.ok) {
          setFleet(
            (data.drivers || []).filter((driver) => driver.status === "aprovado"),
          );
        }
      } catch {
        /* a escolha manual aparece no próximo ciclo */
      }
    }
    void loadFleet();
    const timer = window.setInterval(() => void loadFleet(), 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [siteId]);

  async function assignDriver(order: OrderRow, driverId: string) {
    setAssigningId(order.id);
    setError(null);
    try {
      const res = await fetch("/api/lojista/entregadores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          siteId,
          action: "atribuir",
          orderId: order.id,
          driverId,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível escolher o motoboy.");
      }
      const chosen = fleet.find((driver) => driver.id === driverId);
      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id
            ? {
                ...row,
                entregador_id: driverId,
                entregador_nome: driverId ? chosen?.nome || row.entregador_nome : "",
              }
            : row,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atribuir o motoboy.");
    } finally {
      setAssigningId("");
    }
  }

  const demoOrder = useMemo(
    () => orders.find((order) => isDemoOrder(order)) || null,
    [orders],
  );
  const boardOrders = orders;

  const unackedNovos = useMemo(
    () =>
      boardOrders.filter(
        (o) =>
          !isAwaitingPayment(o) &&
          !o.visualizado &&
          laneForOrder(o) === "novos" &&
          !isConcluded(o),
      ),
    [boardOrders],
  );
  const novosCount = unackedNovos.length;

  useEffect(() => {
    const stopUnlock = installKitchenAudioUnlock();
    const syncBlocked = () => setAudioBlocked(isKitchenAudioBlocked());
    syncBlocked();
    const stopListen = subscribeKitchenAudio(syncBlocked);
    const unlock = () => {
      kitchenBellContext();
      unlockBrowserAudio();
      syncBlocked();
    };
    window.addEventListener("pointerdown", unlock);
    return () => {
      stopUnlock();
      stopListen();
      window.removeEventListener("pointerdown", unlock);
    };
  }, []);

  useEffect(() => {
    if (unackedNovos.length === 0) return;
    playKitchenDoubleBell();
    const t = window.setInterval(() => playKitchenDoubleBell(), 2500);
    return () => window.clearInterval(t);
  }, [unackedNovos.length]);

  const announcedRef = useRef<Set<string> | null>(null);
  const unackedKey = unackedNovos.map((order) => order.id).join("|");
  useEffect(() => {
    if (loading) return;
    if (announcedRef.current === null) {
      announcedRef.current = new Set(
        unackedNovos.filter((order) => !isDemoOrder(order)).map((order) => order.id),
      );
      markOrdersAnnounced([...announcedRef.current]);
    }
    const fresh = unackedNovos.filter((order) => {
      if (announcedRef.current?.has(order.id)) return false;
      if (isDemoOrder(order)) return true;
      return !wasOrderAnnounced(order.id);
    });
    if (fresh.length === 0) return;
    for (const order of fresh) announcedRef.current.add(order.id);
    for (const order of fresh) {
      announceOrderByVoice(
        {
          id: order.id,
          orderNumber: isDemoOrder(order)
            ? "DEMO-01"
            : displayNumber(order, orders).replace(/^#/, ""),
          customerName: order.customerName,
          items: order.items,
          total: order.total,
          payMethod: order.payMethod,
          fulfillment: order.fulfillment,
          notes: order.notes,
          address: order.address,
          paid:
            order.pagamento_confirmado === true ||
            order.status === "paid" ||
            Boolean(order.paidAt),
          isDemo: isDemoOrder(order),
        },
        { force: isDemoOrder(order) },
      );
    }
  }, [unackedKey, unackedNovos, orders, loading]);

  useEffect(() => {
    const now = new Date();
    const startDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime();
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    let vendasHoje = 0;
    let faturamentoMes = 0;
    for (const o of orders) {
      if (isDemoOrder(o)) continue;
      const t = new Date(o.createdAt).getTime();
      if (!Number.isFinite(t)) continue;
      const paid =
        o.status === "paid" || Boolean(o.paidAt) || Boolean(o.external_source);
      if (t >= startDay) vendasHoje += 1;
      if (t >= startMonth && paid) faturamentoMes += Number(o.total) || 0;
    }
    onStatsChange?.({ vendasHoje, faturamentoMes });
  }, [orders, onStatsChange]);

  const filtered = useMemo(
    () =>
      boardOrders.filter((o) => {
        if (lane === "agenda") return false;
        if (isAwaitingPayment(o)) return false;
        if (lane === "concluidos") return isConcluded(o);
        if (isConcluded(o)) return false;
        return laneForOrder(o) === lane;
      }),
    [boardOrders, lane],
  );

  const counts = useMemo(() => {
    const c: Record<BoardLane, number> = {
      novos: 0,
      preparo: 0,
      entrega: 0,
      concluidos: 0,
      agenda: appointments.length,
    };
    for (const o of boardOrders) {
      if (isAwaitingPayment(o)) continue;
      if (isConcluded(o)) {
        c.concluidos += 1;
        continue;
      }
      const l = laneForOrder(o);
      if (l !== "agenda" && l !== "concluidos") c[l] += 1;
    }
    return c;
  }, [boardOrders, appointments.length]);

  async function acknowledgeOrder(order: OrderRow) {
    if (order.visualizado || isAwaitingPayment(order)) return;
    setOrders((prev) =>
      prev.map((row) =>
        row.id === order.id ? { ...row, visualizado: true } : row,
      ),
    );
    try {
      await fetch("/api/lojista/pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          orderId: order.id,
          visualizado: true,
        }),
      });
    } catch {
      /* the next poll restores the flag if the write failed */
    }
  }

  async function advanceOrder(order: OrderRow, forceConclude = false) {
    const current = laneForOrder(order);
    if (autoPrint && current === "novos" && !forceConclude) {
      printComanda(order);
    }
    const target = forceConclude
      ? "delivered"
      : statusForLane(nextLane(current) || "entrega");
    const waLane: BoardLane = forceConclude
      ? "entrega"
      : nextLane(current) || "entrega";
    setBusyId(order.id);
    setError(null);
    setOrders((prev) =>
      prev.map((row) =>
        row.id === order.id
          ? {
              ...row,
              visualizado: true,
              fulfillment_status: forceConclude ? "delivered" : target,
              fila_status: forceConclude
                ? "concluido"
                : target === "em_preparo"
                  ? "em_preparo"
                  : row.fila_status,
            }
          : row,
      ),
    );
    try {
      const res = await fetch("/api/lojista/pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          orderId: order.id,
          fulfillment_status: forceConclude ? "delivered" : target,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Falha ao atualizar status.");
      }
      await load();
      if (!isDemoOrder(order)) {
        const href = waLink(
          order.whatsapp || "",
          forceConclude
            ? statusWaMessage(storeName, order, "entrega").replace(
                /pronto para retirada|saiu para entrega.*/,
                "foi concluído. Obrigado!",
              )
            : statusWaMessage(storeName, order, waLane),
        );
        if (href && href !== "#") {
          window.open(href, "_blank", "noopener,noreferrer");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar");
    } finally {
      setBusyId(null);
    }
  }

  function montarEImprimir(order: ThermalReceiptOrder, storeLabel = storeName) {
    flushSync(() => {
      setComandaParaImprimir({
        store: {
          name: storeLabel,
          phone: storePhone,
          whatsapp: storePhone,
        },
        order,
      });
    });
    imprimirComandaMontada();
  }

  function printComanda(order: OrderRow) {
    montarEImprimir(
      {
        id: order.id,
        customerName: order.customerName,
        whatsapp: order.whatsapp,
        address: order.address,
        notes: order.notes,
        total: order.total,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
        status: order.status,
        fulfillment: order.fulfillment,
        external_source: order.external_source,
        items: order.items,
        kind: order.fulfillment === "pickup" ? "pickup" : "delivery",
        displayNumber: isDemoOrder(order)
          ? "#DEMO-01"
          : displayNumber(order, orders),
        subtotal: order.valorProdutos,
        deliveryFee: order.valorFrete,
        discount: order.couponDiscount,
        paymentLabel: paymentLabel(order),
        changeFor: order.changeFor,
      },
      order.empresa || storeName,
    );
  }

  function testarImpressora() {
    montarEImprimir({
      id: "TESTE",
      displayNumber: "#TESTE",
      customerName: "Teste MYN",
      fulfillment: "pickup",
      kind: "pickup",
      items: [{ nome: "Combo Smash", qty: 1, subtotal: 35 }],
      subtotal: 35,
      deliveryFee: 0,
      total: 35,
      paymentLabel: "PIX PAGO",
      status: "paid",
      paidAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
  }

  async function simularPedido() {
    setDemoBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/lojista/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, demo: true }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        order?: OrderRow;
      };
      if (!res.ok || !data.ok || !data.order) {
        throw new Error(data.error || "Não foi possível iniciar a simulação.");
      }
      const demo = data.order;
      setLane("novos");
      setNowMs(Date.now());
      unlockBrowserAudio();
      setManagerVoiceEnabled(true);
      playKitchenSiren();
      releaseDemoAnnouncement(demo.id);
      announceOrderByVoice(
        {
          id: demo.id,
          orderNumber: "DEMO-01",
          customerName: demo.customerName,
          items: demo.items,
          total: demo.total,
          payMethod: demo.payMethod || "pix",
          fulfillment: demo.fulfillment,
          notes: "Pedido de demonstração",
          address: demo.address,
          paid: true,
          isDemo: true,
        },
        { force: true },
      );
      markOrdersAnnounced([demo.id]);
      announcedRef.current?.add(demo.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao simular pedido.");
    } finally {
      setDemoBusy(false);
    }
  }

  async function sairDaSimulacao() {
    setDemoBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/lojista/pedidos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, demo: true, orderId: "DEMO-01" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível sair da simulação.");
      }
      setOrders((prev) => prev.filter((order) => !isDemoOrder(order)));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao sair da simulação.");
    } finally {
      setDemoBusy(false);
    }
  }

  function escolherBobina(mm: ThermalPaperMm) {
    setPaperMm(mm);
    try {
      window.localStorage.setItem(paperKey, String(mm));
    } catch {
      /* a largura vale só nesta sessão */
    }
  }

  async function createExternalOrder() {
    const total = Number(String(extTotal).replace(",", "."));
    if (!extNome.trim() || !Number.isFinite(total) || total <= 0) {
      setError("Informe cliente e valor do pedido externo.");
      return;
    }
    setExtSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/lojista/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          customerName: extNome.trim(),
          whatsapp: extWhats.trim(),
          total,
          notes: extItens.trim(),
          external_source: extSource === "99" ? "99Food" : "iFood",
          fulfillment: "delivery",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        order?: OrderRow;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Falha ao lançar pedido externo.");
      }
      const created = data.order;
      if (created?.id) {
        announceOrderByVoice(
          {
            id: created.id,
            orderNumber: created.id.slice(0, 8).toUpperCase(),
            customerName: created.customerName || extNome.trim(),
            items: created.items,
            total: created.total || total,
            payMethod: created.payMethod || "on_delivery",
            fulfillment: created.fulfillment || "delivery",
            notes: created.notes,
            address: created.address,
            paid: false,
          },
          { force: true },
        );
        announcedRef.current?.add(created.id);
        markOrdersAnnounced([created.id]);
      }
      setExtNome("");
      setExtWhats("");
      setExtTotal("");
      setExtItens("");
      setExtOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao lançar");
    } finally {
      setExtSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7">
      {audioBlocked ? (
        <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-950">
          Toque na tela para ativar o áudio da cozinha
        </p>
      ) : null}
      <div className="flex flex-col gap-2 min-[720px]:flex-row min-[720px]:items-center min-[720px]:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              aria-expanded={soundOpen}
              onClick={() => {
                setSoundOpen((open) => !open);
                setPrinterOpen(false);
              }}
              className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-zinc-300 bg-white px-3 text-[13px] font-semibold text-zinc-950"
            >
              <Icon3D icon={Volume2} size="sm" />
              Som & Locutor IA
            </button>
            {soundOpen ? (
              <div className="absolute left-0 z-30 mt-2 w-[min(18rem,calc(100vw-2.5rem))] rounded-2xl border border-zinc-200 bg-white p-3 shadow-lg">
                <p className="text-[12px] font-semibold text-zinc-600">
                  {voiceOn ? "Sirene ativa" : "Sirene desligada"}
                  {novosCount ? ` · campainha tocando (${novosCount})` : ""}
                </p>
                <div className="mt-2 grid gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      unlockBrowserAudio();
                      setManagerVoiceEnabled(!voiceOn);
                    }}
                    className="inline-flex min-h-11 items-center rounded-xl px-3 text-left text-[13px] font-semibold text-zinc-950 hover:bg-zinc-50"
                  >
                    {voiceOn ? "Desligar sirene" : "Ativar sirene"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unlockBrowserAudio();
                      testManagerVoice();
                    }}
                    className="inline-flex min-h-11 items-center rounded-xl px-3 text-left text-[13px] font-semibold text-zinc-950 hover:bg-zinc-50"
                  >
                    Testar voz
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unlockBrowserAudio();
                      repeatLastOrder();
                    }}
                    className="inline-flex min-h-11 items-center rounded-xl px-3 text-left text-[13px] font-semibold text-zinc-950 hover:bg-zinc-50"
                  >
                    Repetir último
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unlockBrowserAudio();
                      playKitchenDoubleBell();
                    }}
                    className="inline-flex min-h-11 items-center rounded-xl px-3 text-left text-[13px] font-semibold text-zinc-950 hover:bg-zinc-50"
                  >
                    Campainha
                  </button>
                  <button
                    type="button"
                    onClick={() => silenceSpeechQueue()}
                    className="inline-flex min-h-11 items-center rounded-xl px-3 text-left text-[13px] font-semibold text-zinc-950 hover:bg-zinc-50"
                  >
                    Silenciar
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <div className="relative">
            <button
              type="button"
              aria-expanded={printerOpen}
              onClick={() => {
                setPrinterOpen((open) => !open);
                setSoundOpen(false);
              }}
              className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-zinc-300 bg-white px-3 text-[13px] font-semibold text-zinc-950"
            >
              <Icon3D icon={Printer} size="sm" />
              Impressora ({paperMm}mm)
            </button>
            {printerOpen ? (
              <div className="absolute left-0 z-30 mt-2 w-[min(20rem,calc(100vw-2.5rem))] rounded-2xl border border-zinc-200 bg-white p-3 shadow-lg">
                <label className="flex min-h-11 items-center gap-2 text-[13px] font-semibold text-zinc-950">
                  <input
                    type="checkbox"
                    checked={autoPrint}
                    onChange={(event) => {
                      const next = event.target.checked;
                      setAutoPrint(next);
                      try {
                        window.localStorage.setItem(autoPrintKey, next ? "1" : "0");
                      } catch {
                        /* o toggle vale só nesta sessão */
                      }
                    }}
                  />
                  <Icon3D icon={Zap} size="sm" variant="emerald" />
                  Auto-imprimir ao aceitar pedido
                </label>
                <div className="mt-2 inline-flex rounded-full border border-zinc-300 p-1">
                  {([58, 80] as const).map((mm) => (
                    <button
                      key={mm}
                      type="button"
                      onClick={() => escolherBobina(mm)}
                      className={`h-9 rounded-full px-3 text-[12px] font-semibold ${
                        paperMm === mm ? "bg-zinc-950 text-white" : "text-zinc-800"
                      }`}
                    >
                      {mm}mm
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => testarImpressora()}
                  className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-zinc-300 px-3 text-[13px] font-semibold text-zinc-950"
                >
                  Testar Impressora
                </button>
                <button
                  type="button"
                  aria-expanded={printerHelpOpen}
                  onClick={() => setPrinterHelpOpen((open) => !open)}
                  className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-full px-3 text-[13px] font-semibold text-zinc-700"
                >
                  ? Como conectar impressora
                </button>
                {printerHelpOpen ? (
                  <ol className="mt-1 list-decimal space-y-2 pl-4 text-[12px] font-medium leading-relaxed text-zinc-700">
                    <li>
                      PC (USB/Wi-Fi): instale o driver no Windows e deixe a impressora como padrão. Dica opcional: abra o Chrome com `--kiosk-printing` para imprimir direto, sem pop-up.
                    </li>
                    <li>
                      Celular (Bluetooth): pareie a mini-impressora no Bluetooth do celular, ou use o app gratuito RawBT no Android.
                    </li>
                    <li>
                      Toque em Testar Impressora e confira se saiu o Pedido #TESTE.
                    </li>
                  </ol>
                ) : null}
              </div>
            ) : null}
          </div>
          <span className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-emerald-700">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
            Ao vivo
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExtOpen((v) => !v)}
          className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white hover:bg-zinc-800 min-[720px]:w-auto"
        >
          <Plus className="size-3.5" strokeWidth={1.75} aria-hidden />
          + Pedido Externo (iFood / Balcão)
        </button>
      </div>

      {demoOrder ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2">
          <p className="text-[13px] font-semibold text-amber-950">
            Simulação #DEMO-01 · Entrega · Rua das Flores, 120 - Centro · 1x Combo Smash + 1x Refri · R$ 48,00 · Taxa R$ 6,00 · Pix Pago
          </p>
          <button
            type="button"
            disabled={demoBusy}
            onClick={() => void sairDaSimulacao()}
            className="inline-flex min-h-11 items-center rounded-full border border-amber-300 bg-white px-3 text-[13px] font-semibold text-zinc-950 disabled:opacity-50"
          >
            {demoBusy ? "Salvando..." : "Sair da Simulação"}
          </button>
        </div>
      ) : null}

      {novosCount > 0 ? (
        <div
          role="alert"
          className="mt-4 animate-pulse rounded-2xl border-2 border-red-700 bg-red-600 px-4 py-3 text-[15px] font-bold leading-snug text-white shadow-[0_12px_30px_-16px_rgba(185,28,28,0.9)]"
        >
          NOVO PEDIDO CONFIRMADO! Clique no pedido ou em &quot;Aceitar
          Pedido&quot; para silenciar
        </div>
      ) : null}

      {extOpen ? (
        <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-[13px] font-semibold text-zinc-950">
            Lançar Pedido Externo (iFood / 99)
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="text-[12px] font-semibold text-zinc-900">
              Origem
              <select
                value={extSource}
                onChange={(e) =>
                  setExtSource(e.target.value === "99" ? "99" : "ifood")
                }
                className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-950"
              >
                <option value="ifood">iFood</option>
                <option value="99">99Food</option>
              </select>
            </label>
            <label className="text-[12px] font-semibold text-zinc-900">
              Cliente *
              <input
                value={extNome}
                onChange={(e) => setExtNome(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-950"
                placeholder="Nome"
              />
            </label>
            <label className="text-[12px] font-semibold text-zinc-900">
              WhatsApp
              <input
                value={extWhats}
                onChange={(e) => setExtWhats(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-950"
                placeholder="11999999999"
                inputMode="tel"
              />
            </label>
            <label className="text-[12px] font-semibold text-zinc-900">
              Total (R$) *
              <input
                value={extTotal}
                onChange={(e) => setExtTotal(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-950"
                placeholder="49,90"
                inputMode="decimal"
              />
            </label>
            <label className="text-[12px] font-semibold text-zinc-900 sm:col-span-2">
              Itens / obs.
              <textarea
                value={extItens}
                onChange={(e) => setExtItens(e.target.value)}
                className="mt-1 min-h-[72px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-950"
                placeholder="2x Burger, 1x Coca…"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={extSaving}
            onClick={() => void createExternalOrder()}
            className="mt-3 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-40"
          >
            {extSaving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : null}
            Salvar no quadro
          </button>
        </div>
      ) : null}

      <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
        {LANES.map((l) => {
          const active = lane === l.id;
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setLane(l.id)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold opacity-100 transition ${
                active
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-300 bg-white text-zinc-950 hover:border-zinc-900"
              }`}
            >
              {l.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-900"
                }`}
              >
                {counts[l.id]}
              </span>
            </button>
          );
        })}
      </div>

      {lane === "agenda" ? (
        appointments.length === 0 ? (
          <p className="mt-4 text-[13px] font-medium text-zinc-800">
            Nenhum agendamento recente. Horários marcados na loja aparecem aqui.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-100">
            {appointments.map((appt) => {
              const lista = appt.services
                .map((s) => (s.qty > 1 ? `${s.qty}× ${s.nome}` : s.nome))
                .join(", ");
              return (
                <li
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-zinc-950">
                      {appt.customerName}
                    </p>
                    <p className="mt-0.5 text-[13px] font-medium text-zinc-800">
                      {appt.dateLabel} às {appt.timeSlot} · {appt.customerWhatsapp}
                    </p>
                    <p className="mt-1 text-[13px] text-zinc-900">{lista}</p>
                    <p className="mt-1 text-[14px] font-semibold tabular-nums text-zinc-950">
                      {formatBRL(appt.total)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onConfirmAppointmentWa?.(appt)}
                    className="inline-flex h-11 items-center rounded-full bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700"
                  >
                    Confirmar Horário no WhatsApp
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : loading ? (
        <p className="mt-4 inline-flex items-center gap-2 text-[13px] font-medium text-zinc-800">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Carregando…
        </p>
      ) : filtered.length === 0 ? (
        lane === "novos" ? (
          <div className="mt-4 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-6 text-center">
            <p className="text-[15px] font-semibold text-zinc-950">
              Nenhum pedido novo agora
            </p>
            <p className="mx-auto mt-1 max-w-md text-[13px] font-medium leading-relaxed text-zinc-700">
              Simule um pedido real para ouvir a sirene, o locutor e testar Aceitar, Preparo, Entrega e a impressão.
            </p>
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => void simularPedido()}
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-50"
            >
              {demoBusy ? (
                "Salvando..."
              ) : (
                <span className="inline-flex items-center gap-2">
                  <Icon3D icon={FlaskConical} size="sm" variant="amber" />
                  Simular Pedido Real Agora
                </span>
              )}
            </button>
          </div>
        ) : (
          <p className="mt-4 text-[13px] font-medium text-zinc-800">
            Nenhum pedido nesta etapa. Novos checkouts e lançamentos externos
            aparecem em Novos.
          </p>
        )
      ) : (
        <ul className="mt-4 divide-y divide-zinc-100">
          {filtered.map((o) => {
            const current = laneForOrder(o);
            const next = nextLane(current);
            return (
              <li
                key={o.id}
                onClick={() => void acknowledgeOrder(o)}
                className="flex cursor-pointer flex-wrap items-start justify-between gap-3 py-4"
              >
                <div className="min-w-0">
                  {lane === "novos" || lane === "preparo" || lane === "entrega" ? (
                    (() => {
                      const mins = waitMinutes(o.createdAt, nowMs);
                      const tone =
                        mins >= 30
                          ? "animate-pulse bg-red-600 text-white"
                          : mins >= 15
                            ? "bg-amber-100 text-amber-950"
                            : "bg-emerald-100 text-emerald-900";
                      return (
                        <p className={`mb-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${tone}`}>
                          {mins} min
                        </p>
                      );
                    })()
                  ) : null}
                  <p className="truncate text-[15px] font-semibold text-zinc-950">
                    {isDemoOrder(o) ? "#DEMO-01" : `#${o.id.slice(0, 8).toUpperCase()}`} ·{" "}
                    {o.customerName || "Cliente"}
                    {o.external_source && o.external_source !== "DEMO" ? (
                      <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                        {o.external_source}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[13px] font-medium text-zinc-800">
                    {o.fulfillment === "pickup" ? "Retirada" : "Entrega"}
                    {o.delivery_option === "own" ? " · Motoboy" : ""} ·{" "}
                    {formatBRL(o.total)} · {isDemoOrder(o) ? "Pix Pago" : o.status}
                  </p>
                  {o.address ? (
                    <p className="mt-0.5 text-[12px] font-medium text-zinc-800">
                      {o.address}
                    </p>
                  ) : null}
                  {o.entregador_id && o.entregador_nome ? (
                    <p className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-semibold text-emerald-900">
                      Em rota com: {o.entregador_nome}
                    </p>
                  ) : null}
                  {fleet.length > 1 &&
                  o.fulfillment !== "pickup" &&
                  (current === "preparo" || current === "entrega") ? (
                    <label
                      className="mt-2 block text-[12px] font-semibold text-zinc-700"
                      onClick={(event) => event.stopPropagation()}
                    >
                      Atribuir a:
                      <select
                        value={o.entregador_id || ""}
                        disabled={assigningId === o.id}
                        onChange={(event) => {
                          event.stopPropagation();
                          void assignDriver(o, event.target.value);
                        }}
                        className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[13px] font-semibold text-zinc-950"
                      >
                        <option value="">Fila Aberta da Frota</option>
                        {fleet.map((driver) => (
                          <option key={driver.id} value={driver.id}>
                            {driver.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {o.items?.length ? (
                    <ul className="mt-2 space-y-1 text-[12px] font-medium text-zinc-800">
                      {o.items.map((item, index) => (
                        <li key={`${o.id}-${index}`}>
                          <p>
                            {item.qty}× {item.nome}
                          </p>
                          {(item.complementos || []).map((row, rowIndex) => (
                            <p key={rowIndex} className="pl-3 text-zinc-600">
                              {row.grupo}: {row.qty > 1 ? `${row.qty}× ` : ""}
                              {row.nome}
                            </p>
                          ))}
                          {item.obs ? (
                            <p className="pl-3 text-zinc-600">Obs.: {item.obs}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {o.notes ? (
                    <p className="mt-1 rounded-lg border border-dashed border-zinc-400 bg-zinc-50 px-2 py-1 text-[12px] font-semibold text-zinc-950">
                      OBS: {o.notes}
                    </p>
                  ) : null}
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                  {o.fulfillment !== "pickup" ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setDespacho(despachoDe(o, orders));
                      }}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-emerald-600 px-3 text-[13px] font-semibold text-white hover:bg-emerald-700 sm:w-auto"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon3D icon={Bike} size="sm" variant="emerald" />
                        Despachar no WhatsApp do Motoboy
                      </span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      printComanda(o);
                      void acknowledgeOrder(o);
                    }}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 hover:border-zinc-900 sm:w-auto"
                  >
                    <Printer className="size-3.5" strokeWidth={1.75} aria-hidden />
                    Imprimir Comanda
                  </button>
                  {o.whatsapp ? (
                    <a
                      href={
                        waLink(
                          o.whatsapp,
                          statusWaMessage(storeName, o, current),
                        ) || "#"
                      }
                      target="_blank"
                      rel="noreferrer"
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 hover:border-zinc-900 sm:w-auto"
                    >
                      <MessageCircle
                        className="size-3.5"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                      Despachar WhatsApp
                    </a>
                  ) : null}
                  {o.uberTrackingUrl ? (
                    <a
                      href={o.uberTrackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 hover:border-zinc-900 sm:w-auto"
                    >
                      Chamar 99/Uber
                    </a>
                  ) : null}
                  {isConcluded(o) ? null : current === "entrega" ? (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={(event) => {
                        event.stopPropagation();
                        void advanceOrder(o, true);
                      }}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 sm:w-auto"
                    >
                      {busyId === o.id ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                      ) : null}
                      Concluir Pedido
                    </button>
                  ) : next ? (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={(event) => {
                        event.stopPropagation();
                        void advanceOrder(o);
                      }}
                      className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-white disabled:opacity-40 sm:w-auto ${
                        current === "novos"
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-zinc-950 hover:bg-zinc-800"
                      }`}
                    >
                      {busyId === o.id ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                      ) : null}
                      {advanceLabel(current)}
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {error ? (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] font-medium text-red-900">
          {error}
        </p>
      ) : null}
      {comandaParaImprimir ? (
        <ThermalReceiptSlip comanda={comandaParaImprimir} paperMm={paperMm} />
      ) : null}
      <ChamarEntregadorModal
        order={despacho}
        siteId={siteId}
        initialRider={motoboyPhone}
        onClose={() => setDespacho(null)}
      />
    </section>
  );
}
