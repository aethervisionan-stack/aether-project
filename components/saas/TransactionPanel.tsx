"use client";

import {
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Heart,
  MessageCircle,
  Minus,
  Pause,
  Play,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from "react";
import { AppointmentBookingModal } from "@/components/saas/AppointmentBookingModal";
import {
  FreeDeliveryProgress,
  LiveOrderToast,
  ProductBadgePill,
  ProductDetailModal,
  ScrollReveal,
  cartPulseClass,
} from "@/components/saas/storefront";
import {
  cityToMerchantCity,
  formatBRL,
  themeForStorefront,
  type CatalogoProduto,
  type LojaTemplateTheme,
} from "@/lib/saas/commerce";
import { buildPixCopyPaste } from "@/lib/pix";
import { inkOnBackground } from "@/lib/saas/personalization";
import {
  isManualServiceNiche,
  SERVICE_BOOKING_COPY,
} from "@/lib/saas/manual-service";
import {
  freeDeliveryMinForNiche,
  getNicheTheme,
  isMediaVideoUrl,
  nicheThemeCssVars,
  type CatalogAddon,
} from "@/lib/saas/niche-themes";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";
import {
  getOwnDeliveryEstimatedMinutes,
  getOwnDeliveryFeeBrl,
  offersOwnDelivery,
  offersUberDelivery,
  type CheckoutDeliveryOption,
} from "@/lib/saas/flexible-delivery";
import { UBER_DEMO_NOTICE } from "@/lib/saas/uber-direct-constants";
import { UberDirectTracking } from "@/components/saas/UberDirectTracking";
import { waLink } from "@/components/saas/layouts/shared";
import { MediaPlaceholder } from "@/components/saas/layouts/placeholders";

const FRETE_FALLBACK_BRL = 12.9;

function canShowUberFreight(content: ConteudoSite): boolean {
  if (!offersUberDelivery(content) && !content.uber_direct_enabled) {
    return false;
  }
  if (content.delivery_mode === "own_delivery") return false;
  if (content.uber_direct_mode === "demo") return true;
  return Boolean(
    content.uber_pickup_address?.trim() && content.uber_pickup_phone?.trim(),
  );
}

function canShowOwnFreight(content: ConteudoSite): boolean {
  return offersOwnDelivery(content);
}

type CartLine = {
  id: string;
  qty: number;
  notes?: string;
  unitPrice?: number;
  label?: string;
};

type Props = {
  site: SiteRecord;
  content: ConteudoSite;
  onContentChange?: (next: ConteudoSite) => void;
  ownerMode?: boolean;
  theme?: LojaTemplateTheme;
};

export function TransactionPanel({
  site,
  content,
  onContentChange,
  ownerMode = false,
  theme: themeProp,
}: Props) {
  const isCompleto =
    content.modoPrincipal === "loja" || content.tipoSite === "completo";
  const lojaOn =
    content.modoPrincipal === "loja" ||
    content.recursosVendas.includes("loja");
  const isService = isManualServiceNiche(content.nicho);
  const scheduleOn =
    !isService &&
    content.modoPrincipal !== "loja" &&
    content.recursosVendas.includes("agendamento_online");
  const theme =
    themeProp ||
    themeForStorefront({
      layout_tipo: content.layout_tipo,
      templateLoja: content.templateLoja,
    });
  const nicheTheme = getNicheTheme(content.nicho);
  const primary =
    content.corPrimaria || nicheTheme.primary || theme.accentFallback;
  const onPrimary = inkOnBackground(primary);
  const secondary =
    content.corSecundaria || nicheTheme.secondary || theme.accentFallback;

  const catalog = content.catalogo;
  const logo = site.imagens_urls?.[0];
  const banner =
    String(content.hero_photo_url || "").trim() ||
    site.imagens_urls?.[1] ||
    site.imagens_urls?.[0] ||
    undefined;
  const heroVideoUrl = String(content.hero_video_url || "").trim();
  const freeDeliveryMin = freeDeliveryMinForNiche(content.nicho);

  const categoryTabs = useMemo(() => {
    const ownerOrder = (content.categoriasOrdem || []).filter(Boolean);
    if (ownerOrder.length > 0) return ownerOrder;
    return Array.from(new Set(catalog.map((c) => c.categoria || "Geral")));
  }, [catalog, content.categoriasOrdem]);

  const [category, setCategory] = useState(categoryTabs[0] || "Todos");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [interest, setInterest] = useState<CartLine[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<CatalogoProduto | null>(null);
  const [detailIndex, setDetailIndex] = useState(0);
  const [cartPulse, setCartPulse] = useState(false);
  const [heroPlaying, setHeroPlaying] = useState(true);
  const [heroVideoFailed, setHeroVideoFailed] = useState(false);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const useHeroVideo =
    Boolean(heroVideoUrl) &&
    isMediaVideoUrl(heroVideoUrl) &&
    !heroVideoFailed;
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">(
    "delivery",
  );
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [payMethod, setPayMethod] = useState<
    "pix" | "card" | "on_delivery" | "link"
  >("pix");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [splitBusy, setSplitBusy] = useState(false);
  const [splitCheckout, setSplitCheckout] = useState<{
    orderId: string;
    pixCopiaCola: string;
    qrCodeImage: string;
    valorProdutos: number;
    valorFrete99: number;
    total: number;
    simulated: boolean;
  } | null>(null);
  const [paidBanner, setPaidBanner] = useState<{
    orderId: string;
    ticketMessage: string;
  } | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [uberQuoteId, setUberQuoteId] = useState<string | null>(null);
  const [uberQuoteExpiresAt, setUberQuoteExpiresAt] = useState<string | null>(
    null,
  );
  const [uberFeeCents, setUberFeeCents] = useState<number | null>(null);
  const [customerFeeCents, setCustomerFeeCents] = useState<number | null>(null);
  const [uberFee, setUberFee] = useState<number | null>(null);
  const [uberQuoteBusy, setUberQuoteBusy] = useState(false);
  const [uberDeliveryId, setUberDeliveryId] = useState<string | null>(null);
  const [uberTrackingUrl, setUberTrackingUrl] = useState<string | null>(null);
  const uberEnabled = canShowUberFreight(content);
  const ownEnabled = canShowOwnFreight(content);
  const [deliveryOption, setDeliveryOption] =
    useState<CheckoutDeliveryOption>(() =>
      uberEnabled ? "uber" : ownEnabled ? "own" : "uber",
    );

  useEffect(() => {
    if (uberEnabled && !ownEnabled) setDeliveryOption("uber");
    else if (ownEnabled && !uberEnabled) setDeliveryOption("own");
  }, [uberEnabled, ownEnabled]);

  const [svc, setSvc] = useState(content.servicos[0]?.titulo || "");
  const [day, setDay] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [slot, setSlot] = useState("09:00");

  useEffect(() => {
    if (!categoryTabs.includes(category) && categoryTabs.length) {
      setCategory(categoryTabs[0]);
    }
  }, [category, categoryTabs]);

  useEffect(() => {
    setSplitCheckout(null);
  }, [fulfillment, cart, payMethod]);

  useEffect(() => {
    const el = heroVideoRef.current;
    if (!el || !useHeroVideo) return;
    if (heroPlaying) {
      void el.play().catch(() => setHeroPlaying(false));
    } else {
      el.pause();
    }
  }, [heroPlaying, useHeroVideo, heroVideoUrl]);

  const matchQuery = (item: CatalogoProduto) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      item.nome.toLowerCase().includes(q) ||
      item.descricao.toLowerCase().includes(q)
    );
  };

  const highlights = useMemo(
    () =>
      catalog
        .filter((c) => c.destaque || c.categoria === "Mais Pedidos")
        .filter(matchQuery)
        .slice(0, 8),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalog, query],
  );

  const groupedSections = useMemo(() => {
    const tabs =
      categoryTabs.length > 0
        ? categoryTabs
        : Array.from(new Set(catalog.map((c) => c.categoria || "Geral")));
    const visible =
      category && tabs.includes(category) ? [category] : tabs;
    return visible
      .map((title) => ({
        title,
        items: catalog.filter(
          (item) => (item.categoria || "Geral") === title && matchQuery(item),
        ),
      }))
      .filter((s) => s.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, category, categoryTabs, query]);

  function linesFrom(source: CartLine[]) {
    return source
      .map((line) => {
        const baseId = line.id.split("__")[0] || line.id;
        const product = catalog.find((c) => c.id === baseId || c.id === line.id);
        if (!product && line.unitPrice == null) return null;
        const fallbackProduct: CatalogoProduto = product || {
          id: baseId,
          nome: line.label || "Item",
          descricao: "",
          preco: line.unitPrice || 0,
          categoria: "Geral",
          destaque: false,
        };
        const unit = line.unitPrice ?? fallbackProduct.preco;
        return {
          lineId: line.id,
          product: {
            ...fallbackProduct,
            nome: line.label || fallbackProduct.nome,
            preco: unit,
          },
          qty: line.qty,
          notes: line.notes,
          subtotal: unit * line.qty,
        };
      })
      .filter(Boolean) as {
      lineId: string;
      product: CatalogoProduto;
      qty: number;
      notes?: string;
      subtotal: number;
    }[];
  }

  const lines = linesFrom(cart);
  const interestLines = linesFrom(interest);
  const valorProdutos = lines.reduce((sum, l) => {
    const part = Number.isFinite(l.subtotal) ? l.subtotal : 0;
    return sum + (Number.isFinite(part) ? part : 0);
  }, 0);

  useEffect(() => {
    if (
      !uberEnabled ||
      fulfillment !== "delivery" ||
      deliveryOption !== "uber"
    ) {
      setUberFee(null);
      setUberQuoteId(null);
      setUberQuoteExpiresAt(null);
      setUberFeeCents(null);
      setCustomerFeeCents(null);
      return;
    }
    const addr = address.trim();
    if (addr.length < 8) {
      setUberFee(null);
      setUberQuoteId(null);
      setUberQuoteExpiresAt(null);
      setUberFeeCents(null);
      setCustomerFeeCents(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        setUberQuoteBusy(true);
        try {
          const res = await fetch("/api/uber-direct/quote", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              siteId: site.id,
              dropoffAddress: addr,
              orderProductsBrl: valorProdutos,
              demo: content.uber_direct_mode === "demo" ? "true" : undefined,
            }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            fee?: number;
            quote_id?: string;
            quote_expires_at?: string;
            uber_fee_cents?: number;
            customer_fee_cents?: number;
          };
          if (cancelled) return;
          if (data.ok && typeof data.fee === "number") {
            setUberFee(data.fee);
            setUberQuoteId(data.quote_id || null);
            setUberQuoteExpiresAt(data.quote_expires_at || null);
            setUberFeeCents(
              typeof data.uber_fee_cents === "number"
                ? data.uber_fee_cents
                : null,
            );
            setCustomerFeeCents(
              typeof data.customer_fee_cents === "number"
                ? data.customer_fee_cents
                : null,
            );
          }
        } catch {
          if (!cancelled) setUberFee(FRETE_FALLBACK_BRL);
        } finally {
          if (!cancelled) setUberQuoteBusy(false);
        }
      })();
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    address,
    uberEnabled,
    fulfillment,
    deliveryOption,
    site.id,
    content.uber_direct_mode,
    valorProdutos,
  ]);

  const freteGratisUnlocked = valorProdutos >= freeDeliveryMin;
  const ownFeeBrl = getOwnDeliveryFeeBrl(content);
  const ownEtaMinutes = getOwnDeliveryEstimatedMinutes(content);
  const valorFreteUber =
    uberEnabled &&
    deliveryOption === "uber" &&
    fulfillment === "delivery" &&
    valorProdutos > 0 &&
    !freteGratisUnlocked
      ? uberFee != null
        ? uberFee
        : FRETE_FALLBACK_BRL
      : 0;
  const valorFreteOwn =
    ownEnabled &&
    deliveryOption === "own" &&
    fulfillment === "delivery" &&
    valorProdutos > 0 &&
    !freteGratisUnlocked
      ? ownFeeBrl
      : 0;
  const valorFrete99 =
    !uberEnabled &&
    !ownEnabled &&
    fulfillment === "delivery" &&
    valorProdutos > 0 &&
    !freteGratisUnlocked
      ? FRETE_FALLBACK_BRL
      : 0;
  const valorFrete =
    valorFreteUber > 0
      ? valorFreteUber
      : valorFreteOwn > 0 || (ownEnabled && deliveryOption === "own")
        ? valorFreteOwn
        : valorFrete99;
  const total = Number(
    (
      (Number.isFinite(valorProdutos) ? valorProdutos : 0) +
      (Number.isFinite(valorFrete) ? valorFrete : 0)
    ).toFixed(2),
  );
  const cartCount = cart.reduce(
    (sum, l) => sum + (Number.isFinite(l.qty) ? l.qty : 0),
    0,
  );
  const hasSplitWallet = Boolean(content.asaas_wallet_id?.trim());
  const hasStripeConnect = Boolean(
    content.stripe_account_id?.trim() && content.stripe_connect_enabled,
  );

  const legacyPixPayload =
    content.chavePix && total > 0
      ? buildPixCopyPaste({
          pixKey: content.chavePix,
          merchantName: site.nome_empresa,
          merchantCity: cityToMerchantCity(site.cidade),
          amountBrl: total,
          txid: `VT${Date.now().toString(36)}`.slice(0, 25),
        })
      : "";
  const pixPayload = splitCheckout?.pixCopiaCola || legacyPixPayload;

  function pulseCart() {
    setCartPulse(true);
    window.setTimeout(() => setCartPulse(false), 600);
  }

  function bumpList(
    setter: Dispatch<SetStateAction<CartLine[]>>,
    id: string,
    qty = 1,
    itemNotes?: string,
    extras?: { unitPrice?: number; label?: string },
  ) {
    setter((prev) => {
      const found = prev.find((l) => l.id === id);
      if (found) {
        return prev.map((l) =>
          l.id === id
            ? {
                ...l,
                qty: l.qty + qty,
                notes: itemNotes?.trim() || l.notes,
                unitPrice: extras?.unitPrice ?? l.unitPrice,
                label: extras?.label ?? l.label,
              }
            : l,
        );
      }
      return [
        ...prev,
        {
          id,
          qty,
          notes: itemNotes?.trim() || undefined,
          unitPrice: extras?.unitPrice,
          label: extras?.label,
        },
      ];
    });
  }

  function openDetail(item: CatalogoProduto, index = 0) {
    setDetailItem(item);
    setDetailIndex(index);
  }

  function addFromModal(payload: {
    item: { id: string; nome: string; preco: number };
    qty: number;
    addons: CatalogAddon[];
    notes: string;
  }) {
    const addonTotal = payload.addons.reduce((s, a) => s + a.preco, 0);
    const unit = payload.item.preco + addonTotal;
    const addonLabel =
      payload.addons.length > 0
        ? ` (+ ${payload.addons.map((a) => a.nome).join(", ")})`
        : "";
    const lineId =
      payload.addons.length > 0
        ? `${payload.item.id}__${payload.addons
            .map((a) => a.id)
            .sort()
            .join("_")}`
        : payload.item.id;
    const extras = {
      unitPrice: unit,
      label: `${payload.item.nome}${addonLabel}`,
    };
    if (isCompleto) {
      bumpList(setCart, lineId, payload.qty, payload.notes, extras);
      pulseCart();
      if (isService) {
        setDrawerOpen(true);
      }
    } else {
      bumpList(setInterest, lineId, payload.qty, payload.notes, extras);
    }
  }

  function setQty(
    setter: Dispatch<SetStateAction<CartLine[]>>,
    id: string,
    qty: number,
  ) {
    setter((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, qty } : l))
        .filter((l) => l.qty > 0),
    );
  }

  function copyPix() {
    if (!pixPayload) return;
    void navigator.clipboard.writeText(pixPayload);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function startStripeConnectCheckout() {
    if (lines.length === 0 || splitBusy || !hasStripeConnect) return;
    setSplitBusy(true);
    setPaidBanner(null);
    try {
      const res = await fetch("/api/checkout/loja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          empresa: site.nome_empresa,
          whatsapp: site.whatsapp,
          stripeAccountId: content.stripe_account_id,
          fulfillment,
          customerName,
          address,
          notes,
          valorProdutos,
          valorFrete99: valorFrete,
          valorFreteUber: valorFreteUber > 0 ? valorFreteUber : undefined,
          delivery_option:
            fulfillment === "delivery"
              ? deliveryOption === "uber" && uberEnabled
                ? "uber"
                : ownEnabled
                  ? "own"
                  : undefined
              : undefined,
          uberQuoteId:
            deliveryOption === "uber" ? uberQuoteId || undefined : undefined,
          quote_id:
            deliveryOption === "uber" ? uberQuoteId || undefined : undefined,
          quote_expires_at:
            deliveryOption === "uber"
              ? uberQuoteExpiresAt || undefined
              : undefined,
          uber_fee_cents:
            deliveryOption === "uber" ? uberFeeCents ?? undefined : undefined,
          customer_fee_cents:
            deliveryOption === "uber"
              ? customerFeeCents ?? undefined
              : undefined,
          buyer: {
            name: customerName,
            phone: site.whatsapp,
          },
          cart: lines.map((l) => ({
            product: l.product,
            qty: l.qty,
            subtotal: l.subtotal,
            notes: l.notes,
          })),
        }),
      });
      const data = (await res.json()) as {
        orderId?: string;
        url?: string | null;
        sessionId?: string;
        simulated?: boolean;
        error?: string;
        message?: string;
        whatsappFallback?: boolean;
      };
      if (res.status === 409 || data.whatsappFallback) {
        throw new Error(
          data.message ||
            "Recebimento online ainda não está pronto. Envie o pedido pelo WhatsApp.",
        );
      }
      if (!res.ok) {
        throw new Error(
          data.error || data.message || "Falha ao abrir a tela de pagamento",
        );
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      if (data.simulated) {
        window.alert(
          "Pagamento em simulação (ambiente de teste). Use WhatsApp em produção.",
        );
        return;
      }
      throw new Error("Não foi possível abrir a tela de pagamento.");
    } catch (err) {
      console.error(err);
      window.alert(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir a tela de pagamento.",
      );
    } finally {
      setSplitBusy(false);
    }
  }

  async function startSplitCheckout() {
    if (lines.length === 0 || splitBusy || !hasSplitWallet) return;
    setSplitBusy(true);
    setPaidBanner(null);
    try {
      const res = await fetch("/api/checkout/asaas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          empresa: site.nome_empresa,
          whatsapp: site.whatsapp,
          lojistaWalletId: content.asaas_wallet_id,
          fulfillment,
          customerName,
          address,
          notes,
          valorProdutos,
          valorFrete99: valorFrete,
          valorFreteUber: valorFreteUber > 0 ? valorFreteUber : undefined,
          buyer: {
            name: customerName,
            phone: site.whatsapp,
          },
          cart: lines.map((l) => ({
            product: l.product,
            qty: l.qty,
            subtotal: l.subtotal,
            notes: l.notes,
          })),
        }),
      });
      const data = (await res.json()) as {
        orderId?: string;
        pixCopiaCola?: string;
        qrCodeImage?: string;
        valorProdutos?: number;
        valorFrete99?: number;
        total?: number;
        simulated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.orderId || !data.pixCopiaCola) {
        throw new Error(data.error || "Falha ao gerar o Pix");
      }
      setSplitCheckout({
        orderId: data.orderId,
        pixCopiaCola: data.pixCopiaCola,
        qrCodeImage: data.qrCodeImage || data.pixCopiaCola,
        valorProdutos: data.valorProdutos ?? valorProdutos,
        valorFrete99: data.valorFrete99 ?? valorFrete,
        total: data.total ?? total,
        simulated: Boolean(data.simulated),
      });
    } catch (err) {
      console.error(err);
      setSplitCheckout(null);
      window.alert(
        err instanceof Error
          ? err.message
          : "Não foi possível gerar o Pix split.",
      );
    } finally {
      setSplitBusy(false);
    }
  }

  async function simulatePaymentApproved() {
    if (!splitCheckout?.orderId || confirming) return;
    setConfirming(true);
    try {
      const res = await fetch("/api/orders/confirm-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: splitCheckout.orderId,
          simulate: true,
        }),
      });
      const data = (await res.json()) as {
        confirmed?: boolean;
        ticketMessage?: string;
        order?: { id: string; ticketMessage: string; status: string };
        error?: string;
      };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Falha ao simular pagamento");
      }
      const ticket = data.ticketMessage || data.order.ticketMessage;
      setPaidBanner({ orderId: data.order.id, ticketMessage: ticket });
      window.open(waLink(site.whatsapp, ticket), "_blank", "noopener,noreferrer");
      setCart([]);
      setSplitCheckout(null);
      setDrawerOpen(false);
    } catch (err) {
      console.error(err);
      window.alert(
        err instanceof Error ? err.message : "Não foi possível simular.",
      );
    } finally {
      setConfirming(false);
    }
  }

  async function confirmOrder() {
    if (lines.length === 0 || confirming) return;
    // Stripe Connect Destination Charges (100% merchant) for card/pix when linked
    if (
      hasStripeConnect &&
      (payMethod === "card" || payMethod === "pix" || payMethod === "link")
    ) {
      await startStripeConnectCheckout();
      return;
    }
    // Legacy Asaas Pix + wallet → split checkout first (QR), then simulate/webhook
    if (payMethod === "pix" && hasSplitWallet) {
      if (!splitCheckout) {
        await startSplitCheckout();
        return;
      }
      await simulatePaymentApproved();
      return;
    }
    setConfirming(true);
    setPaidBanner(null);
    try {
      const res = await fetch("/api/orders/confirm-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          empresa: site.nome_empresa,
          whatsapp: site.whatsapp,
          payMethod,
          fulfillment,
          customerName,
          address,
          notes,
          total,
          valorProdutos,
          valorFrete99: valorFrete,
          valorFreteUber: valorFreteUber > 0 ? valorFreteUber : undefined,
          delivery_option:
            fulfillment === "delivery"
              ? deliveryOption === "uber" && uberEnabled
                ? "uber"
                : ownEnabled
                  ? "own"
                  : undefined
              : undefined,
          quote_id:
            deliveryOption === "uber" ? uberQuoteId || undefined : undefined,
          quote_expires_at:
            deliveryOption === "uber"
              ? uberQuoteExpiresAt || undefined
              : undefined,
          uber_fee_cents:
            deliveryOption === "uber" ? uberFeeCents ?? undefined : undefined,
          customer_fee_cents:
            deliveryOption === "uber"
              ? customerFeeCents ?? undefined
              : undefined,
          pixPayload: payMethod === "pix" ? pixPayload : undefined,
          lines: lines.map((l) => ({
            product: l.product,
            qty: l.qty,
            subtotal: l.subtotal,
            notes: l.notes,
          })),
        }),
      });
      const data = (await res.json()) as {
        confirmed?: boolean;
        ticketMessage?: string;
        order?: { id: string; ticketMessage: string; status: string };
        error?: string;
        uberDispatch?: {
          delivery?: {
            ok?: boolean;
            delivery_id?: string;
            tracking_url?: string;
          };
        };
      };
      if (!res.ok || !data.order) {
        throw new Error(
          data.error ||
            "Não foi possível confirmar o pagamento. Tente de novo.",
        );
      }
      const ticket = data.ticketMessage || data.order.ticketMessage;
      if (data.confirmed || data.order.status === "paid") {
        setPaidBanner({ orderId: data.order.id, ticketMessage: ticket });
        const deliveryId = data.uberDispatch?.delivery?.delivery_id;
        if (deliveryId) setUberDeliveryId(deliveryId);
        const track = data.uberDispatch?.delivery?.tracking_url;
        if (track) setUberTrackingUrl(track);
      }
      window.open(waLink(site.whatsapp, ticket), "_blank", "noopener,noreferrer");
      setCart([]);
      setDrawerOpen(false);
    } catch (err) {
      console.error(err);
      const itemsText = lines
        .map((l) => {
          const note = l.notes ? ` (${l.notes})` : "";
          return `• ${l.qty}x ${l.product.nome}${note} — ${formatBRL(l.subtotal)}`;
        })
        .join("\n");
      const fulfillmentLabel =
        fulfillment === "delivery" ? "Entrega" : "Retirada";
      const payLabel =
        payMethod === "pix"
          ? "Pix Instantâneo"
          : payMethod === "card"
            ? "Cartão"
            : payMethod === "on_delivery"
              ? "Pagar na entrega/retirada"
              : "Link de pagamento";
      let msg = `*Novo pedido — ${site.nome_empresa}*\n\n${itemsText}\n\n*Total:* ${formatBRL(total)}\n*Modalidade:* ${fulfillmentLabel}\n*Pagamento:* ${payLabel}\n*Cliente:* ${customerName || "—"}\n`;
      if (fulfillment === "delivery") msg += `*Endereço:* ${address || "—"}\n`;
      if (notes.trim()) msg += `*Obs.:* ${notes.trim()}\n`;
      window.open(waLink(site.whatsapp, msg), "_blank", "noopener,noreferrer");
    } finally {
      setConfirming(false);
    }
  }

  function confirmSchedule() {
    const msg = `*Agendamento — ${site.nome_empresa}*\n\nServiço: ${svc}\nData: ${day}\nHorário: ${slot}\nCliente: ${customerName || "—"}\nObs.: ${notes || "—"}`;
    window.open(waLink(site.whatsapp, msg), "_blank", "noopener,noreferrer");
  }

  function updateProduct(id: string, patch: Partial<CatalogoProduto>) {
    if (!onContentChange) return;
    onContentChange({
      ...content,
      catalogo: content.catalogo.map((c) =>
        c.id === id ? { ...c, ...patch } : c,
      ),
    });
  }

  if (!lojaOn && !scheduleOn) return null;

  const etaMinutes = 35;
  const rating = "4.9";

  return (
    <section
      className="relative z-30 pb-28"
      style={
        {
          color: theme.text,
          ...nicheThemeCssVars(nicheTheme),
        } as CSSProperties
      }
    >
      {paidBanner && (
        <div className="border-b border-emerald-500/30 bg-emerald-50">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm font-semibold text-emerald-800">
              Pagamento confirmado · Pedido #
              {paidBanner.orderId.slice(0, 8).toUpperCase()}
            </p>
            <button
              type="button"
              onClick={() =>
                window.open(
                  waLink(site.whatsapp, paidBanner.ticketMessage),
                  "_blank",
                  "noopener,noreferrer",
                )
              }
              className="rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              Abrir no WhatsApp
            </button>
          </div>
        </div>
      )}

      {lojaOn && (
        <div className="mx-auto max-w-3xl">
          {/* Banner + logo card */}
          <div className="relative">
            <div
              className="relative h-44 w-full overflow-hidden sm:h-56"
              style={{
                background: `linear-gradient(135deg, ${primary} 0%, ${secondary} 100%)`,
              }}
            >
              {useHeroVideo ? (
                <video
                  ref={heroVideoRef}
                  key={heroVideoUrl}
                  className="size-full object-cover"
                  src={heroVideoUrl}
                  autoPlay
                  muted
                  loop
                  playsInline
                  poster={banner || undefined}
                  onError={() => setHeroVideoFailed(true)}
                />
              ) : banner ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={banner}
                  alt=""
                  className="size-full scale-105 object-cover opacity-90 motion-safe:animate-[previa-kenburns_22s_ease-in-out_infinite_alternate]"
                />
              ) : (
                <div
                  aria-hidden
                  className={`size-full ${nicheTheme.heroFallbackClass}`}
                />
              )}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent"
              />
              {useHeroVideo ? (
                <button
                  type="button"
                  onClick={() => setHeroPlaying((p) => !p)}
                  aria-label={heroPlaying ? "Pausar banner" : "Reproduzir banner"}
                  className="absolute bottom-3 right-3 z-10 inline-flex size-9 items-center justify-center rounded-full border border-white/35 bg-black/45 text-white backdrop-blur-md"
                >
                  {heroPlaying ? (
                    <Pause className="size-3.5" strokeWidth={2.25} />
                  ) : (
                    <Play className="size-3.5" strokeWidth={2.25} />
                  )}
                </button>
              ) : null}
            </div>
            <div className="relative z-10 -mt-10 px-4 sm:px-5">
              <div
                className="rounded-2xl border bg-white p-4 shadow-sm"
                style={{ borderColor: theme.cardBorder }}
              >
                <div className="flex gap-3">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logo}
                      alt=""
                      className="size-16 shrink-0 rounded-2xl object-cover shadow-sm ring-1 ring-black/5"
                    />
                  ) : (
                    <MediaPlaceholder
                      primary={primary}
                      secondary={secondary}
                      initials={site.nome_empresa}
                      variant="logo"
                      className="size-16 shrink-0 rounded-2xl"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
                      {site.nome_empresa}
                    </h1>
                    <p className="truncate text-xs text-slate-500">
                      {site.cidade} · {content.horarioFuncionamento}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                      {isService ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                            <span className="relative flex size-1.5">
                              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                            </span>
                            Atendimento · {SERVICE_BOOKING_COPY.infoAtendimento}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
                            <Clock3 className="size-3" />
                            Duração · {SERVICE_BOOKING_COPY.infoDuracao}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                            Pagamento · {SERVICE_BOOKING_COPY.infoPagamento}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                            <span className="relative flex size-1.5">
                              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                            </span>
                            Aberto agora
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
                            <Star className="size-3 fill-amber-500 text-amber-500" />
                            {rating}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                            <Clock3 className="size-3" />
                            {etaMinutes}–{etaMinutes + 15} min
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {ownerMode && isCompleto && (
                  <label className="mt-3 block text-xs font-semibold text-slate-600">
                    Chave Pix
                    <input
                      value={content.chavePix}
                      onChange={(e) =>
                        onContentChange?.({
                          ...content,
                          chavePix: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Sticky search + category tabs */}
          <div
            className="sticky top-0 z-30 mt-4 border-b bg-white/95 px-4 pb-3 pt-2 backdrop-blur sm:px-5"
            style={{ borderColor: theme.cardBorder }}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isService
                    ? SERVICE_BOOKING_COPY.searchPlaceholder
                    : "Buscar no cardápio…"
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-slate-300 focus:bg-white"
              />
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {categoryTabs.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCategory(c);
                    document
                      .getElementById(`cat-${encodeURIComponent(c)}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    category === c
                      ? ""
                      : "border border-slate-200 bg-white text-slate-700"
                  }`}
                  style={category === c ? { background: primary, color: onPrimary } : undefined}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-8 px-4 py-5 sm:px-5">
            {/* Mais Pedidos */}
            {highlights.length > 0 && (
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    {isService ? "Mais agendados" : "Mais Pedidos"}
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Destaques
                  </span>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {highlights.map((item, index) => (
                    <button
                      key={`hl-${item.id}`}
                      type="button"
                      onClick={() => openDetail(item, index)}
                      className="relative w-40 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm"
                    >
                      <div className="relative">
                        {item.imagemUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imagemUrl}
                            alt=""
                            className="aspect-[4/3] w-full object-cover"
                          />
                        ) : (
                          <MediaPlaceholder
                            primary={primary}
                            secondary={secondary}
                            variant="product"
                            label={item.nome}
                            className="aspect-[4/3] w-full"
                          />
                        )}
                        <ProductBadgePill
                          destaque={item.destaque}
                          badge={item.badge}
                          index={index}
                          categoria={item.categoria}
                        />
                      </div>
                      <div className="p-2.5">
                        <p className="line-clamp-2 text-xs font-semibold text-slate-900">
                          {item.nome}
                        </p>
                        <p
                          className="mt-1 text-sm font-bold"
                          style={{ color: primary }}
                        >
                          {formatBRL(item.preco)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Category lists */}
            {groupedSections.map((section) => (
              <section
                key={section.title}
                id={`cat-${encodeURIComponent(section.title)}`}
              >
                <h2 className="mb-3 text-base font-bold text-slate-900">
                  {section.title}
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {section.items.map((item, index) => (
                    <ScrollReveal
                      key={item.id}
                      as="article"
                      delayMs={Math.min(index, 6) * 40}
                      className="relative flex gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => openDetail(item, index)}
                      >
                        {ownerMode ? (
                          <input
                            value={item.nome}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              updateProduct(item.id, { nome: e.target.value })
                            }
                            className="mb-1 w-full rounded-lg border border-slate-200 px-2 py-1 text-sm font-semibold"
                          />
                        ) : (
                          <h3 className="text-sm font-semibold text-slate-900">
                            {item.nome}
                          </h3>
                        )}
                        {ownerMode ? (
                          <textarea
                            value={item.descricao}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              updateProduct(item.id, {
                                descricao: e.target.value,
                              })
                            }
                            className="mt-1 min-h-[48px] w-full rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600"
                          />
                        ) : (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                            {item.descricao}
                          </p>
                        )}
                        {ownerMode ? (
                          <input
                            type="number"
                            step="0.01"
                            value={item.preco}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              updateProduct(item.id, {
                                preco: Number.parseFloat(e.target.value) || 0,
                              })
                            }
                            className="mt-2 w-24 rounded-lg border border-slate-200 px-2 py-1 text-sm font-bold"
                            style={{ color: primary }}
                          />
                        ) : (
                          <p
                            className="mt-2 text-sm font-bold"
                            style={{ color: primary }}
                          >
                            {formatBRL(item.preco)}
                          </p>
                        )}
                      </button>
                      <div className="relative shrink-0">
                        {item.imagemUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imagemUrl}
                            alt=""
                            className="size-24 rounded-xl object-cover sm:size-28"
                          />
                        ) : (
                          <MediaPlaceholder
                            primary={primary}
                            secondary={secondary}
                            variant="product"
                            label={item.nome}
                            className="size-24 rounded-xl sm:size-28"
                          />
                        )}
                        <ProductBadgePill
                          destaque={item.destaque}
                          badge={item.badge}
                          index={index}
                          categoria={item.categoria}
                          className="!left-1 !top-1 scale-90"
                        />
                        <button
                          type="button"
                          aria-label={
                            isService
                              ? `${SERVICE_BOOKING_COPY.ctaAgendar} ${item.nome}`
                              : `Adicionar ${item.nome}`
                          }
                          onClick={() => openDetail(item, index)}
                          className="absolute -bottom-2 -right-2 inline-flex size-9 items-center justify-center rounded-full shadow-md"
                          style={{ background: primary, color: onPrimary }}
                        >
                          {isService ? (
                            <CalendarDays className="size-4" strokeWidth={2.5} />
                          ) : (
                            <Plus className="size-4" strokeWidth={2.5} />
                          )}
                        </button>
                      </div>
                    </ScrollReveal>
                  ))}
                </div>
              </section>
            ))}

            {groupedSections.length === 0 && (
              <p className="text-sm text-slate-500">
                Nenhum item encontrado. Tente outra busca.
              </p>
            )}

            {!isCompleto && interestLines.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-2 text-sm font-semibold text-slate-800">
                  Lista de interesse · {interestLines.length}
                </p>
                <ul className="mb-3 space-y-1 text-sm text-slate-700">
                  {interestLines.map((l) => (
                    <li key={l.product.id}>
                      {l.qty}x {l.product.nome} — {formatBRL(l.subtotal)}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    const itemsText = interestLines
                      .map(
                        (l) =>
                          `• ${l.qty}x ${l.product.nome} — ${formatBRL(l.subtotal)}`,
                      )
                      .join("\n");
                    const msg = `*Lista de interesse — ${site.nome_empresa}*\n\n${itemsText}`;
                    window.open(
                      waLink(site.whatsapp, msg),
                      "_blank",
                      "noopener,noreferrer",
                    );
                  }}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold"
                  style={{ background: primary, color: onPrimary }}
                >
                  <Heart className="size-3.5" />
                  Enviar no WhatsApp
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {scheduleOn && (
        <div className="border-t border-slate-100 bg-slate-50">
          <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
            <div className="mb-6 flex items-center gap-2">
              <CalendarDays className="size-5" style={{ color: primary }} />
              <h2 className="text-2xl font-semibold text-slate-900">
                Agendamento online
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">
                Serviço
                <select
                  value={svc}
                  onChange={(e) => setSvc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal"
                >
                  {content.servicos.map((s) => (
                    <option key={s.titulo} value={s.titulo}>
                      {s.titulo}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Dia
                <input
                  type="date"
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Horário
                <select
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal"
                >
                  {["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"].map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Seu nome
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={confirmSchedule}
              className="mt-5 rounded-full px-5 py-3 text-sm font-bold"
              style={{ background: primary, color: onPrimary }}
            >
              Confirmar no WhatsApp
            </button>
          </div>
        </div>
      )}

      <ProductDetailModal
        item={
          detailItem
            ? {
                id: detailItem.id,
                nome: detailItem.nome,
                descricao: detailItem.descricao,
                preco: detailItem.preco,
                photoUrl: detailItem.photoUrl || detailItem.imagemUrl,
                imagemUrl: detailItem.imagemUrl,
                destaque: detailItem.destaque,
                badge: detailItem.badge,
                categoria: detailItem.categoria,
                adicionais: detailItem.adicionais,
              }
            : null
        }
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        index={detailIndex}
        nicho={content.nicho}
        accent={primary}
        onAdd={addFromModal}
        addLabel={isService ? SERVICE_BOOKING_COPY.ctaAgendar : undefined}
      />

      <LiveOrderToast
        items={catalog}
        cidade={site.cidade}
        accent={primary}
        enabled={lojaOn && !isService}
      />

      <AppointmentBookingModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        services={lines.map((l) => ({
          id: l.lineId,
          nome: l.product.nome,
          qty: l.qty,
          preco: l.product.preco,
        }))}
        empresa={site.nome_empresa}
        ownerWhatsapp={site.whatsapp}
        siteId={site.id}
        accent={primary}
        onPrimary={onPrimary}
        demoMode={false}
      />

      {/* Mobile fixed bag / agenda bar */}
      {isCompleto && lojaOn && cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:px-6">
          <div className="mx-auto max-w-3xl space-y-2">
            {!isService ? (
              <FreeDeliveryProgress
                cartTotal={valorProdutos}
                threshold={freeDeliveryMin}
                accent={primary}
              />
            ) : null}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm font-bold shadow-lg ${cartPulseClass(cartPulse)}`}
              style={{ background: primary, color: onPrimary }}
            >
              <span className="inline-flex items-center gap-2">
                {isService ? (
                  <CalendarDays className="size-4" />
                ) : (
                  <ShoppingBag className="size-4" />
                )}
                {isService
                  ? `${SERVICE_BOOKING_COPY.bagLabel} · ${cartCount}`
                  : `Ver sacola · ${cartCount} ${
                      cartCount === 1 ? "item" : "itens"
                    }`}
              </span>
              <span>{formatBRL(total)}</span>
            </button>
          </div>
        </div>
      )}

      {/* Checkout / agenda drawer */}
      {isCompleto && lojaOn && drawerOpen && (
        <div
          className="fixed inset-0 z-[75] flex justify-end bg-black/45"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col bg-white text-[#1D1D1F] shadow-[0_8px_40px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-black/5 px-4 py-4">
              <h3 className="text-base font-semibold tracking-tight">
                {isService
                  ? SERVICE_BOOKING_COPY.bagLabel
                  : "Sua sacola"}
              </h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full bg-[#F5F5F7] p-2 transition hover:bg-[#E8E8ED]"
                aria-label="Fechar"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {lines.length === 0 && (
                <p className="text-sm text-slate-500">
                  {isService
                    ? SERVICE_BOOKING_COPY.bagEmpty
                    : "Sua sacola está vazia. Adicione itens do cardápio."}
                </p>
              )}
              {lines.map((l) => (
                <div
                  key={l.lineId}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{l.product.nome}</p>
                    <p className="text-xs text-slate-500">
                      {formatBRL(l.product.preco)}
                    </p>
                    {l.notes && (
                      <p className="mt-1 text-[11px] text-slate-400">
                        Obs.: {l.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="rounded-full border p-1"
                      onClick={() => setQty(setCart, l.lineId, l.qty - 1)}
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-5 text-center text-sm font-semibold">
                      {l.qty}
                    </span>
                    <button
                      type="button"
                      className="rounded-full border p-1"
                      onClick={() => setQty(setCart, l.lineId, l.qty + 1)}
                    >
                      <Plus className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      className="rounded-full border p-1 text-red-500"
                      onClick={() => setQty(setCart, l.lineId, 0)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {lines.length > 0 && !isService ? (
                <FreeDeliveryProgress
                  cartTotal={valorProdutos}
                  threshold={freeDeliveryMin}
                  accent={primary}
                  className="pt-1"
                />
              ) : null}

              {isService ? (
                <div className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-600">
                  <p>
                    Atendimento · {SERVICE_BOOKING_COPY.infoAtendimento}
                  </p>
                  <p>Duração média · {SERVICE_BOOKING_COPY.infoDuracao}</p>
                  <p>Pagamento · {SERVICE_BOOKING_COPY.infoPagamento}</p>
                  <p className="font-medium text-slate-500">
                    {SERVICE_BOOKING_COPY.fulfillmentLocal}
                  </p>
                </div>
              ) : (
                <div className="grid gap-2 pt-2">
                  <div className="inline-flex rounded-full border border-slate-200 p-1">
                    {(["delivery", "pickup"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFulfillment(mode)}
                        className={`flex-1 rounded-full px-3 py-1.5 text-xs font-semibold ${
                          fulfillment === mode
                            ? "bg-slate-900 text-white"
                            : "text-slate-600"
                        }`}
                      >
                        {mode === "delivery" ? "Entrega" : "Retirada"}
                      </button>
                    ))}
                  </div>
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Seu nome"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  {fulfillment === "delivery" && (
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Endereço completo"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  )}
                  {fulfillment === "delivery" &&
                    (uberEnabled || ownEnabled) && (
                      <div className="grid gap-2">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                          Opção de entrega
                        </p>
                        <div
                          className={`grid gap-2 ${
                            uberEnabled && ownEnabled
                              ? "grid-cols-1 sm:grid-cols-2"
                              : "grid-cols-1"
                          }`}
                        >
                          {ownEnabled ? (
                            <button
                              type="button"
                              onClick={() => setDeliveryOption("own")}
                              aria-pressed={deliveryOption === "own"}
                              className={`apple-select-card rounded-2xl border px-3 py-3 text-left transition-all duration-200 ${
                                deliveryOption === "own"
                                  ? "is-selected border-[#0071E3] bg-white shadow-[0_0_0_1px_#0071E3]"
                                  : "border-black/5 bg-[#F5F5F7]"
                              }`}
                            >
                              <p className="text-xs font-semibold text-[#1D1D1F]">
                                Entrega da loja
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#6E6E73]">
                                {ownFeeBrl > 0
                                  ? formatBRL(ownFeeBrl)
                                  : "Grátis"}{" "}
                                · ~{ownEtaMinutes} min
                              </p>
                            </button>
                          ) : null}
                          {uberEnabled ? (
                            <button
                              type="button"
                              onClick={() => setDeliveryOption("uber")}
                              aria-pressed={deliveryOption === "uber"}
                              className={`apple-select-card rounded-2xl border px-3 py-3 text-left transition-all duration-200 ${
                                deliveryOption === "uber"
                                  ? "is-selected border-[#0071E3] bg-white shadow-[0_0_0_1px_#0071E3]"
                                  : "border-black/5 bg-[#F5F5F7]"
                              }`}
                            >
                              <p className="text-xs font-semibold text-[#1D1D1F]">
                                Entrega Automática via Uber
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#6E6E73]">
                                {uberQuoteBusy
                                  ? "Calculando…"
                                  : valorFreteUber > 0
                                    ? formatBRL(valorFreteUber)
                                    : address.trim().length < 8
                                      ? "Informe o endereço"
                                      : formatBRL(FRETE_FALLBACK_BRL)}{" "}
                                · sob demanda
                              </p>
                            </button>
                          ) : null}
                        </div>
                      </div>
                    )}
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Observações do pedido"
                    className="min-h-[70px] rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />

                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                    Pagamento
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["pix", "Pix Instantâneo"],
                        ["card", "Cartão"],
                        ["on_delivery", "Na entrega"],
                        ["link", "Link"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPayMethod(id)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                          payMethod === id
                            ? "border-transparent"
                            : "border-slate-200"
                        }`}
                        style={
                          payMethod === id
                            ? { background: primary, color: onPrimary }
                            : undefined
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {payMethod === "pix" && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                      {hasSplitWallet ? (
                        !splitCheckout ? (
                          <p className="text-xs text-slate-600">
                            Ao finalizar o pedido: você recebe o valor dos
                            produtos (− R$ 1,99 da taxa Pix); o frete
                            {valorFrete > 0
                              ? ` ${formatBRL(valorFrete)}`
                              : ""}{" "}
                            + R$ 1,99 fica com a plataforma. Comissão MyStore:
                            0%.
                          </p>
                        ) : (
                          <>
                            {splitCheckout.simulated && (
                              <p className="mb-2 text-[11px] font-semibold text-amber-700">
                                Pix em simulação (ambiente de teste)
                              </p>
                            )}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={
                                splitCheckout.qrCodeImage.startsWith("data:")
                                  ? splitCheckout.qrCodeImage
                                  : `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(splitCheckout.pixCopiaCola)}`
                              }
                              alt="QR Code Pix"
                              className="mx-auto size-44 rounded-xl bg-white p-2"
                            />
                            <p className="mt-2 break-all rounded-lg bg-white p-2 font-mono text-[10px] leading-relaxed text-slate-600">
                              {splitCheckout.pixCopiaCola}
                            </p>
                            <button
                              type="button"
                              onClick={copyPix}
                              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                            >
                              {copied ? (
                                <>
                                  <Check className="size-3.5 text-emerald-600" />
                                  Copiado
                                </>
                              ) : (
                                <>
                                  <Copy className="size-3.5" />
                                  Copiar código Pix
                                </>
                              )}
                            </button>
                          </>
                        )
                      ) : !content.chavePix ? (
                        <p className="text-xs text-amber-700">
                          Defina a chave Pix ou crie a carteira split Asaas na
                          edição do dono / painel.
                        </p>
                      ) : total <= 0 ? (
                        <p className="text-xs text-slate-500">
                          Adicione itens para gerar o Pix.
                        </p>
                      ) : (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(pixPayload)}`}
                            alt="QR Code Pix"
                            className="mx-auto size-44 rounded-xl bg-white p-2"
                          />
                          <p className="mt-2 break-all rounded-lg bg-white p-2 font-mono text-[10px] leading-relaxed text-slate-600">
                            {pixPayload}
                          </p>
                          <button
                            type="button"
                            onClick={copyPix}
                            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                          >
                            {copied ? (
                              <>
                                <Check className="size-3.5 text-emerald-600" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="size-3.5" />
                                Copiar código Pix
                              </>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 p-4">
              <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                <span>{isService ? "Serviços" : "Produtos"}</span>
                <span>{formatBRL(valorProdutos)}</span>
              </div>
              {!isService &&
                fulfillment === "delivery" &&
                (valorFrete > 0 ||
                  (deliveryOption === "own" && ownEnabled)) && (
                <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {deliveryOption === "uber" && uberEnabled
                      ? uberQuoteBusy
                        ? "Cálculo Automático…"
                        : "Entrega Automática via Uber"
                      : deliveryOption === "own" && ownEnabled
                        ? `Entrega da loja (~${ownEtaMinutes} min)`
                        : "Frete 99"}
                  </span>
                  <span>
                    {valorFrete > 0 ? formatBRL(valorFrete) : "Grátis"}
                  </span>
                </div>
              )}
              {!isService &&
                uberEnabled &&
                deliveryOption === "uber" &&
                content.uber_direct_mode === "demo" &&
                fulfillment === "delivery" && (
                  <p className="mb-2 text-[10px] leading-snug text-slate-400">
                    {UBER_DEMO_NOTICE}
                  </p>
                )}
              {uberDeliveryId ? (
                <div className="mb-3">
                  <UberDirectTracking
                    deliveryId={uberDeliveryId}
                    siteId={site.id}
                    demo={content.uber_direct_mode === "demo"}
                    trackingUrl={uberTrackingUrl}
                    mode={
                      deliveryOption === "own" && ownEnabled ? "own" : "uber"
                    }
                  />
                </div>
              ) : null}
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">
                  {isService ? "Valor estimado" : "Total"}
                </span>
                <span className="text-lg font-bold">{formatBRL(total)}</span>
              </div>
              {isService ? (
                <button
                  type="button"
                  disabled={lines.length === 0}
                  onClick={() => {
                    setDrawerOpen(false);
                    setBookingOpen(true);
                  }}
                  className="w-full rounded-2xl px-4 py-3 text-sm font-bold disabled:opacity-50"
                  style={{ background: primary, color: onPrimary }}
                >
                  {SERVICE_BOOKING_COPY.ctaAgendar}
                </button>
              ) : payMethod === "pix" && hasSplitWallet && !splitCheckout ? (
                <button
                  type="button"
                  disabled={lines.length === 0 || splitBusy}
                  onClick={() => void startSplitCheckout()}
                  className="w-full rounded-2xl px-4 py-3 text-sm font-bold disabled:opacity-50"
                  style={{ background: primary, color: onPrimary }}
                >
                  {splitBusy ? "Gerando Pix…" : "Gerar Pix para pagar"}
                </button>
              ) : payMethod === "pix" && hasSplitWallet && splitCheckout ? (
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => void simulatePaymentApproved()}
                  className="w-full rounded-2xl border border-emerald-600 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900 disabled:opacity-50"
                >
                  {confirming
                    ? "Confirmando…"
                    : "Simular Pagamento Aprovado"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={lines.length === 0 || confirming}
                  onClick={() => void confirmOrder()}
                  className="w-full rounded-2xl px-4 py-3 text-sm font-bold disabled:opacity-50"
                  style={{ background: primary, color: onPrimary }}
                >
                  {confirming
                    ? "Confirmando pagamento…"
                    : "Confirmar pagamento e pedir"}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
