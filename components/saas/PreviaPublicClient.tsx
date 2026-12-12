"use client";

import {
  CalendarDays,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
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
import { PreviaStickyCtaBar } from "@/components/saas/PreviaStickyCtaBar";
import { TestDriveEditor } from "@/components/saas/TestDriveEditor";
import { ComplementosEscolhidos } from "@/components/saas/ComplementosEscolhidos";
import {
  complementLineId,
  complementsExtraTotal,
  formatComplementPlain,
  type SelectedComplement,
} from "@/lib/saas/complementos";
import type { ComplementGroup } from "@/lib/saas/commerce";
import { fonteTituloStack } from "@/lib/saas/studio-fonts";
import { readSavedBanner, readSavedMotion } from "@/lib/saas/store-media";
import {
  getBackgroundTheme,
  storefrontCardClass,
  storefrontHeaderClass,
  storefrontPageTextClass,
} from "@/lib/saas/background-themes";
import {
  claimSiteIfNeeded,
  ensureGoogleThenEdit,
  getBrowserAuthUser,
} from "@/lib/saas/google-edit-auth";
import {
  formatAffiliateActivationPriceLabel,
  formatBRLFromCentavos,
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
  persistAfiliadoRefClient,
  resolveAffiliateCustomPricing,
  resolveOfficialDirectPricing,
  tipoDominioToDomainType,
} from "@/lib/saas/afiliados";
import { formatBRL } from "@/lib/saas/commerce";
import {
  isManualServiceNiche,
  SERVICE_BOOKING_COPY,
} from "@/lib/saas/manual-service";
import {
  getNichePhotoPack,
  matchExactDishPhoto,
  nichePhotoFallback,
  NICHE_PHOTO_PLACEHOLDER,
  photosForPreviaNicho,
} from "@/lib/saas/niche-photos";
import {
  freeDeliveryMinForNiche,
  getNicheTheme,
  nicheThemeCssVars,
  type CatalogAddon,
} from "@/lib/saas/niche-themes";
import { resolvePreviaDemoMedia } from "@/lib/saas/previa-demo-media";
import { isStatusPrevia } from "@/lib/saas/previas";
import {
  withContentDefaults,
  type SiteRecord,
} from "@/lib/saas/types";

type CartLine = {
  id: string;
  nome: string;
  preco: number;
  qty: number;
  notes?: string;
  complementos?: SelectedComplement[];
};

type CatalogItem = {
  id: string;
  nome: string;
  descricao: string;
  preco: number;
  categoria: string;
  photoUrl: string;
  destaque: boolean;
  badge?: string;
  adicionais?: CatalogAddon[];
  complementos_grupos?: ComplementGroup[];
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
    // eslint-disable-next-line @next/next/no-img-element -- Unsplash + niche 4K onError fallback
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

export function PreviaPublicClient({
  initialSite,
}: {
  initialSite: SiteRecord;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [site, setSite] = useState(initialSite);
  const [activating, setActivating] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [cartPulse, setCartPulse] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingSeed, setBookingSeed] = useState<CartLine[] | null>(null);
  const [detailItem, setDetailItem] = useState<CatalogItem | null>(null);
  const [detailIndex, setDetailIndex] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const isEditing = useMemo(() => {
    const editar = String(search.get("editar") || "").trim().toLowerCase();
    return editar === "1" || editar === "true" || editar === "sim";
  }, [search]);
  const handsOnStudio = useMemo(() => {
    const studio = String(search.get("studio") || "").trim().toLowerCase();
    return studio === "1" || studio === "true" || studio === "sim";
  }, [search]);

  function buildEditReturnPath() {
    const params = new URLSearchParams(search.toString());
    params.set("editar", "1");
    params.delete("claim");
    params.delete("error");
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : `${pathname}?editar=1`;
  }

  function setEditingMode(next: boolean) {
    setEditorOpen(next);
    const params = new URLSearchParams(search.toString());
    if (next) params.set("editar", "1");
    else {
      params.delete("editar");
      params.delete("studio");
      params.delete("claim");
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  async function openCustomizeWithGoogle() {
    if (authBusy) return;
    setAuthBusy(true);
    setError(null);
    try {
      const result = await ensureGoogleThenEdit({
        returnPath: buildEditReturnPath(),
        siteId: site.id,
      });
      if (result.ready) setEditingMode(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir o login Google. Tente de novo.",
      );
      setAuthBusy(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const claimId = String(search.get("claim") || site.id || "").trim();
      const user = await getBrowserAuthUser();
      if (cancelled) return;

      if (isEditing && !user) {
        setAuthBusy(true);
        try {
          await ensureGoogleThenEdit({
            returnPath: buildEditReturnPath(),
            siteId: site.id,
          });
        } catch {
          if (!cancelled) setAuthBusy(false);
        }
        return;
      }

      if (user && claimId) {
        await claimSiteIfNeeded(claimId);
        if (cancelled) return;
        if (search.get("claim")) {
          const params = new URLSearchParams(search.toString());
          params.delete("claim");
          const qs = params.toString();
          router.replace(qs ? `${pathname}?${qs}` : pathname, {
            scroll: false,
          });
        }
      }

      if (isEditing && user) {
        setEditorOpen(true);
        setAuthBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, site.id]);

  const content = useMemo(
    () =>
      withContentDefaults(site.conteudo_json, {
        cidade: site.cidade,
        estilo: site.estilo,
      }),
    [site],
  );

  const refFromSite = normalizeAfiliadoCodigo(content.afiliado_ref);
  const refFromQuery = normalizeAfiliadoCodigo(
    search.get("ref") || search.get("afiliado") || "",
  );
  useEffect(() => {
    const codigo =
      (isAfiliadoCodigoAtivo(refFromQuery) && refFromQuery) ||
      (isAfiliadoCodigoAtivo(refFromSite) && refFromSite) ||
      "";
    if (codigo) persistAfiliadoRefClient(codigo);
  }, [refFromQuery, refFromSite]);

  const afiliadoRef =
    (isAfiliadoCodigoAtivo(refFromQuery) && refFromQuery) ||
    (isAfiliadoCodigoAtivo(refFromSite) && refFromSite) ||
    "";
  const hasAfiliadoRef = isAfiliadoCodigoAtivo(afiliadoRef);

  const affiliatePricing = useMemo(() => {
    const domainType =
      content.domain_type || tipoDominioToDomainType(content.tipo_dominio);
    // Direct lojista locks tabela cheia R$300 / R$400; partner keeps adjustable implant.
    if (hasAfiliadoRef) {
      return resolveAffiliateCustomPricing({
        domainType,
        setupFee: content.setup_fee,
      });
    }
    return resolveOfficialDirectPricing({ domainType });
  }, [
    content.domain_type,
    content.tipo_dominio,
    content.setup_fee,
    hasAfiliadoRef,
  ]);

  const priceBarLabel = useMemo(() => {
    const mensal = formatBRLFromCentavos(affiliatePricing.monthlyCentavos);
    const setup = hasAfiliadoRef
      ? formatAffiliateActivationPriceLabel(affiliatePricing)
      : formatBRLFromCentavos(affiliatePricing.setupFeeCentavos);
    return `Hoje só a criação (${setup}) · ${mensal}/mês após 30 dias · Google da sua cidade (Grátis) · 0% comissão${
      hasAfiliadoRef ? " · Condição promocional do parceiro" : ""
    }`;
  }, [affiliatePricing, hasAfiliadoRef]);

  const ctaPriceLabel = useMemo(() => {
    const setup = hasAfiliadoRef
      ? formatAffiliateActivationPriceLabel(affiliatePricing)
      : formatBRLFromCentavos(affiliatePricing.setupFeeCentavos);
    return `🚀 Publicar Loja Oficial (hoje ${setup} · R$ 70/mês após 30 dias)`;
  }, [affiliatePricing, hasAfiliadoRef]);

  useEffect(() => {
    if (!saveToast) return;
    const t = window.setTimeout(() => setSaveToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [saveToast]);

  const nichoKey = String(content.nicho || "restaurante");
  const photoPack = getNichePhotoPack(nichoKey);
  const nicheTheme = getNicheTheme(nichoKey);
  const isService = isManualServiceNiche(nichoKey);
  const demoMedia = resolvePreviaDemoMedia(nichoKey, {
    storeName: site.nome_empresa,
    accentHex:
      String(content.corPrimaria || "").trim() || photoPack.accentHex,
  });
  const accent =
    String(content.corPrimaria || "").trim() ||
    demoMedia.brandColor ||
    nicheTheme.primary ||
    photoPack.accentHex;
  const heroFromBank = photosForPreviaNicho(nichoKey).heroUrl;
  const savedMotion = readSavedMotion(content, site);
  const explicitHero = savedMotion.banner || readSavedBanner(content, site);
  const heroUrl =
    explicitHero ||
    (Array.isArray(site.imagens_urls) && site.imagens_urls[1]) ||
    demoMedia.still4kUrl ||
    (Array.isArray(site.imagens_urls) && site.imagens_urls[0]) ||
    heroFromBank;
  // A chosen still cover wins over a leftover motion clip so banner swaps show.
  const heroVideoUrl = explicitHero
    ? ""
    : String(content.hero_video_url || "").trim();
  const logoCandidate =
    (Array.isArray(site.imagens_urls) && site.imagens_urls[0]) || "";
  const logoUrl =
    logoCandidate && logoCandidate !== heroUrl
      ? logoCandidate
      : demoMedia.logoUrl;
  const previaSlug =
    String(content.previa_slug || "").trim() || site.id;
  const freeDeliveryMin = freeDeliveryMinForNiche(nichoKey);
  const storedBgTheme = String(content.background_theme || "").trim();
  const storedVideo = savedMotion.video;
  const storedPoster = savedMotion.poster || String(content.poster_url || "").trim();
  const storedBgUrl = storedVideo || String(content.background_url || "").trim();
  // Respect any theme the lojista picked (including classic_light). Demo media
  // is only a fallback when nothing was saved yet — never pin the motion URL
  // after they change Fundo 4K in the studio.
  const hasExplicitTheme = Boolean(storedBgTheme);
  const bgThemeId = hasExplicitTheme
    ? storedBgTheme
    : demoMedia.backgroundTheme;
  const bgTheme = getBackgroundTheme(bgThemeId);
  const themeBuiltinUrl =
    (bgTheme.kind === "video" && bgTheme.videoUrl) ||
    (bgTheme.kind === "photo" && bgTheme.imageUrl) ||
    "";
  const themeVideo =
    bgTheme.kind === "video" ? String(bgTheme.videoUrl || "").trim() : "";
  const bgUrl =
    storedBgUrl ||
    themeVideo ||
    String(themeBuiltinUrl || "").trim() ||
    (!hasExplicitTheme ? demoMedia.backgroundMotionUrl : "");
  const cardClass = storefrontCardClass(bgTheme);
  const pageText = storefrontPageTextClass(bgTheme);

  const catalog: CatalogItem[] = useMemo(() => {
    const fromContent = Array.isArray(content.catalogo) ? content.catalogo : [];
    const bank = photosForPreviaNicho(nichoKey).items;
    const used = new Set<string>();

    if (fromContent.length > 0) {
      return fromContent.map((item, i) => {
        const row = item as CatalogItem & {
          imagemUrl?: string;
          photoUrl?: string;
        };
        const nome = String(row.nome || "Item");
        let photoUrl = String(row.photoUrl || row.imagemUrl || "").trim();
        // Strict dish match only — never fill Calabresa with Margherita/etc.
        if (!photoUrl || used.has(photoUrl)) {
          const exact = matchExactDishPhoto(nome, nichoKey);
          photoUrl = exact?.photoUrl || NICHE_PHOTO_PLACEHOLDER;
        }
        if (photoUrl && photoUrl !== NICHE_PHOTO_PLACEHOLDER) {
          used.add(photoUrl);
        }
        const adicionais = Array.isArray(
          (row as { adicionais?: CatalogAddon[] }).adicionais,
        )
          ? (row as { adicionais?: CatalogAddon[] }).adicionais
          : undefined;
        return {
          id: String(row.id || `item-${i + 1}`),
          nome,
          descricao: String(row.descricao || ""),
          preco: Number(row.preco) || 0,
          categoria: String(row.categoria || ""),
          photoUrl,
          destaque: Boolean(row.destaque) || i === 0,
          badge: String((row as { badge?: string }).badge || "") || undefined,
          adicionais,
          complementos_grupos: Array.isArray(
            (row as { complementos_grupos?: ComplementGroup[] }).complementos_grupos,
          )
            ? (row as { complementos_grupos?: ComplementGroup[] }).complementos_grupos
            : undefined,
        };
      });
    }

    return bank.map((item, i) => ({
      id: `bank-${item.key}`,
      nome: item.label,
      descricao: item.descricao,
      preco: item.preco,
      categoria: item.categoria,
      photoUrl: item.photoUrl,
      destaque: i === 0,
    }));
  }, [content.catalogo, heroUrl, nichoKey]);

  const stillPrevia =
    site.status_pagamento !== "ativo" &&
    (isStatusPrevia(site.status_pagamento) ||
      Boolean(content.is_previa) ||
      site.status_pagamento === "pendente" ||
      site.status_pagamento === "cancelado");

  useEffect(() => {
    if (search.get("ativar") === "1") {
      void handleAtivar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot on mount query
  }, []);

  const cartCount = cart.reduce((n, l) => n + l.qty, 0);
  const cartTotal = cart.reduce((n, l) => n + l.preco * l.qty, 0);
  const [activeCat, setActiveCat] = useState<string>("Todas");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of catalog) {
      const c = item.categoria.trim();
      if (c) set.add(c);
    }
    return ["Todas", ...Array.from(set)];
  }, [catalog]);

  const visibleCatalog = useMemo(() => {
    if (activeCat === "Todas") return catalog;
    return catalog.filter((i) => i.categoria === activeCat);
  }, [catalog, activeCat]);

  const whatsappDigits = String(site.whatsapp || "").replace(/\D/g, "");
  const whatsappCheckoutHref = useMemo(() => {
    if (!whatsappDigits || cart.length === 0) return "";
    const lines = cart.map((l) => {
      const detail = formatComplementPlain(l.complementos || [], l.notes);
      return `• ${l.qty}× ${l.nome}${detail ? `\n${detail}` : ""} — ${formatBRL(l.preco * l.qty)}`;
    });
    const text = encodeURIComponent(
      `Olá! Quero pedir via Pix na ${site.nome_empresa}:\n${lines.join("\n")}\nTotal: ${formatBRL(cartTotal)}`,
    );
    return `https://wa.me/${whatsappDigits}?text=${text}`;
  }, [whatsappDigits, cart, cartTotal, site.nome_empresa]);

  function pulseCart() {
    setCartPulse(true);
    window.setTimeout(() => setCartPulse(false), 600);
  }

  function addToCart(
    item: CatalogItem,
    qty = 1,
    addons: CatalogAddon[] = [],
    notes = "",
    complementos: SelectedComplement[] = [],
  ) {
    const addonTotal = complementos.length
      ? complementsExtraTotal(complementos)
      : addons.reduce((s, a) => s + a.preco, 0);
    const unit = item.preco + addonTotal;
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
          nome: item.nome,
          preco: unit,
          qty,
          notes: notes.trim() || undefined,
          complementos,
        },
      ];
    });
    setAddedId(item.id);
    pulseCart();
    window.setTimeout(() => setAddedId(null), 900);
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
      nome: item.nome,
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

  async function handleAtivar(forceTerms = false) {
    if (!termsAccepted && !forceTerms) {
      setError(
        "Aceite os Termos de Uso e a Política de Privacidade para continuar.",
      );
      return;
    }
    setActivating(true);
    setError(null);
    try {
      const gate = await ensureGoogleThenEdit({
        returnPath:
          typeof window !== "undefined"
            ? `${window.location.pathname}${window.location.search}`
            : `/previa/${site.id}?editar=1`,
        siteId: site.id,
      });
      if (!gate.ready) {
        setActivating(false);
        return;
      }
      if (afiliadoRef) persistAfiliadoRefClient(afiliadoRef);

      if (stillPrevia) {
        const res = await fetch("/api/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteId: site.id,
            dominio: site.dominio,
            nomeEmpresa: site.nome_empresa,
            afiliado_ref: afiliadoRef || undefined,
            domainType: affiliatePricing.domainType,
            setupFee: affiliatePricing.setupFee,
            tipo_dominio: affiliatePricing.tipoDominio,
            acceptedTerms: true,
          }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (res.ok && data.url) {
          window.location.href = data.url;
          return;
        }
        router.push(
          `/preview/${site.id}${
            afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
          }`,
        );
        return;
      }

      router.push(
        `/preview/${site.id}${
          afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
        }`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível iniciar a ativação.",
      );
      setActivating(false);
    }
  }

  const cidadeLabel =
    String(site.cidade || content.enderecoSugestao || "").trim() ||
    "sua cidade";

  return (
    <div
      className={`relative min-h-dvh ${pageText}`}
      style={
        {
          "--previa-accent": accent,
          ...nicheThemeCssVars(nicheTheme),
          fontFamily: fonteTituloStack(content.fonte_titulo),
        } as CSSProperties
      }
    >
      <StorePageBackground
        themeId={bgThemeId}
        backgroundUrl={bgUrl}
        posterUrl={storedPoster}
        accent={accent}
      />

      {stillPrevia ? (
        <PreviaStickyCtaBar
          priceBarLabel={priceBarLabel}
          publishLabel={ctaPriceLabel}
          publishing={activating}
          showCustomize
          editLabel={
            authBusy
              ? "Abrindo Google…"
              : "✏️ Personalizar Minha Loja Agora"
          }
          onCustomize={() => void openCustomizeWithGoogle()}
          onPublish={() => void handleAtivar()}
          accent={accent}
          requireTerms
          termsAccepted={termsAccepted}
          onTermsAcceptedChange={setTermsAccepted}
        />
      ) : null}

      <StorefrontHero
        nomeEmpresa={site.nome_empresa}
        cidade={cidadeLabel !== "sua cidade" ? cidadeLabel : null}
        subheadline={
          content.subheadline ||
          (isService
            ? "Tabela de serviços pronta — agende direto no WhatsApp."
            : "Cardápio digital pronto — peça direto no Pix, sem taxa de aplicativo.")
        }
        nicho={nichoKey}
        heroPhotoUrl={heroUrl}
        heroVideoUrl={heroVideoUrl}
        logoUrl={logoUrl || null}
        nicheLabel={photoPack.label}
        serviceMode={isService}
        topRightSlot={null}
      />

      {/* Sticky category rail — sits under thin CTA when present */}
      <div
        className={`sticky z-30 border-b ${storefrontHeaderClass(bgTheme)} ${
          stillPrevia ? "top-12" : "top-0"
        }`}
      >
        <div className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-5 py-3 sm:px-8 lg:px-12 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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

      {/* Catalog */}
      <main className="mx-auto w-full min-w-0 max-w-6xl space-y-8 break-words px-5 pb-24 pt-8 sm:px-8 lg:px-12">
        <div className="mx-auto w-full max-w-3xl">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-vt-display)] text-[1.35rem] font-semibold tracking-tight text-[#18181B]">
              {activeCat === "Todas"
                ? isService
                  ? SERVICE_BOOKING_COPY.catalogTitle
                  : "Cardápio irresistível"
                : activeCat}
            </h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-zinc-500">
              {isService
                ? SERVICE_BOOKING_COPY.catalogHint
                : "Toque em Adicionar · finalize no Pix ou WhatsApp."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className={`relative inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200/80 bg-white px-3 text-[13px] font-semibold text-[#18181B] shadow-sm transition hover:bg-zinc-50 ${cartPulseClass(cartPulse)}`}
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

        {cartCount > 0 && !isService ? (
          <div className="mb-5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm">
            <FreeDeliveryProgress
              cartTotal={cartTotal}
              threshold={freeDeliveryMin}
              accent={accent}
            />
          </div>
        ) : null}

        {isService ? (
          <div
            className={`mb-5 grid gap-2 rounded-2xl border p-3.5 text-[12px] font-semibold sm:grid-cols-3 ${cardClass}`}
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

        <ul className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2">
          {visibleCatalog.map((item, index) => {
            const inCart = cart.find(
              (l) => l.id === item.id || l.id.startsWith(`${item.id}__`),
            );
            const justAdded = addedId === item.id;
            return (
              <ScrollReveal
                key={item.id}
                as="li"
                delayMs={Math.min(index, 8) * 45}
                className={`group flex h-full flex-col justify-between overflow-hidden rounded-[1.35rem] border transition duration-300 hover:-translate-y-1 ${cardClass}`}
              >
                <button
                  type="button"
                  className="relative aspect-[5/4] overflow-hidden bg-zinc-100 text-left"
                  onClick={() => {
                    setDetailItem(item);
                    setDetailIndex(index);
                  }}
                >
                  <SafePhoto
                    src={item.photoUrl}
                    alt={item.nome}
                    nicho={nichoKey}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.06]"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 to-transparent"
                  />
                  <ProductBadgePill
                    destaque={item.destaque}
                    badge={item.badge}
                    index={index}
                    categoria={item.categoria}
                  />
                </button>
                <div className="flex flex-col gap-3 p-5 sm:p-6">
                  <button
                    type="button"
                    className="text-left"
                    onClick={() => {
                      setDetailItem(item);
                      setDetailIndex(index);
                    }}
                  >
                    {item.categoria ? (
                      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                        {item.categoria}
                      </p>
                    ) : null}
                    <h3 className="mt-0.5 text-[17px] font-semibold leading-snug text-[#18181B]">
                      {item.nome}
                    </h3>
                    {item.descricao ? (
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-zinc-500">
                        {item.descricao}
                      </p>
                    ) : null}
                  </button>
                  <div className="mt-auto flex items-center justify-between gap-3">
                    <p className="text-[18px] font-semibold tabular-nums text-[#18181B]">
                      {formatBRL(item.preco)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (isService) {
                          scheduleItem(item);
                          return;
                        }
                        setDetailItem(item);
                        setDetailIndex(index);
                      }}
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
                      style={{ background: accent }}
                    >
                      {isService ? (
                        SERVICE_BOOKING_COPY.ctaAgendar
                      ) : justAdded ? (
                        "Adicionado"
                      ) : (
                        <>
                          <Plus className="size-4" strokeWidth={2} aria-hidden />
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

        <ScrollReveal
          as="section"
          className="mt-10 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 className="font-[family-name:var(--font-vt-display)] text-[1.2rem] font-semibold text-[#18181B]">
            Por que este site converte
          </h2>
          <ul className="mt-3 grid items-stretch gap-2 sm:grid-cols-3">
            {(content.diferenciais?.length
              ? content.diferenciais
              : ["Sem taxa de app", "Pedido direto", "Visual profissional"]
            )
              .slice(0, 3)
              .map((d) => (
                <li
                  key={d}
                  className="flex h-full items-center rounded-xl bg-[#FAFAFA] px-3 py-2.5 text-[13px] font-medium text-zinc-700 ring-1 ring-zinc-200/60"
                >
                  {d}
                </li>
              ))}
          </ul>
          <p className="mt-4 text-[13px] leading-relaxed text-zinc-500">
            {content.sobreNos ||
              (stillPrevia
                ? `Prévia demonstrativa de ${site.nome_empresa}. Ative o domínio oficial e publique de verdade.`
                : "")}
          </p>
        </ScrollReveal>
        </div>
      </main>

      {/* Cart / agenda drawer */}
      {cartOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label={isService ? "Fechar agenda" : "Fechar carrinho"}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setCartOpen(false)}
          />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-6 py-3">
              <h2 className="text-[15px] font-semibold text-[#18181B]">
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
            <div className="flex-1 overflow-y-auto px-6 py-3">
              {cart.length === 0 ? (
                <p className="py-10 text-center text-[14px] leading-relaxed text-zinc-500">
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
                        <p className="truncate text-[14px] font-medium text-[#18181B]">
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
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[#18181B]"
                        >
                          <Minus className="size-3.5" aria-hidden />
                        </button>
                        <span className="w-6 text-center text-[13px] font-semibold tabular-nums">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeQty(line.id, 1)}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[#18181B]"
                        >
                          <Plus className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-zinc-200/80 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8">
              {cart.length > 0 && !isService ? (
                <FreeDeliveryProgress
                  cartTotal={cartTotal}
                  threshold={freeDeliveryMin}
                  accent={accent}
                  className="mb-3"
                />
              ) : null}
              <div className="mb-3 flex items-center justify-between text-[14px]">
                <span className="text-zinc-500">
                  {isService
                    ? SERVICE_BOOKING_COPY.fulfillmentLocal
                    : "Total · Pix direto"}
                </span>
                <span className="font-semibold tabular-nums text-[#18181B]">
                  {formatBRL(cartTotal)}
                </span>
              </div>
              <div className="space-y-2">
                {isService ? (
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={() => {
                      setCartOpen(false);
                      openBooking(cart);
                    }}
                    className="flex h-12 w-full items-center justify-center rounded-xl text-[14px] font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                    style={{ background: accent }}
                  >
                    {SERVICE_BOOKING_COPY.ctaAgendar}
                  </button>
                ) : whatsappCheckoutHref ? (
                  <a
                    href={whatsappCheckoutHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-[14px] font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden />
                    Finalizar no WhatsApp · Pix
                  </a>
                ) : stillPrevia ? (
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={() => {
                      setCartOpen(false);
                      void handleAtivar();
                    }}
                    className="flex h-12 w-full items-center justify-center rounded-xl text-[14px] font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                    style={{ background: accent }}
                  >
                    Pix · ativar loja
                  </button>
                ) : null}
                {stillPrevia ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      void handleAtivar();
                    }}
                    className="flex h-11 w-full items-center justify-center rounded-xl border border-zinc-200 bg-white text-[13px] font-semibold text-[#18181B] transition hover:bg-zinc-50"
                  >
                    Publicar loja oficial ·{" "}
                    {formatBRLFromCentavos(affiliatePricing.monthlyCentavos)}/mês
                  </button>
                ) : null}
              </div>
              {stillPrevia ? (
                <p className="mt-2 text-center text-[11px] leading-relaxed text-zinc-400">
                  {isService
                    ? "Agendamento demonstrativo · confirmação no WhatsApp"
                    : "Pedido demonstrativo · Pix/WhatsApp sem taxa de app"}
                </p>
              ) : (
                <p className="mt-2 text-center text-[11px] font-medium tracking-[0.14em] text-zinc-400">
                  Powered by M Y N
                </p>
              )}
            </div>
          </aside>
        </div>
      ) : null}

      {saveToast ? (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-semibold text-emerald-900 shadow-lg">
            {saveToast}
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="fixed inset-x-0 bottom-6 z-40 px-5 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-3xl rounded-2xl bg-red-600 px-6 py-3 text-[13px] leading-relaxed text-white shadow-lg">
            {error}{" "}
            <Link
              href={`/preview/${site.id}${
                afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
              }`}
              className="underline underline-offset-2"
            >
              Abrir prévia completa
            </Link>
          </div>
        </div>
      ) : null}

      <footer className="border-t border-zinc-200/70 bg-white/80 px-5 py-8 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 text-center">
          {stillPrevia ? (
            <>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
                Feito com
              </p>
              <VitrineLogo size="sm" href="/" />
            </>
          ) : (
            <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-400">
              Powered by M Y N
            </p>
          )}
        </div>
      </footer>

      <ProductDetailModal
        item={detailItem}
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        index={detailIndex}
        nicho={nichoKey}
        accent={accent}
        onAdd={({ item, qty, addons, notes, complementos }) =>
          addToCart(item as CatalogItem, qty, addons, notes, complementos)
        }
      />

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
        empresa={site.nome_empresa}
        ownerWhatsapp={site.whatsapp}
        siteId={site.id || previaSlug}
        accent={accent}
        demoMode={false}
      />

      <LiveOrderToast
        items={catalog}
        cidade={cidadeLabel}
        accent={accent}
        enabled={!isService}
      />

      {stillPrevia ? (
      <TestDriveEditor
        site={site}
        slug={previaSlug}
        open={editorOpen || isEditing || handsOnStudio}
        fullPanel={isEditing || editorOpen || handsOnStudio}
        handsOn={handsOnStudio}
        publishBusy={activating}
        publishLabel={ctaPriceLabel.replace(
          "🚀 Publicar Loja Oficial",
          "Publicar Minha Loja",
        )}
        onPublish={() => {
          setTermsAccepted(true);
          void handleAtivar(true);
        }}
        onOpenChange={setEditingMode}
        onLiveChange={(patch) => {
          setSite((prev) => {
            const nextContent = withContentDefaults(
              {
                ...(prev.conteudo_json as object),
                ...patch.content,
              },
              { cidade: prev.cidade, estilo: prev.estilo },
            );
            const hero = String(nextContent.hero_photo_url || "").trim();
            let imagens = Array.isArray(prev.imagens_urls)
              ? [...prev.imagens_urls]
              : [];
            if (hero) {
              if (imagens.length === 0) imagens = [hero];
              else if (imagens.length === 1) imagens = [imagens[0], hero];
              else imagens = [imagens[0], hero, ...imagens.slice(2)];
            }
            return {
              ...prev,
              ...patch.site,
              imagens_urls: imagens,
              conteudo_json: nextContent,
            };
          });
        }}
        onSaved={(next) => {
          setSite(next);
          setSaveToast("✓ Alterações salvas na sua prévia");
        }}
      />
      ) : null}
    </div>
  );
}
