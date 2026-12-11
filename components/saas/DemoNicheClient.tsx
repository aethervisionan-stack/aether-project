"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Pencil,
  Plus,
  ShoppingBag,
  Star,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { VitrineLogo } from "@/components/VitrineLogo";
import { AppointmentBookingModal } from "@/components/saas/AppointmentBookingModal";
import {
  FreeDeliveryProgress,
  LiveOrderToast,
  ProductBadgePill,
  ProductDetailModal,
  ScrollReveal,
  StorefrontHero,
  StorePageBackground,
  cartPulseClass,
} from "@/components/saas/storefront";
import {
  DEMO_PUBLISH_RESUME_KEY,
  DemoLiveStudio,
  type DemoPublishResume,
  type DemoStudioState,
} from "@/components/saas/TestDriveEditor";
import { formatBRL, type ComplementGroup } from "@/lib/saas/commerce";
import { ComplementosEscolhidos } from "@/components/saas/ComplementosEscolhidos";
import {
  complementLineId,
  complementsExtraTotal,
  type SelectedComplement,
} from "@/lib/saas/complementos";
import {
  ensureGoogleThenEdit,
  getBrowserAuthUser,
} from "@/lib/saas/google-edit-auth";
import {
  getBackgroundTheme,
  storefrontCardClass,
  storefrontFooterClass,
  storefrontHeaderClass,
  storefrontPageTextClass,
} from "@/lib/saas/background-themes";
import type { DemoNiche } from "@/lib/saas/demo-niches";
import {
  getNichePhotoPack,
  nichePhotoFallback,
} from "@/lib/saas/niche-photos";
import {
  isManualServiceNiche,
  SERVICE_BOOKING_COPY,
} from "@/lib/saas/manual-service";
import { freeDeliveryMinForNiche } from "@/lib/saas/niche-themes";
import { UBER_DEMO_NOTICE } from "@/lib/saas/uber-direct-constants";
import { UberDirectTracking } from "@/components/saas/UberDirectTracking";

type CatalogItem = {
  id: string;
  label: string;
  descricao: string;
  preco: number;
  categoria: string;
  photoUrl: string;
  destaque: boolean;
  badge?: string;
  key?: string;
  complementos_grupos?: ComplementGroup[];
};

type CartLine = {
  id: string;
  nome: string;
  preco: number;
  qty: number;
  notes?: string;
  complementos?: SelectedComplement[];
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
  const freeDeliveryMin = freeDeliveryMinForNiche(demo.packId);

  const [studioOpen, setStudioOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [resumePublish, setResumePublish] = useState<{
    plan: 1 | 2;
  } | null>(null);
  const [studio, setStudio] = useState<DemoStudioState>(() => ({
    storeName: demo.storeName,
    slogan: `${demo.nicheLabel} · peça no Pix sem taxa de app · edição ao vivo nesta demo`,
    horario: demo.eta || "Seg–Sáb · 11h–23h",
    pedidoMinimo: "",
    whatsapp: "14999999999",
    brandColor: demo.brandColor || pack.accentHex,
    logoPreview: demo.logoUrl || "",
    bannerPreview: demo.bannerPhotoUrl || demo.still4kUrl || pack.heroUrl,
    backgroundTheme: demo.backgroundTheme || "classic_light",
    backgroundUrl: demo.backgroundMotionUrl || "",
    items: pack.items.map((item, i) => ({
      id: item.key,
      label: item.label,
      descricao: item.descricao,
      preco: item.preco,
      categoria: item.categoria,
      photoUrl: item.photoUrl,
      destaque: i < 3,
      badge: i === 0 ? "Mais pedido" : i === 1 ? "Chef" : undefined,
    })),
  }));

  const storeName = studio.storeName;
  const slogan = studio.slogan;
  const items = studio.items as CatalogItem[];
  const accent = studio.brandColor || pack.accentHex;
  const bgTheme = getBackgroundTheme(studio.backgroundTheme);
  const cardClass = storefrontCardClass(bgTheme);
  const pageText = storefrontPageTextClass(bgTheme);

  const [activeCat, setActiveCat] = useState("Todas");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<CatalogItem | null>(null);
  const [cartPulse, setCartPulse] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingSeed, setBookingSeed] = useState<CartLine[] | null>(null);
  const [proofIdx, setProofIdx] = useState(0);
  const [demoDeliveryId, setDemoDeliveryId] = useState<string | null>(null);
  const [demoUberFee, setDemoUberFee] = useState(12.9);

  useEffect(() => {
    if (demo.socialProof.length < 2) return;
    const t = window.setInterval(() => {
      setProofIdx((i) => (i + 1) % demo.socialProof.length);
    }, 4200);
    return () => window.clearInterval(t);
  }, [demo.socialProof]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const publish = params.get("publish");
    const planRaw = params.get("plan");
    const plan =
      planRaw === "1" || planRaw === "2" ? (Number(planRaw) as 1 | 2) : null;
    const editar = String(params.get("editar") || "")
      .trim()
      .toLowerCase();
    const wantsEdit =
      editar === "1" || editar === "true" || editar === "sim";

    if (publish === "1" && plan) {
      try {
        const raw = sessionStorage.getItem(DEMO_PUBLISH_RESUME_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as DemoPublishResume;
          if (parsed?.state && parsed.nicho === demo.packId) {
            setStudio((prev) => ({ ...prev, ...parsed.state }));
          }
          sessionStorage.removeItem(DEMO_PUBLISH_RESUME_KEY);
        }
      } catch {
        /* ignore */
      }
      setResumePublish({ plan });
      setStudioOpen(true);
      params.delete("publish");
      params.delete("plan");
    }

    void (async () => {
      const user = await getBrowserAuthUser();
      if (wantsEdit) {
        if (!user) {
          setAuthBusy(true);
          try {
            await ensureGoogleThenEdit({
              returnPath: `/demo/${encodeURIComponent(demo.packId)}?editar=1`,
            });
          } catch {
            setAuthBusy(false);
          }
          return;
        }
        setStudioOpen(true);
        setAuthBusy(false);
        params.delete("editar");
      }
      const next = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ""
      }${window.location.hash || ""}`;
      window.history.replaceState({}, "", next);
    })();
  }, [demo.packId]);

  async function openCustomizeWithGoogle() {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await ensureGoogleThenEdit({
        returnPath: `/demo/${encodeURIComponent(demo.packId)}?editar=1`,
      });
      if (result.ready) {
        setStudioOpen(true);
        setAuthBusy(false);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir o login Google. Tente de novo.",
      );
      setAuthBusy(false);
    }
  }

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
  const productsTotal = cart.reduce((n, l) => n + l.preco * l.qty, 0);
  const isService = isManualServiceNiche(demo.packId);
  const freteGratisUnlocked = productsTotal >= freeDeliveryMin;
  const uberFreight =
    !isService && productsTotal > 0 && !freteGratisUnlocked ? demoUberFee : 0;
  const cartTotal = productsTotal + uberFreight;

  useEffect(() => {
    if (isService || productsTotal <= 0) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/uber-direct/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteId: `demo-${demo.slug}`,
            demo: "true",
            dropoffAddress: demo.cidade.trim() || "Brasil",
            dropoffCep: "01310100",
          }),
        });
        const data = (await res.json()) as { ok?: boolean; fee?: number };
        if (!cancelled && data.ok && typeof data.fee === "number") {
          setDemoUberFee(data.fee);
        }
      } catch {
        /* keep default fee */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [demo.cidade, demo.slug, isService, productsTotal]);

  function pulseCart() {
    setCartPulse(true);
    window.setTimeout(() => setCartPulse(false), 600);
  }

  function addToCart(
    item: CatalogItem,
    qty = 1,
    complementos: SelectedComplement[] = [],
    notes = "",
  ) {
    const extra = complementsExtraTotal(complementos);
    const unit = item.preco + extra;
    const lineId = complementLineId(item.id, complementos, notes);
    setCart((prev) => {
      const hit = prev.find((l) => l.id === lineId);
      if (hit) {
        return prev.map((l) =>
          l.id === lineId ? { ...l, qty: l.qty + qty } : l,
        );
      }
      return [
        ...prev,
        {
          id: lineId,
          nome: item.label,
          preco: unit,
          qty,
          notes: notes.trim() || undefined,
          complementos,
        },
      ];
    });
    pulseCart();
  }

  function openProduct(item: CatalogItem) {
    if (item.complementos_grupos?.length) {
      setDetailItem(item);
      return;
    }
    if (isService) scheduleItem(item);
    else addToCart(item);
  }

  function openBooking(lines?: CartLine[]) {
    const seed =
      lines && lines.length > 0
        ? lines
        : cart.length > 0
          ? cart
          : null;
    if (!seed || seed.length === 0) {
      setCartOpen(true);
      return;
    }
    setBookingSeed(seed);
    setBookingOpen(true);
  }

  function scheduleItem(item: CatalogItem) {
    const line: CartLine = {
      id: item.id,
      nome: item.label,
      preco: item.preco,
      qty: 1,
    };
    addToCart(item);
    openBooking([line]);
  }

  function changeQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  }

  const toastItems = items.map((i) => ({
    id: i.id,
    nome: i.label,
    photoUrl: i.photoUrl,
  }));

  return (
    <div
      className={`relative min-h-dvh ${pageText}`}
      style={{ ["--previa-accent" as string]: accent }}
    >
      <StorePageBackground
        themeId={studio.backgroundTheme}
        backgroundUrl={studio.backgroundUrl}
        accent={accent}
      />

      {/* Sticky ops bar — edit only */}
      <div
        className={`sticky top-0 z-40 border-b ${storefrontHeaderClass(bgTheme)}`}
      >
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-8 lg:px-12">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Link
              href="/#demos"
              className={`text-[12px] font-medium transition ${
                bgTheme.dark
                  ? "text-zinc-300 hover:text-white"
                  : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              ← Demos
            </Link>
            <span className="hidden text-zinc-300 sm:inline" aria-hidden>
              ·
            </span>
            <span
              className={`truncate text-[13px] font-semibold ${
                bgTheme.dark ? "text-white" : "text-zinc-900"
              }`}
            >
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
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                bgTheme.dark
                  ? "bg-white/10 text-zinc-200"
                  : "bg-zinc-100 text-zinc-600"
              }`}
            >
              <Clock3 className="size-3" aria-hidden />
              {isService
                ? SERVICE_BOOKING_COPY.infoDuracao
                : studio.horario || demo.eta}
            </span>
            {isService ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  bgTheme.dark
                    ? "bg-white/10 text-zinc-200"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {SERVICE_BOOKING_COPY.infoAtendimento}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void openCustomizeWithGoogle()}
            className={`inline-flex h-10 max-w-full items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition sm:text-[13px] disabled:opacity-60 ${
              studioOpen
                ? "bg-amber-500 text-white"
                : bgTheme.dark
                  ? "bg-zinc-950 text-white font-semibold opacity-100 hover:bg-zinc-800"
                  : "border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
            }`}
          >
            <Pencil className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
            <span className="truncate">
              {authBusy
                ? "Abrindo Google…"
                : "✏️ Personalizar Minha Loja Agora"}
            </span>
          </button>
          {authError ? (
            <p className="mt-2 w-full text-center text-[12px] font-medium text-red-700">
              {authError}
            </p>
          ) : null}
        </div>
      </div>

      <StorefrontHero
        nomeEmpresa={storeName}
        cidade={demo.cidade}
        subheadline={slogan}
        nicho={demo.packId}
        heroPhotoUrl={
          studio.bannerPreview ||
          demo.bannerPhotoUrl ||
          demo.still4kUrl ||
          pack.heroUrl
        }
        heroVideoUrl={undefined}
        logoUrl={studio.logoPreview || demo.logoUrl || null}
        nicheLabel={demo.nicheLabel}
        serviceMode={isService}
        minHeightClassName="min-h-[52vh] sm:min-h-[58vh]"
        topRightSlot={
          <span className="rounded-full border border-white/30 bg-black/45 px-3 py-1.5 text-[11px] font-semibold text-white">
            Demo interativa
          </span>
        }
      />

      {/* Category tabs */}
      <div
        className={`sticky top-[52px] z-30 border-b ${
          bgTheme.dark
            ? "border-white/10 bg-zinc-950/85"
            : "border-zinc-200/70 bg-white/95"
        }`}
      >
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
                    : bgTheme.dark
                      ? "bg-white/10 text-zinc-200 ring-1 ring-white/15 hover:bg-white/15"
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
        {/* Popular carousel */}
        {popular.length > 0 ? (
          <section aria-label="Mais pedidos">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2
                  className={`text-[1.15rem] font-semibold tracking-tight ${
                    bgTheme.dark ? "text-white" : "text-zinc-900"
                  }`}
                >
                  {isService ? "Mais agendados" : "Mais pedidos"}
                </h2>
                <p
                  className={`text-[13px] ${
                    bgTheme.dark ? "text-zinc-300" : "text-zinc-500"
                  }`}
                >
                  {isService
                    ? "Procedimentos em destaque · agende no WhatsApp"
                    : "Carrossel de destaques · estilo Brava Smash Burger"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className={`relative inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-[13px] font-semibold shadow-sm ${cardClass} ${cartPulseClass(cartPulse)}`}
              >
                {isService ? (
                  <CalendarDays className="size-4" strokeWidth={1.75} aria-hidden />
                ) : (
                  <ShoppingBag className="size-4" strokeWidth={1.75} aria-hidden />
                )}
                {isService ? SERVICE_BOOKING_COPY.bagLabel : "Carrinho"}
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
                  onClick={() => openProduct(item)}
                  className={`relative w-44 shrink-0 overflow-hidden rounded-2xl border text-left transition hover:-translate-y-0.5 ${cardClass}`}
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

        {cartCount > 0 && !isService ? (
          <FreeDeliveryProgress
            cartTotal={productsTotal}
            threshold={freeDeliveryMin}
            accent={accent}
          />
        ) : null}

        {isService ? (
          <div
            className={`grid gap-2 rounded-2xl border p-3.5 text-[12px] font-semibold sm:grid-cols-3 ${cardClass}`}
          >
            <p>
              Atendimento{" "}
              <span className="font-medium text-zinc-500">
                ({SERVICE_BOOKING_COPY.infoAtendimento})
              </span>
            </p>
            <p>
              Duração média{" "}
              <span className="font-medium text-zinc-500">
                ({SERVICE_BOOKING_COPY.infoDuracao})
              </span>
            </p>
            <p>
              Pagamento{" "}
              <span className="font-medium text-zinc-500">
                ({SERVICE_BOOKING_COPY.infoPagamento})
              </span>
            </p>
          </div>
        ) : null}

        {/* Catalog grid */}
        <section>
          <h2
            className={`text-[1.15rem] font-semibold tracking-tight ${
              bgTheme.dark ? "text-white" : "text-zinc-900"
            }`}
          >
            {activeCat === "Todas"
              ? isService
                ? SERVICE_BOOKING_COPY.catalogTitle
                : "Cardápio completo"
              : activeCat}
          </h2>
          <p
            className={`mt-0.5 text-[13px] ${
              bgTheme.dark ? "text-zinc-300" : "text-zinc-500"
            }`}
          >
            {isService
              ? `${SERVICE_BOOKING_COPY.catalogHint} (demo).`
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
                  className={`group flex h-full flex-col overflow-hidden rounded-[1.35rem] border ${cardClass}`}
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
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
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
                    <div className="mt-auto flex items-center justify-between gap-3">
                      <p className="text-[18px] font-semibold tabular-nums text-zinc-900">
                        {formatBRL(item.preco)}
                      </p>
                      <button
                        type="button"
                        onClick={() => openProduct(item)}
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-110"
                        style={{ background: accent }}
                      >
                        {isService ? (
                          <>{SERVICE_BOOKING_COPY.ctaAgendar}</>
                        ) : (
                          <>
                            <Plus
                              className="size-4"
                              strokeWidth={2}
                              aria-hidden
                            />
                            Adicionar
                            {inCart ? (
                              <span className="ml-0.5 rounded-md bg-white/20 px-1.5 py-0.5 text-[11px]">
                                {inCart.qty}
                              </span>
                            ) : null}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </ul>
        </section>

        {/* Social proof */}
        <section className={`rounded-2xl border p-5 shadow-sm sm:p-6 ${cardClass}`}>
          <p
            className={`text-[11px] font-medium uppercase tracking-[0.1em] ${
              bgTheme.dark ? "text-zinc-400" : "text-zinc-400"
            }`}
          >
            Prova social ao vivo
          </p>
          <p
            className={`mt-2 text-[15px] font-medium transition ${
              bgTheme.dark ? "text-zinc-100" : "text-zinc-800"
            }`}
          >
            {demo.socialProof[proofIdx]}
          </p>
          <p
            className={`mt-1 text-[12px] ${
              bgTheme.dark ? "text-zinc-400" : "text-zinc-500"
            }`}
          >
            Pedidos e reservas simulados · mesma dinâmica da loja oficial.
          </p>
        </section>
      </main>

      {/* Bottom CTA — create only */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t px-4 py-3 sm:px-8 ${storefrontFooterClass(bgTheme)}`}
      >
        <div className="mx-auto flex w-full max-w-6xl justify-center">
          <Link
            href="/criar-loja"
            className="inline-flex h-12 w-full max-w-xl items-center justify-center gap-2 rounded-full bg-[#18181B] px-5 text-[14px] font-semibold text-white transition hover:bg-black sm:text-[15px]"
          >
            Criar minha loja oficial agora
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      </div>

      {/* Cart / agenda drawer */}
      {cartOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label={
              isService ? "Fechar agenda" : "Fechar carrinho"
            }
            className="absolute inset-0 bg-black/45"
            onClick={() => setCartOpen(false)}
          />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-3">
              <h2 className="text-[15px] font-semibold">
                {isService
                  ? `${SERVICE_BOOKING_COPY.bagLabel} (${cartCount})`
                  : `Seu pedido (${cartCount})`}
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
                  {isService
                    ? SERVICE_BOOKING_COPY.bagEmpty
                    : "Carrinho vazio — adicione itens do cardápio."}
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
                        <ComplementosEscolhidos rows={line.complementos} notes={line.notes} />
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
              {!isService && uberFreight > 0 ? (
                <div className="mb-2 flex items-center justify-between text-[13px] text-zinc-500">
                  <span>Entrega Automática via Uber</span>
                  <span className="tabular-nums">{formatBRL(uberFreight)}</span>
                </div>
              ) : null}
              <div className="mb-3 flex items-center justify-between text-[14px]">
                <span className="text-zinc-500">
                  {isService
                    ? SERVICE_BOOKING_COPY.fulfillmentLocal
                    : "Total · Pix direto"}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(cartTotal)}
                </span>
              </div>
              {!isService ? (
                <p className="mb-3 text-[11px] leading-relaxed text-zinc-400">
                  {UBER_DEMO_NOTICE}
                </p>
              ) : null}
              {demoDeliveryId ? (
                <div className="mb-3">
                  <UberDirectTracking
                    deliveryId={demoDeliveryId}
                    siteId={`demo-${demo.slug}`}
                    demo
                  />
                </div>
              ) : null}
              {isService ? (
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={() => {
                    setCartOpen(false);
                    openBooking(cart);
                  }}
                  className="flex h-12 w-full items-center justify-center rounded-xl text-[14px] font-semibold text-white disabled:opacity-50"
                  style={{ background: accent }}
                >
                  {SERVICE_BOOKING_COPY.ctaAgendar}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={() => {
                    void (async () => {
                      try {
                        const q = await fetch("/api/uber-direct/quote", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            siteId: `demo-${demo.slug}`,
                            demo: "true",
                            dropoffAddress: demo.cidade.trim() || "Brasil",
                            dropoffCep: "01310100",
                          }),
                        });
                        const quote = (await q.json()) as {
                          ok?: boolean;
                          quote_id?: string;
                        };
                        if (!quote.ok || !quote.quote_id) return;
                        const d = await fetch("/api/uber-direct/delivery", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            siteId: `demo-${demo.slug}`,
                            demo: "true",
                            quoteId: quote.quote_id,
                            dropoffAddress: demo.cidade.trim() || "Brasil",
                          }),
                        });
                        const del = (await d.json()) as {
                          ok?: boolean;
                          delivery_id?: string;
                        };
                        if (del.ok && del.delivery_id) {
                          setDemoDeliveryId(del.delivery_id);
                        }
                      } catch {
                        /* ignore */
                      }
                    })();
                  }}
                  className="flex h-12 w-full items-center justify-center rounded-xl text-[14px] font-semibold text-white disabled:opacity-50"
                  style={{ background: accent }}
                >
                  Simular pedido + rastreio Uber
                </button>
              )}
              <p className="mt-2 text-center text-[11px] text-zinc-400">
                {isService
                  ? "Agendamento demonstrativo · confirmação no WhatsApp"
                  : "Pedido demonstrativo · nada é cobrado nesta demo"}
              </p>
              {!isService ? (
                <Link
                  href="/criar-loja"
                  className="mt-2 flex h-11 w-full items-center justify-center rounded-xl border border-zinc-200 text-[13px] font-semibold text-zinc-800"
                >
                  Criar minha loja oficial agora
                </Link>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}

      <AppointmentBookingModal
        open={bookingOpen}
        onClose={() => {
          setBookingOpen(false);
          setBookingSeed(null);
        }}
        services={(bookingSeed || cart).map((l) => ({
          id: l.id,
          nome: l.nome,
          qty: l.qty,
          preco: l.preco,
        }))}
        empresa={storeName}
        ownerWhatsapp={studio.whatsapp || "14999999999"}
        accent={accent}
        demoMode
      />

      <ProductDetailModal
        item={
          detailItem
            ? {
                id: detailItem.id,
                nome: detailItem.label,
                descricao: detailItem.descricao,
                preco: detailItem.preco,
                photoUrl: detailItem.photoUrl,
                categoria: detailItem.categoria,
                destaque: detailItem.destaque,
                badge: detailItem.badge,
                complementos_grupos: detailItem.complementos_grupos,
              }
            : null
        }
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        nicho={demo.packId}
        accent={accent}
        onAdd={({ qty, notes, complementos }) => {
          if (!detailItem) return;
          addToCart(detailItem, qty, complementos, notes);
          if (isService) {
            openBooking([
              {
                id: complementLineId(detailItem.id, complementos, notes),
                nome: detailItem.label,
                preco: detailItem.preco + complementsExtraTotal(complementos),
                qty,
                notes: notes.trim() || undefined,
                complementos,
              },
            ]);
          }
        }}
      />

      <LiveOrderToast
        items={toastItems}
        cidade={demo.cidade}
        accent={accent}
        enabled={!isService}
      />

      <DemoLiveStudio
        open={studioOpen}
        onOpenChange={setStudioOpen}
        nicho={demo.packId}
        nicheLabel={demo.nicheLabel}
        state={studio}
        onChange={setStudio}
        cidade={demo.cidade || "Brasil"}
        resumePublish={resumePublish}
        onResumePublishConsumed={() => setResumePublish(null)}
      />

      <footer
        className={`border-t px-4 py-10 pb-28 sm:px-8 lg:px-12 ${
          bgTheme.dark
            ? "border-white/10 bg-black/30"
            : "border-zinc-200/70 bg-white/90"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
            Powered by
          </p>
          <VitrineLogo size="sm" href="/" />
          <p
            className={`mt-1 text-[12px] ${
              bgTheme.dark ? "text-zinc-400" : "text-zinc-500"
            }`}
          >
            Demo {demo.nicheLabel} · {storeName}
          </p>
        </div>
      </footer>
    </div>
  );
}
