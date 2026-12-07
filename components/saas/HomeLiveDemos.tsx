"use client";

import { ArrowRight, Minus, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";
import {
  getNichePhotoPack,
  NICHE_PHOTO_PLACEHOLDER,
} from "@/lib/saas/niche-photos";
import { vt } from "@/components/saas/VitrineShell";

/** Client Express vs personalizada selector on home. */
const CLIENT_CREATE_HREF = "/#criar";

type DemoId = "burger" | "sushi";

type DemoLine = {
  id: string;
  nome: string;
  preco: number;
  photoUrl: string;
  qty: number;
};

const DEMOS: {
  id: DemoId;
  title: string;
  subtitle: string;
  nicheId: string;
  accent: string;
}[] = [
  {
    id: "burger",
    title: "Burger artesanal",
    subtitle: "Cardápio vivo · peça e veja o carrinho",
    nicheId: "hamburgueria",
    accent: "#B45309",
  },
  {
    id: "sushi",
    title: "Sushi Oriental HD",
    subtitle: "Fotos HD · pedido demonstrativo",
    nicheId: "sushi",
    accent: "#0F766E",
  },
];

function DemoStore({
  title,
  subtitle,
  nicheId,
  accent,
}: {
  title: string;
  subtitle: string;
  nicheId: string;
  accent: string;
}) {
  const pack = getNichePhotoPack(nicheId);
  const catalog = useMemo(
    () =>
      pack.items.slice(0, 4).map((item) => ({
        id: item.key,
        nome: item.label,
        preco: item.preco,
        photoUrl: item.photoUrl || NICHE_PHOTO_PLACEHOLDER,
      })),
    [pack],
  );
  const [cart, setCart] = useState<DemoLine[]>([]);
  const [pulse, setPulse] = useState(false);

  const count = cart.reduce((n, l) => n + l.qty, 0);
  const total = cart.reduce((n, l) => n + l.preco * l.qty, 0);

  function addItem(item: (typeof catalog)[number]) {
    setCart((prev) => {
      const hit = prev.find((l) => l.id === item.id);
      if (hit) {
        return prev.map((l) =>
          l.id === item.id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [...prev, { ...item, qty: 1 }];
    });
    setPulse(true);
    window.setTimeout(() => setPulse(false), 450);
  }

  function changeQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  }

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-zinc-200/80 bg-white shadow-[0_18px_50px_-28px_rgba(24,24,27,0.35)]">
      <div className="relative aspect-[16/10] overflow-hidden bg-zinc-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={pack.heroUrl}
          alt={pack.heroAlt}
          className="h-full w-full object-cover motion-safe:animate-[previa-kenburns_18s_ease-in-out_infinite_alternate]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
            Demo interativa
          </p>
          <h3 className="mt-1 text-[1.25rem] font-semibold tracking-tight text-white">
            {title}
          </h3>
          <p className="mt-0.5 text-[13px] text-white/80">{subtitle}</p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <ul className="space-y-2.5">
          {catalog.map((item) => {
            const inCart = cart.find((l) => l.id === item.id);
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-2xl border border-zinc-100 bg-zinc-50/80 p-2.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.photoUrl}
                  alt=""
                  className="size-14 shrink-0 rounded-xl object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src =
                      NICHE_PHOTO_PLACEHOLDER;
                  }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-zinc-900">
                    {item.nome}
                  </p>
                  <p className="text-[13px] tabular-nums text-zinc-500">
                    {formatBRL(item.preco)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addItem(item)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-[12px] font-semibold text-white transition hover:brightness-110"
                  style={{ background: accent }}
                >
                  <Plus className="size-3.5" strokeWidth={2} aria-hidden />
                  {inCart ? inCart.qty : "Add"}
                </button>
              </li>
            );
          })}
        </ul>

        <div
          className={`mt-auto rounded-2xl border border-zinc-200/80 bg-[#FAFAFA] p-3.5 transition ${
            pulse ? "scale-[1.01] ring-2 ring-zinc-900/10" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-zinc-800">
              <ShoppingBag className="size-3.5" strokeWidth={1.75} aria-hidden />
              Carrinho · {count}
            </p>
            <p className="text-[14px] font-semibold tabular-nums text-zinc-900">
              {formatBRL(total)}
            </p>
          </div>
          {cart.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {cart.map((line) => (
                <li
                  key={line.id}
                  className="flex items-center justify-between gap-2 text-[12px] text-zinc-600"
                >
                  <span className="truncate">{line.nome}</span>
                  <span className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => changeQty(line.id, -1)}
                      className="inline-flex size-6 items-center justify-center rounded-md border border-zinc-200 bg-white"
                      aria-label={`Diminuir ${line.nome}`}
                    >
                      <Minus className="size-3" aria-hidden />
                    </button>
                    <span className="w-4 text-center tabular-nums">
                      {line.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => changeQty(line.id, 1)}
                      className="inline-flex size-6 items-center justify-center rounded-md border border-zinc-200 bg-white"
                      aria-label={`Aumentar ${line.nome}`}
                    >
                      <Plus className="size-3" aria-hidden />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[12px] text-zinc-500">
              Toque em Add para simular um pedido.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export function HomeLiveDemos() {
  return (
    <section
      aria-label="Veja na Prática"
      className="border-b border-zinc-200/70 bg-white"
    >
      <div className={`${vt.container} py-12 sm:py-16`}>
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
            Veja na Prática
          </p>
          <h2 className="mt-2 text-[1.45rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.75rem]">
            Duas lojas ao vivo — Burger e Sushi
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-zinc-500">
            Interaja com o cardápio como o cliente final. Depois, crie a sua
            com o mesmo visual.
          </p>
        </div>

        <div className="mx-auto mt-8 grid max-w-5xl items-stretch gap-5 lg:grid-cols-2">
          {DEMOS.map((demo) => (
            <DemoStore key={demo.id} {...demo} />
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Link
            href={CLIENT_CREATE_HREF}
            className={`${vt.btnDark} min-h-12 px-6 text-[15px]`}
          >
            Criar minha loja igual a essas agora
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
