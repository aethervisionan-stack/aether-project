"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock3,
  ImagePlus,
  Pencil,
  Plus,
  ShoppingBag,
  Star,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { VitrineLogo } from "@/components/VitrineLogo";
import {
  FreeDeliveryProgress,
  LiveOrderToast,
  ProductBadgePill,
  ScrollReveal,
  StorefrontHero,
  cartPulseClass,
} from "@/components/saas/storefront";
import { formatBRL } from "@/lib/saas/commerce";
import type { DemoNiche } from "@/lib/saas/demo-niches";
import {
  getNichePhotoPack,
  isBeautyServiceNiche,
  nichePhotoFallback,
  type NichePhotoItem,
} from "@/lib/saas/niche-photos";
import { freeDeliveryMinForNiche } from "@/lib/saas/niche-themes";

type CatalogItem = NichePhotoItem & {
  id: string;
  destaque: boolean;
  badge?: string;
};

type CartLine = {
  id: string;
  nome: string;
  preco: number;
  qty: number;
};

function SafePhoto({
  src,
  alt,
  className,
  nicho,
}: {
  src: string;
  alt: string;
  className?: string;
  nicho?: string | null;
}) {
  const fallback = nichePhotoFallback(nicho, src);
  const [url, setUrl] = useState(src || fallback);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setUrl(src || fallback);
    setFailed(false);
  }, [src, fallback]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (failed) return;
        setFailed(true);
        setUrl(nichePhotoFallback(nicho, url));
      }}
    />
  );
}

export function DemoNicheClient({ demo }: { demo: DemoNiche }) {
  const pack = getNichePhotoPack(demo.packId);
  const accent = pack.accentHex;
  const freeDeliveryMin = freeDeliveryMinForNiche(demo.packId);

  const [storeName, setStoreName] = useState(demo.storeName);
  const [slogan, setSlogan] = useState(
    `${demo.nicheLabel} · peça no Pix sem taxa de app · edição ao vivo nesta demo`,
  );
  const [items, setItems] = useState<CatalogItem[]>(() =>
    pack.items.map((item, i) => ({
      ...item,
      id: item.key,
      destaque: i < 3,
      badge: i === 0 ? "Mais pedido" : i === 1 ? "Chef" : undefined,
    })),
  );
  const [editing, setEditing] = useState(false);
  const [activeCat, setActiveCat] = useState("Todas");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartPulse, setCartPulse] = useState(false);
  const [proofIdx, setProofIdx] = useState(0);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (demo.socialProof.length < 2) return;
    const t = window.setInterval(() => {
      setProofIdx((i) => (i + 1) % demo.socialProof.length);
    }, 4200);
    return () => window.clearInterval(t);
  }, [demo.socialProof]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.categoria.trim()) set.add(item.categoria.trim());
    }
    return ["Todas", ...Array.from(set)];
  }, [items]);

  const popular = useMemo(
    () => items.filter((i) => i.destaque).slice(0, 4),
    [items],
  );

  const visible = useMemo(() => {
    if (activeCat === "Todas") return items;
    return items.filter((i) => i.categoria === activeCat);
  }, [items, activeCat]);

  const cartCount = cart.reduce((n, l) => n + l.qty, 0);
  const cartTotal = cart.reduce((n, l) => n + l.preco * l.qty, 0);
  const isBeauty = isBeautyServiceNiche(demo.packId);

  function pulseCart() {
    setCartPulse(true);
    window.setTimeout(() => setCartPulse(false), 600);
  }

  function addToCart(item: CatalogItem) {
    setCart((prev) => {
      const hit = prev.find((l) => l.id === item.id);
      if (hit) {
        return prev.map((l) =>
          l.id === item.id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [...prev, { id: item.id, nome: item.label, preco: item.preco, qty: 1 }];
    });
    pulseCart();
  }

  function changeQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  }

  function updateItem(
    id: string,
    patch: Partial<Pick<CatalogItem, "label" | "descricao" | "preco" | "photoUrl">>,
  ) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function onPhotoFile(id: string, file: File | null) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    updateItem(id, { photoUrl: url });
  }

  const toastItems = items.map((i) => ({
    id: i.id,
    nome: i.label,
    photoUrl: i.photoUrl,
  }));

  return (
    <div
      className="relative min-h-dvh bg-[#FAFAFA] text-[#18181B]"
      style={{ ["--previa-accent" as string]: accent }}
    >
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: `
            radial-gradient(ellipse 80% 50% at 50% -10%, color-mix(in srgb, ${accent} 10%, transparent), transparent 60%),
            linear-gradient(180deg, #FFFFFF 0%, #FAFAFA 45%, #F4F4F5 100%)
          `,
        }}
      />

      {/* Sticky ops bar — edit only */}
      <div className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-8 lg:px-12">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Link
              href="/#demos"
              className="text-[12px] font-medium text-zinc-500 transition hover:text-zinc-900"
            >
              ← Demos
            </Link>
            <span className="hidden text-zinc-300 sm:inline" aria-hidden>
              ·
            </span>
            <span className="truncate text-[13px] font-semibold text-zinc-900">
              {storeName}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Aberto
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
              <Star className="size-3 fill-amber-500 text-amber-500" aria-hidden />
              {demo.rating}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
              <Clock3 className="size-3" aria-hidden />
              {demo.eta}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`inline-flex h-10 max-w-full items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition sm:text-[13px] ${
              editing
                ? "bg-amber-500 text-white"
                : "border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
            }`}
          >
            <Pencil className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
            <span className="truncate">
              {editing
                ? "Saindo da edição"
                : "✏️ Editar Esta Loja Agora (Teste o Poder de Edição)"}
            </span>
          </button>
        </div>
      </div>

      <StorefrontHero
        nomeEmpresa={storeName}
        cidade={demo.cidade}
        subheadline={slogan}
        nicho={demo.packId}
        heroPhotoUrl={pack.heroUrl}
        nicheLabel={demo.nicheLabel}
        minHeightClassName="min-h-[52vh] sm:min-h-[58vh]"
        topRightSlot={
          <span className="rounded-full border border-white/30 bg-black/35 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
            Demo interativa
          </span>
        }
      />

      {/* Category tabs */}
      <div className="sticky top-[52px] z-30 border-b border-zinc-200/70 bg-[#FAFAFA]/92 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-4 py-3 sm:px-8 lg:px-12 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((cat) => {
            const active = activeCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-[12px] font-semibold transition ${
                  active
                    ? "bg-[#18181B] text-white shadow-sm"
                    : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:text-zinc-900"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-36 pt-8 sm:px-8 lg:px-12">
        {editing ? (
          <div className="space-y-4 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-4 text-[13px] leading-relaxed text-amber-950 sm:px-5">
            <p>
              Modo <strong>edição ao vivo</strong> — altere nome, slogan, fotos e
              itens. Nada é publicado nesta demo.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-[12px] font-medium text-amber-900/80">
                Nome da loja
                <input
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-[15px] font-semibold text-zinc-900 outline-none focus:border-amber-400"
                />
              </label>
              <label className="block text-[12px] font-medium text-amber-900/80">
                Slogan
                <input
                  value={slogan}
                  onChange={(e) => setSlogan(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-[14px] text-zinc-800 outline-none focus:border-amber-400"
                />
              </label>
            </div>
          </div>
        ) : null}

        {/* Popular carousel */}
        {popular.length > 0 ? (
          <section aria-label="Mais pedidos">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-[1.15rem] font-semibold tracking-tight text-zinc-900">
                  Mais pedidos
                </h2>
                <p className="text-[13px] text-zinc-500">
                  Carrossel de destaques · estilo Gordo Burguer
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className={`relative inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200/80 bg-white px-3 text-[13px] font-semibold shadow-sm ${cartPulseClass(cartPulse)}`}
              >
                <ShoppingBag className="size-4" strokeWidth={1.75} aria-hidden />
                Carrinho
                {cartCount > 0 ? (
                  <span
                    className="absolute -right-1.5 -top-1.5 inline-flex size-5 items-center justify-center rounded-full text-[11px] font-bold text-white"
                    style={{ background: accent }}
                  >
                    {cartCount}
                  </span>
                ) : null}
              </button>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {popular.map((item, index) => (
                <button
                  key={`pop-${item.id}`}
                  type="button"
                  onClick={() => addToCart(item)}
                  className="relative w-44 shrink-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5"
                >
                  <div className="relative">
                    <SafePhoto
                      src={item.photoUrl}
                      alt={item.label}
                      nicho={demo.packId}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <ProductBadgePill
                      destaque={item.destaque}
                      badge={item.badge}
                      index={index}
                      categoria={item.categoria}
                    />
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-2 text-[13px] font-semibold text-zinc-900">
                      {item.label}
                    </p>
                    <p
                      className="mt-1 text-[14px] font-semibold tabular-nums"
                      style={{ color: accent }}
                    >
                      {formatBRL(item.preco)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {cartCount > 0 ? (
          <FreeDeliveryProgress
            cartTotal={cartTotal}
            threshold={freeDeliveryMin}
            accent={accent}
          />
        ) : null}

        {/* Catalog grid */}
        <section>
          <h2 className="text-[1.15rem] font-semibold tracking-tight text-zinc-900">
            {activeCat === "Todas"
              ? isBeauty
                ? "Tabela de Serviços"
                : "Cardápio completo"
              : activeCat}
          </h2>
          <p className="mt-0.5 text-[13px] text-zinc-500">
            {isBeauty
              ? "Toque em Agendar · finalize no WhatsApp (demo)."
              : "Toque em Adicionar · finalize no Pix (demo)."}
          </p>

          <ul className="mt-5 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2">
            {visible.map((item, index) => {
              const inCart = cart.find((l) => l.id === item.id);
              return (
                <ScrollReveal
                  key={item.id}
                  as="li"
                  delayMs={Math.min(index, 8) * 40}
                  className="group flex h-full flex-col overflow-hidden rounded-[1.35rem] border border-zinc-200/70 bg-white shadow-[0_12px_40px_-24px_rgba(24,24,27,0.35)]"
                >
                  <div className="relative aspect-[5/4] overflow-hidden bg-zinc-100">
                    <SafePhoto
                      src={item.photoUrl}
                      alt={item.label}
                      nicho={demo.packId}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
                    />
                    <ProductBadgePill
                      destaque={item.destaque}
                      badge={item.badge}
                      index={index}
                      categoria={item.categoria}
                    />
                    {editing ? (
                      <>
                        <input
                          ref={(el) => {
                            fileRefs.current[item.id] = el;
                          }}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            onPhotoFile(item.id, e.target.files?.[0] || null)
                          }
                        />
                        <button
                          type="button"
                          onClick={() => fileRefs.current[item.id]?.click()}
                          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md"
                        >
                          <ImagePlus className="size-3.5" aria-hidden />
                          Trocar foto
                        </button>
                      </>
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    {editing ? (
                      <>
                        <input
                          value={item.label}
                          onChange={(e) =>
                            updateItem(item.id, { label: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[15px] font-semibold text-zinc-900 outline-none focus:border-zinc-400"
                        />
                        <textarea
                          value={item.descricao}
                          onChange={(e) =>
                            updateItem(item.id, { descricao: e.target.value })
                          }
                          rows={2}
                          className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[13px] text-zinc-600 outline-none focus:border-zinc-400"
                        />
                        <label className="text-[12px] font-medium text-zinc-500">
                          Preço do item (demo)
                          <input
                            type="number"
                            step="0.01"
                            value={item.preco}
                            onChange={(e) =>
                              updateItem(item.id, {
                                preco: Number.parseFloat(e.target.value) || 0,
                              })
                            }
                            className="mt-1 w-28 rounded-lg border border-zinc-200 px-3 py-2 text-[15px] font-semibold tabular-nums outline-none focus:border-zinc-400"
                          />
                        </label>
                      </>
                    ) : (
                      <>
                        {item.categoria ? (
                          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                            {item.categoria}
                          </p>
                        ) : null}
                        <h3 className="text-[17px] font-semibold leading-snug text-zinc-900">
                          {item.label}
                        </h3>
                        <p className="line-clamp-2 text-[13px] leading-relaxed text-zinc-500">
                          {item.descricao}
                        </p>
                      </>
                    )}
                    <div className="mt-auto flex items-center justify-between gap-3">
                      {!editing ? (
                        <p className="text-[18px] font-semibold tabular-nums text-zinc-900">
                          {formatBRL(item.preco)}
                        </p>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700">
                          <Check className="size-3.5" aria-hidden />
                          Editável
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => addToCart(item)}
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-110"
                        style={{ background: accent }}
                      >
                        <Plus className="size-4" strokeWidth={2} aria-hidden />
                        Adicionar
                        {inCart ? (
                          <span className="ml-0.5 rounded-md bg-white/20 px-1.5 py-0.5 text-[11px]">
                            {inCart.qty}
                          </span>
                        ) : null}
                      </button>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </ul>
        </section>

        {/* Social proof */}
        <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
            Prova social ao vivo
          </p>
          <p className="mt-2 text-[15px] font-medium text-zinc-800 transition">
            {demo.socialProof[proofIdx]}
          </p>
          <p className="mt-1 text-[12px] text-zinc-500">
            Pedidos e reservas simulados · mesma dinâmica da loja oficial.
          </p>
        </section>
      </main>

      {/* Bottom CTA — create only */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200/80 bg-white/95 px-4 py-3 backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex w-full max-w-6xl justify-center">
          <Link
            href="/#criar"
            className="inline-flex h-12 w-full max-w-xl items-center justify-center gap-2 rounded-full bg-[#18181B] px-5 text-[14px] font-semibold text-white transition hover:bg-black sm:text-[15px]"
          >
            Criar minha loja oficial agora
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      </div>

      {/* Cart drawer */}
      {cartOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Fechar carrinho"
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setCartOpen(false)}
          />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-3">
              <h2 className="text-[15px] font-semibold">
                Seu pedido ({cartCount})
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3">
              {cart.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-zinc-500">
                  Carrinho vazio — adicione itens do cardápio.
                </p>
              ) : (
                <ul className="space-y-3">
                  {cart.map((line) => (
                    <li
                      key={line.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-[#FAFAFA] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium">
                          {line.nome}
                        </p>
                        <p className="text-[13px] tabular-nums text-zinc-500">
                          {formatBRL(line.preco)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => changeQty(line.id, -1)}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-[13px] font-semibold tabular-nums">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeQty(line.id, 1)}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white"
                        >
                          +
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-zinc-200/80 p-5">
              <div className="mb-3 flex items-center justify-between text-[14px]">
                <span className="text-zinc-500">Total · Pix direto</span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(cartTotal)}
                </span>
              </div>
              <Link
                href="/#criar"
                className="flex h-12 w-full items-center justify-center rounded-xl text-[14px] font-semibold text-white"
                style={{ background: accent }}
              >
                Criar minha loja oficial agora
              </Link>
              <p className="mt-2 text-center text-[11px] text-zinc-400">
                Pedido demonstrativo · nada é cobrado nesta demo
              </p>
            </div>
          </aside>
        </div>
      ) : null}

      <LiveOrderToast
        items={toastItems}
        cidade={demo.cidade}
        accent={accent}
      />

      <footer className="border-t border-zinc-200/70 bg-white/90 px-4 py-10 pb-28 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
            Powered by
          </p>
          <VitrineLogo size="sm" href="/" />
          <p className="mt-1 text-[12px] text-zinc-500">
            Demo {demo.nicheLabel} · {storeName} · Bauru
          </p>
        </div>
      </footer>
    </div>
  );
}
