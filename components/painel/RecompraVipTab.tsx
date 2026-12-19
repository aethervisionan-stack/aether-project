"use client";

import { Repeat, Users, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CartaoSacolaGenerator } from "@/components/painel/CartaoSacolaGenerator";
import { Icon3D } from "@/components/ui/Icon3D";
import { formatBRL } from "@/lib/saas/commerce";
import {
  couponLabel,
  repurchaseCouponText,
  type StoreCoupon,
} from "@/lib/saas/delivery-ops";

type RawOrder = {
  id: string;
  customerName: string;
  phone: string;
  items: { nome: string; qty: number }[];
  total: number;
  createdAt: string;
};

type ClientRow = {
  phone: string;
  name: string;
  total: number;
  orders: number;
  favorite: string;
  lastAt: string;
  daysSince: number;
  vip: boolean;
  missing: boolean;
};

type IncentiveId = "frete" | "pix10" | "brinde" | "custom";
type FilterId = "todos" | "sumidos" | "vips";

const INCENTIVES: { id: IncentiveId; label: string; line: string }[] = [
  {
    id: "frete",
    label: "Frete Grátis Hoje",
    line: "🚚 Hoje o frete é grátis, só pedindo direto no site.",
  },
  {
    id: "pix10",
    label: "R$ 10 OFF no Pix",
    line: "💸 Hoje tem R$ 10 OFF no Pix, só no site.",
  },
  {
    id: "brinde",
    label: "Bebida / Brinde Grátis",
    line: "🥤 Hoje sai uma bebida ou um brinde grátis no pedido.",
  },
  {
    id: "custom",
    label: "Texto Personalizado",
    line: "Separei uma condição especial pra você voltar hoje.",
  },
];

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "sumidos", label: "Sumidos (+15d)" },
  { id: "vips", label: "VIPs" },
];

function todayKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
}

function storageKey(siteId: string): string {
  return `myn-recompra-vip:${siteId}:${todayKey()}`;
}

function readSent(siteId: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(storageKey(siteId));
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(list) ? list.map((item) => String(item)) : []);
  } catch {
    return new Set();
  }
}

function writeSent(siteId: string, phones: Set<string>) {
  window.localStorage.setItem(storageKey(siteId), JSON.stringify(Array.from(phones)));
}

function nationalPhone(phone: string): string {
  const digits = phone.replace(/\D+/g, "");
  if (digits.startsWith("55") && digits.length > 11) return digits.slice(2);
  return digits;
}

function formatPhone(phone: string): string {
  const n = nationalPhone(phone);
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return phone;
}

function waDigits(phone: string): string {
  const digits = phone.replace(/\D+/g, "");
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  return `55${digits}`;
}

function daysSince(iso: string): number {
  const stamp = Date.parse(iso);
  if (!Number.isFinite(stamp)) return 0;
  return Math.max(0, Math.floor((Date.now() - stamp) / 86_400_000));
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "cliente";
}

function templateFor(id: IncentiveId): string {
  const line = INCENTIVES.find((item) => item.id === id)?.line || "";
  return `Oi {nome}! Aqui é da {loja}.\nSeu favorito por aqui é {produto_favorito}.\n${line}\nPede de novo direto no site: {link}`;
}

function fillMessage(template: string, client: ClientRow, storeName: string, storeLink: string): string {
  return template
    .split("{nome}")
    .join(firstName(client.name))
    .split("{produto_favorito}")
    .join(client.favorite || "o seu pedido de sempre")
    .split("{loja}")
    .join(storeName || "a loja")
    .split("{link}")
    .join(storeLink || "");
}

function groupClients(orders: RawOrder[]): ClientRow[] {
  const map = new Map<
    string,
    {
      phone: string;
      name: string;
      total: number;
      orders: number;
      lastAt: string;
      items: Map<string, number>;
    }
  >();

  for (const order of orders) {
    const phone = nationalPhone(order.phone);
    if (phone.length < 10) continue;
    const prev = map.get(phone);
    const createdAt = order.createdAt || "";
    if (!prev) {
      const items = new Map<string, number>();
      for (const item of order.items) {
        items.set(item.nome, (items.get(item.nome) || 0) + item.qty);
      }
      map.set(phone, {
        phone,
        name: order.customerName || "Cliente",
        total: order.total,
        orders: 1,
        lastAt: createdAt,
        items,
      });
      continue;
    }
    prev.total += order.total;
    prev.orders += 1;
    if (createdAt > prev.lastAt) {
      prev.lastAt = createdAt;
      if (order.customerName.trim()) prev.name = order.customerName.trim();
    }
    for (const item of order.items) {
      prev.items.set(item.nome, (prev.items.get(item.nome) || 0) + item.qty);
    }
  }

  return Array.from(map.values())
    .map((row) => {
      let favorite = "";
      let favoriteQty = 0;
      for (const [nome, qty] of row.items) {
        if (qty > favoriteQty) {
          favorite = nome;
          favoriteQty = qty;
        }
      }
      const idle = daysSince(row.lastAt);
      return {
        phone: row.phone,
        name: row.name || "Cliente",
        total: row.total,
        orders: row.orders,
        favorite: favorite || "Pedido",
        lastAt: row.lastAt,
        daysSince: idle,
        vip: row.orders >= 3,
        missing: idle >= 15,
      };
    })
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export function RecompraVipTab({
  siteId,
  storeName,
  storeLink,
  storeSlug,
  coupons = [],
}: {
  siteId: string;
  storeName: string;
  storeLink: string;
  storeSlug: string;
  coupons?: StoreCoupon[];
}) {
  const [orders, setOrders] = useState<RawOrder[]>([]);
  const [withoutPhone, setWithoutPhone] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [incentive, setIncentive] = useState<IncentiveId>("frete");
  const [message, setMessage] = useState(() => templateFor("frete"));
  const [filter, setFilter] = useState<FilterId>("todos");
  const [sent, setSent] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setSent(readSent(siteId));
  }, [siteId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const res = await fetch(
          `/api/lojista/recompra?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          orders?: RawOrder[];
          confirmedWithoutPhone?: number;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || "Não foi possível ler os clientes.");
        if (cancelled) return;
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setWithoutPhone(Number(data.confirmedWithoutPhone) || 0);
      } catch (err) {
        if (!cancelled) {
          setOrders([]);
          setError(err instanceof Error ? err.message : "Não foi possível ler os clientes.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  const clients = useMemo(() => groupClients(orders), [orders]);
  const vips = clients.filter((client) => client.vip).length;
  const missing = clients.filter((client) => client.missing);
  const ticket =
    orders.length > 0
      ? orders.reduce((sum, order) => sum + (Number(order.total) || 0), 0) / orders.length
      : 0;
  const recoverable = missing.length * ticket;
  const visible = clients.filter((client) => {
    if (filter === "sumidos") return client.missing;
    if (filter === "vips") return client.vip;
    return true;
  });

  function chooseIncentive(id: IncentiveId) {
    setIncentive(id);
    setMessage(templateFor(id));
  }

  const activeCoupon = coupons.find((coupon) => coupon.active) || null;

  function sendRepurchaseCoupon(client: ClientRow) {
    if (!activeCoupon) return;
    const text = repurchaseCouponText({
      firstName: firstName(client.name),
      storeName,
      couponCode: activeCoupon.code,
      couponLabel: couponLabel(activeCoupon),
      storeLink,
    });
    const href = `https://wa.me/${waDigits(client.phone)}?text=${encodeURIComponent(text)}`;
    window.open(href, "_blank", "noopener,noreferrer");
    setSent((prev) => {
      const next = new Set(prev);
      next.add(client.phone);
      writeSent(siteId, next);
      return next;
    });
  }

  function sendInvite(client: ClientRow) {
    const text = fillMessage(message, client, storeName, storeLink);
    const href = `https://wa.me/${waDigits(client.phone)}?text=${encodeURIComponent(text)}`;
    window.open(href, "_blank", "noopener,noreferrer");
    setSent((prev) => {
      const next = new Set(prev);
      next.add(client.phone);
      writeSent(siteId, next);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h2 className="inline-flex items-center gap-2 text-[1.15rem] font-semibold text-zinc-950">
          <Icon3D icon={Repeat} variant="emerald" />
          Recompra & Clientes VIP
        </h2>
        <p className="mt-1 text-[14px] font-semibold leading-relaxed text-zinc-950">
          Quem já pediu nesta loja, agrupado pelo WhatsApp. Um convite por vez, no clique.
        </p>
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        <article className="rounded-2xl border border-zinc-200 bg-white p-4">
          <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-zinc-950">
            <Icon3D icon={Users} size="sm" variant="emerald" />
            Clientes VIP (3+ pedidos)
          </p>
          <p className="mt-2 text-[1.7rem] font-semibold tabular-nums text-zinc-950">{vips}</p>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-white p-4">
          <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-zinc-950">
            <Icon3D icon={Users} size="sm" />
            Clientes Sumidos (+15 dias sem pedir)
          </p>
          <p className="mt-2 text-[1.7rem] font-semibold tabular-nums text-zinc-950">{missing.length}</p>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-white p-4">
          <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-zinc-950">
            <Icon3D icon={Wallet} size="sm" variant="amber" />
            Receita Recuperável Hoje
          </p>
          <p className="mt-2 text-[1.7rem] font-semibold tabular-nums text-zinc-950">
            {formatBRL(recoverable)}
          </p>
          <p className="mt-1 text-[12px] font-semibold text-zinc-600">
            {missing.length} sumidos × ticket médio {formatBRL(ticket)}
          </p>
        </article>
      </div>

      <section className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h3 className="inline-flex items-center gap-2 text-[15px] font-semibold text-zinc-950">
          <Icon3D icon={Repeat} size="sm" variant="amber" />
          Campanha do dia
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {INCENTIVES.map((item) => {
            const active = incentive === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => chooseIncentive(item.id)}
                className={`inline-flex min-h-11 items-center rounded-full px-3 text-[13px] font-semibold ${
                  active ? "bg-zinc-950 text-white" : "border border-zinc-300 bg-white text-zinc-950"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <label className="mt-4 block text-[13px] font-semibold text-zinc-950" htmlFor="recompra-mensagem">
          Mensagem
        </label>
        <textarea
          id="recompra-mensagem"
          value={message}
          onChange={(event) => {
            setIncentive("custom");
            setMessage(event.target.value);
          }}
          rows={5}
          className="mt-2 w-full rounded-2xl border border-zinc-300 bg-white px-3 py-3 text-base font-medium leading-relaxed text-zinc-950 outline-none focus:border-zinc-950"
        />
        <p className="mt-2 text-[12px] font-semibold text-zinc-600">
          Variáveis: {"{nome}"} {"{produto_favorito}"} {"{loja}"} {"{link}"}
        </p>
      </section>

      <section className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`inline-flex min-h-11 items-center rounded-full px-3 text-[13px] font-semibold ${
                  active ? "bg-zinc-950 text-white" : "border border-zinc-300 bg-white text-zinc-950"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <p className="mt-4 text-[14px] font-semibold text-zinc-950">Lendo os pedidos desta loja…</p>
        ) : error ? (
          <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-semibold text-red-800">
            {error}
          </p>
        ) : clients.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-5">
            <p className="text-[15px] font-semibold text-zinc-950">
              Esta loja ainda não tem clientes com WhatsApp para recompra.
            </p>
            <p className="mt-2 text-[14px] font-semibold leading-relaxed text-zinc-800">
              Quando um pedido confirmado traz o telefone do cliente, ele aparece aqui com o total gasto, o item favorito e o botão de convite. Em Ao Vivo, lance o pedido do iFood ou 99Food já com o WhatsApp de quem comprou.
            </p>
            {withoutPhone > 0 ? (
              <p className="mt-3 text-[13px] font-semibold text-zinc-700">
                {withoutPhone} pedido{withoutPhone === 1 ? "" : "s"} confirmado{withoutPhone === 1 ? "" : "s"} nesta loja ainda sem o WhatsApp do cliente — por isso não entram na lista.
              </p>
            ) : (
              <p className="mt-3 text-[13px] font-semibold text-zinc-700">
                Loja nova: o primeiro pedido pago com telefone já monta o primeiro cartão VIP.
              </p>
            )}
          </div>
        ) : visible.length === 0 ? (
          <p className="mt-4 text-[14px] font-semibold text-zinc-950">
            Nenhum cliente neste filtro.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-100">
            {visible.map((client) => {
              const already = sent.has(client.phone);
              return (
                <li
                  key={client.phone}
                  className="flex flex-col items-stretch gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-zinc-950">{client.name}</p>
                    <p className="text-[13px] font-semibold tabular-nums text-zinc-950">
                      {formatPhone(client.phone)}
                    </p>
                    <p className="mt-1 text-[13px] font-semibold text-zinc-800">
                      {formatBRL(client.total)} já gastos · {client.orders} pedido{client.orders === 1 ? "" : "s"} · favorito {client.favorite}
                    </p>
                    <p className="text-[12px] font-semibold text-zinc-600">
                      Último pedido há {client.daysSince} dia{client.daysSince === 1 ? "" : "s"}
                      {client.vip ? " · VIP" : ""}
                      {client.missing ? " · sumido" : ""}
                    </p>
                  </div>
                  <div className="flex flex-col items-stretch gap-1 sm:items-end">
                    {already ? (
                      <p className="text-[12px] font-semibold text-emerald-700">Enviado hoje</p>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => sendInvite(client)}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-emerald-600 px-4 text-[13px] font-semibold text-white sm:w-auto"
                    >
                      Enviar Convite VIP
                    </button>
                    {client.missing ? (
                      <button
                        type="button"
                        disabled={!activeCoupon}
                        onClick={() => sendRepurchaseCoupon(client)}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-emerald-600 bg-white px-4 text-[13px] font-semibold text-emerald-800 disabled:opacity-40 sm:w-auto"
                      >
                        Mandar Cupom de Recompra no WhatsApp
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <CartaoSacolaGenerator
        storeName={storeName}
        storeSlug={storeSlug}
        fallbackUrl={storeLink}
      />
    </div>
  );
}
