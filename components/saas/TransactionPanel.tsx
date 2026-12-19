"use client";

import {
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Heart,
  MessageCircle,
  Minus,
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
  useState,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  PedidoAoVivoTracker,
  primePedidoAlerts,
  rememberPedido,
} from "@/components/loja/PedidoAoVivoTracker";
import { AppointmentBookingModal } from "@/components/saas/AppointmentBookingModal";
import {
  FreeDeliveryProgress,
  LiveOrderToast,
  ProductBadgePill,
  ProductDetailModal,
  ScrollReveal,
  StorefrontHero,
  cartPulseClass,
} from "@/components/saas/storefront";
import { resolveDemoNicheForPrevia } from "@/lib/saas/previa-demo-media";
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
  nicheThemeCssVars,
  type CatalogAddon,
} from "@/lib/saas/niche-themes";
import {
  complementLineId,
  complementsExtraTotal,
  formatComplementPlain,
  type SelectedComplement,
} from "@/lib/saas/complementos";
import { ComplementosEscolhidos } from "@/components/saas/ComplementosEscolhidos";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";
import {
  couponDiscountBrl,
  findActiveCoupon,
  parseNeighborhoodFees,
  parseStoreCoupons,
  resolveOwnDeliveryFeeBrl,
} from "@/lib/saas/delivery-ops";
import { readSavedBanner } from "@/lib/saas/store-media";
import {
  formatOwnDeliveryEta,
  getOwnDeliveryFeeBrl,
  getOwnDeliveryFreeThresholdCents,
  getStorePickupAddress,
  isPickupEnabled,
  offersOwnDelivery,
  offersUberDelivery,
  type CheckoutDeliveryOption,
} from "@/lib/saas/flexible-delivery";
import { UBER_DEMO_NOTICE } from "@/lib/saas/uber-direct-constants";
import { UberDirectTracking } from "@/components/saas/UberDirectTracking";
import { waLink } from "@/components/saas/layouts/shared";
import { MediaPlaceholder } from "@/components/saas/layouts/placeholders";
import {
  trackStorefrontAddToCart,
  trackStorefrontPurchase,
} from "@/lib/saas/storefront-tracking";

const FRETE_FALLBACK_BRL = 12.9;

/** Uber Direct Em breve — only show if merchant still has legacy uber mode on. */
function canShowUberFreight(content: ConteudoSite): boolean {
  if (!offersUberDelivery(content) && !content.uber_direct_enabled) {
    return false;
  }
  if (content.delivery_mode === "own_delivery") return false;
  if (content.uber_direct_mode === "demo" && content.is_previa) return true;
  // Production Uber scopes pending — hide from live checkout
  return false;
}

function canShowOwnFreight(content: ConteudoSite): boolean {
  return offersOwnDelivery(content);
}

function canShowPickup(content: ConteudoSite): boolean {
  return isPickupEnabled(content);
}

type CartLine = {
  id: string;
  qty: number;
  notes?: string;
  unitPrice?: number;
  label?: string;
  complementos?: SelectedComplement[];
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
  const explicitHero = readSavedBanner(content, site);
  const banner =
    explicitHero ||
    site.imagens_urls?.[1] ||
    site.imagens_urls?.[0] ||
    undefined;
  const heroVideoUrl = explicitHero
    ? ""
    : String(content.hero_video_url || "").trim();
  const storeFreeThresholdBrl =
    getOwnDeliveryFreeThresholdCents(content) / 100;
  const freeDeliveryMin =
    storeFreeThresholdBrl > 0
      ? storeFreeThresholdBrl
      : freeDeliveryMinForNiche(content.nicho);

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
  const pickupOk = canShowPickup(content);
  const demoNiche = resolveDemoNicheForPrevia(
    content.nicho || site.estilo || site.nome_empresa,
  );
  const nicheLabel =
    demoNiche?.nicheLabel || nicheTheme.label || content.nicho || undefined;
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">(
    () => "delivery",
  );
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [bairro, setBairro] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [changeFor, setChangeFor] = useState("");
  const [notes, setNotes] = useState("");
  const [payMethod, setPayMethod] = useState<
    "pix" | "card" | "on_delivery" | "link"
  >("pix");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [splitBusy, setSplitBusy] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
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
  const [liveOrderId, setLiveOrderId] = useState<string | null>(null);
  const pedidoSlug = String(site.slug || "").trim() || site.id;
  const uberEnabled = canShowUberFreight(content);
  const ownEnabled = canShowOwnFreight(content);
  const storeAddress = getStorePickupAddress(content);
  const [deliveryOption, setDeliveryOption] =
    useState<CheckoutDeliveryOption>(() =>
      ownEnabled ? "own" : uberEnabled ? "uber" : "own",
    );

  useEffect(() => {
    if (ownEnabled) setDeliveryOption("own");
    else if (uberEnabled) setDeliveryOption("uber");
  }, [uberEnabled, ownEnabled]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("pedido") !== "sucesso") return;
    const orderId = String(params.get("order_id") || "").trim();
    const sessionId = String(params.get("session_id") || "").trim();
    if (!orderId || !sessionId || sessionId.includes("{")) return;
    rememberPedido(String(site.slug || "").trim() || site.id, orderId);
    setLiveOrderId(orderId);
    void fetch("/api/orders/confirm-stripe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, sessionId }),
    });
  }, []);

  useEffect(() => {
    if (!pickupOk && fulfillment === "pickup") setFulfillment("delivery");
  }, [pickupOk, fulfillment]);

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
          complementos: line.complementos,
          subtotal: unit * line.qty,
        };
      })
      .filter(Boolean) as {
      lineId: string;
      product: CatalogoProduto;
      qty: number;
      notes?: string;
      complementos?: SelectedComplement[];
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

  const freteGratisUnlocked =
    deliveryOption === "own" && valorProdutos >= freeDeliveryMin;
  const neighborhoods = parseNeighborhoodFees(content.delivery_neighborhoods);
  const bairroEscolhido = bairro === "__outro" ? "" : bairro;
  const ownFeeBrl =
    neighborhoods.length > 0
      ? resolveOwnDeliveryFeeBrl(content, {
          fulfillment: "delivery",
          productsBrl: valorProdutos,
          bairro: bairroEscolhido,
          address,
        })
      : getOwnDeliveryFeeBrl(content, valorProdutos);
  const activeCoupon = findActiveCoupon(
    parseStoreCoupons(content.store_coupons),
    couponCode,
  );
  const couponDiscount = couponDiscountBrl(activeCoupon, valorProdutos);
  const ownEtaLabel = formatOwnDeliveryEta(content);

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
    valorProdutos > 0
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
    deliveryOption === "uber" && uberEnabled
      ? valorFreteUber
      : deliveryOption === "own" && ownEnabled
        ? valorFreteOwn
        : valorFrete99;
  const total = Number(
    (
      (Number.isFinite(valorProdutos) ? valorProdutos : 0) -
      couponDiscount +
      (Number.isFinite(valorFrete) ? valorFrete : 0)
    ).toFixed(2),
  );
  const cartCount = cart.reduce(
    (sum, l) => sum + (Number.isFinite(l.qty) ? l.qty : 0),
    0,
  );
  const hasStripeConnect = Boolean(
    content.stripe_account_id?.trim() && content.stripe_connect_enabled,
  );
  const hasMerchantPix = Boolean(content.chavePix?.trim());
  const pixMerchantName =
    content.pixTitularNome?.trim() || site.nome_empresa;
  const pixMerchantCity = cityToMerchantCity(
    content.pixCidade?.trim() || site.cidade,
  );

  const directPixPayload =
    hasMerchantPix && total > 0
      ? buildPixCopyPaste({
          pixKey: content.chavePix,
          merchantName: pixMerchantName,
          merchantCity: pixMerchantCity,
          amountBrl: total,
          txid: `VT${Date.now().toString(36)}`.slice(0, 25),
        })
      : "";
  const pixPayload = directPixPayload;

  function pulseCart() {
    setCartPulse(true);
    window.setTimeout(() => setCartPulse(false), 600);
  }

  function bumpList(
    setter: Dispatch<SetStateAction<CartLine[]>>,
    id: string,
    qty = 1,
    itemNotes?: string,
    extras?: {
      unitPrice?: number;
      label?: string;
      complementos?: SelectedComplement[];
    },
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
                complementos: extras?.complementos ?? l.complementos,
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
          complementos: extras?.complementos,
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
    complementos?: SelectedComplement[];
  }) {
    const rows = payload.complementos || [];
    const addonTotal = rows.length
      ? complementsExtraTotal(rows)
      : payload.addons.reduce((s, a) => s + a.preco, 0);
    const unit = payload.item.preco + addonTotal;
    const lineId = complementLineId(payload.item.id, rows, payload.notes);
    const extras = {
      unitPrice: unit,
      label: payload.item.nome,
      complementos: rows,
    };
    if (isCompleto) {
      bumpList(setCart, lineId, payload.qty, payload.notes, extras);
      pulseCart();
      trackStorefrontAddToCart({
        itemId: payload.item.id,
        itemName: extras.label,
        value: unit * payload.qty,
        quantity: payload.qty,
      });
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
    if (lines.length === 0 || splitBusy) return;
    primePedidoAlerts();
    setSplitBusy(true);
    setPaidBanner(null);
    setCheckoutNotice(null);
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
          bairro: bairroEscolhido,
          couponCode,
          changeFor: Number(String(changeFor).replace(",", ".")) || undefined,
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
        setCheckoutNotice(
          data.message ||
            "O pagamento por cartão está aguardando a verificação bancária da loja. Escolha Pix Instantâneo ou Pagar no WhatsApp / Entrega.",
        );
        return;
      }
      if (!res.ok) {
        const raw = data.message || data.error || "Não foi possível abrir o checkout do cartão.";
        setCheckoutNotice(raw.replace(/req_[A-Za-z0-9]+/g, "").trim());
        return;
      }
      if (data.orderId) {
        rememberPedido(pedidoSlug, data.orderId);
        setLiveOrderId(data.orderId);
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setCheckoutNotice(
        data.simulated
          ? "Checkout de cartão em simulação neste ambiente. Em produção o navegador abre a tela segura da Stripe."
          : "Não foi possível abrir o checkout do cartão.",
      );
    } catch (err) {
      console.error(err);
      setCheckoutNotice("Não foi possível abrir o checkout do cartão. Tente de novo.");
    } finally {
      setSplitBusy(false);
    }
  }

  async function confirmOrder() {
    if (lines.length === 0 || confirming) return;
    primePedidoAlerts();
    if (payMethod === "card") {
      await startStripeConnectCheckout();
      return;
    }
    // Direct Pix (merchant key → QR BR Code/EMV) stays on this screen.
    // Link uses Stripe only when Connect is already active.
    if (
      hasStripeConnect &&
      (payMethod === "link" || (payMethod === "pix" && !hasMerchantPix))
    ) {
      await startStripeConnectCheckout();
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
          bairro: bairroEscolhido,
          couponCode,
          changeFor: Number(String(changeFor).replace(",", ".")) || undefined,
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
            complementos: l.complementos,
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
      rememberPedido(pedidoSlug, data.order.id);
      setLiveOrderId(data.order.id);
      if (data.confirmed || data.order.status === "paid") {
        setPaidBanner({ orderId: data.order.id, ticketMessage: ticket });
        const deliveryId = data.uberDispatch?.delivery?.delivery_id;
        if (deliveryId) setUberDeliveryId(deliveryId);
        const track = data.uberDispatch?.delivery?.tracking_url;
        if (track) setUberTrackingUrl(track);
      }
      trackStorefrontPurchase({
        transactionId: data.order.id,
        value: total,
        numItems: lines.reduce((n, l) => n + l.qty, 0),
      });
      if (payMethod === "on_delivery") {
        window.open(waLink(site.whatsapp, ticket), "_blank", "noopener,noreferrer");
      }
      setCart([]);
      setDrawerOpen(false);
    } catch (err) {
      console.error(err);
      const itemsText = lines
        .map((l) => {
          const detail = formatComplementPlain(l.complementos || [], l.notes);
          const extra = detail ? `\n${detail}` : "";
          return `• ${l.qty}x ${l.product.nome}${extra} — ${formatBRL(l.subtotal)}`;
        })
        .join("\n");
      const fulfillmentLabel =
        fulfillment === "delivery" ? "Entrega" : "Retirada";
      const payLabel =
        payMethod === "pix"
          ? "Pix Instantâneo"
          : payMethod === "on_delivery"
            ? "Pagar no WhatsApp / Entrega"
            : "Link de pagamento";
      let msg = `*Novo pedido — ${site.nome_empresa}*\n\n${itemsText}\n\n*Total:* ${formatBRL(total)}\n*Modalidade:* ${fulfillmentLabel}\n*Pagamento:* ${payLabel}\n*Cliente:* ${customerName || "—"}\n`;
      if (fulfillment === "delivery") msg += `*Endereço:* ${address || "—"}\n`;
      if (notes.trim()) msg += `*Obs.:* ${notes.trim()}\n`;
      trackStorefrontPurchase({
        value: total,
        numItems: lines.reduce((n, l) => n + l.qty, 0),
      });
      if (payMethod === "on_delivery") {
        window.open(waLink(site.whatsapp, msg), "_blank", "noopener,noreferrer");
      } else {
        setCheckoutNotice(
          "Não foi possível confirmar este pedido. Tente de novo ou escolha Pagar no WhatsApp / Entrega.",
        );
      }
    } finally {
      setConfirming(false);
    }
  }

  function confirmSchedule() {
    const msg = `*Agendamento — ${site.nome_empresa}*\n\nServiço: ${svc}\nData: ${day}\nHorário: ${slot}\nCliente: ${customerName || "—"}\nObs.: ${notes || "—"}`;
    // Legacy drawer schedule — Schedule event also fires from AppointmentBookingModal.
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
        <div className="mx-auto w-full max-w-6xl">
          {/* Same full-bleed hero shell as landing /demo and /previa */}
          <StorefrontHero
            nomeEmpresa={site.nome_empresa}
            cidade={site.cidade}
            subheadline={
              content.subheadline ||
              (isService
                ? "Tabela de serviços pronta — agende direto no WhatsApp."
                : "Cardápio digital pronto — peça direto no Pix, sem taxa de aplicativo.")
            }
            nicho={content.nicho || demoNiche?.packId || site.estilo}
            heroPhotoUrl={banner}
            heroVideoUrl={heroVideoUrl || undefined}
            logoUrl={logo || null}
            nicheLabel={nicheLabel}
            serviceMode={isService}
            openBadge={!isService}
          />
          {ownerMode && isCompleto ? (
            <div className="px-4 pt-3 sm:px-8 lg:px-12">
              <label className="block text-xs font-semibold text-slate-600">
                Chave Pix
                <input
                  value={content.chavePix}
                  onChange={(e) =>
                    onContentChange?.({
                      ...content,
                      chavePix: e.target.value,
                    })
                  }
                  className="mt-1 w-full max-w-md rounded-lg border border-slate-200 px-3 py-2 text-base"
                  placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                />
              </label>
            </div>
          ) : null}

          {/* Sticky search + category tabs */}
          <div
            className="sticky top-0 z-30 mt-0 border-b bg-white/95 px-4 pb-3 pt-2 backdrop-blur sm:px-8 lg:px-12"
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
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-base text-slate-900 outline-none focus:border-slate-300 focus:bg-white"
              />
            </div>
            <div className="relative mt-3">
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-white to-transparent" />
            <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition ${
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
                    <li key={l.lineId}>
                      {l.qty}x {l.product.nome} — {formatBRL(l.subtotal)}
                      <ComplementosEscolhidos rows={l.complementos} notes={l.notes} />
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    const itemsText = interestLines
                      .map(
                        (l) => {
                          const detail = formatComplementPlain(l.complementos || [], l.notes);
                          return `• ${l.qty}x ${l.product.nome}${detail ? `\n${detail}` : ""} — ${formatBRL(l.subtotal)}`;
                        },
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
                complementos_grupos: detailItem.complementos_grupos,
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
          nome: [
            l.product.nome,
            formatComplementPlain(l.complementos || [], l.notes),
          ]
            .filter(Boolean)
            .join("\n"),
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
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-6">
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
            className="flex h-full w-full max-w-md flex-col bg-white text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
              <h3 className="text-base font-semibold">
                {isService
                  ? SERVICE_BOOKING_COPY.bagLabel
                  : "Sua sacola"}
              </h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full bg-slate-100 p-2"
                aria-label="Fechar"
              >
                <X className="size-4" />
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
                    <ComplementosEscolhidos rows={l.complementos} notes={l.notes} />
                    <p className="text-xs text-slate-500">
                      {formatBRL(l.product.preco)}
                    </p>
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
                    {(
                      [
                        "delivery",
                        ...(pickupOk ? (["pickup"] as const) : []),
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFulfillment(mode)}
                        className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-sm font-semibold ${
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
                    className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-base"
                  />
                  {fulfillment === "pickup" && storeAddress ? (
                    <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                      Retire em: <strong>{storeAddress}</strong>
                      {content.uber_pickup_phone
                        ? ` · ${content.uber_pickup_phone}`
                        : ""}
                    </p>
                  ) : null}
                  {fulfillment === "delivery" && neighborhoods.length > 0 ? (
                    <select
                      value={bairro}
                      onChange={(e) => setBairro(e.target.value)}
                      className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-base"
                    >
                      <option value="">Escolha o bairro</option>
                      {neighborhoods.map((row) => (
                        <option key={row.bairro} value={row.bairro}>
                          {row.bairro} · {formatBRL(row.taxa)}
                        </option>
                      ))}
                      <option value="__outro">Outro bairro</option>
                    </select>
                  ) : null}
                  {fulfillment === "delivery" && (
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Endereço completo"
                      className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-base"
                    />
                  )}
                  <div className="flex gap-2">
                    <input
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Cupom"
                      className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-base"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const found = findActiveCoupon(
                          parseStoreCoupons(content.store_coupons),
                          couponInput,
                        );
                        if (!found) {
                          setCouponCode("");
                          setCheckoutNotice("Cupom inválido ou pausado.");
                          return;
                        }
                        setCouponCode(found.code);
                        setCheckoutNotice(`Cupom ${found.code} aplicado.`);
                      }}
                      className="min-h-11 rounded-xl border border-slate-200 px-3 text-xs font-semibold"
                    >
                      Aplicar
                    </button>
                  </div>
                  {fulfillment === "delivery" &&
                    (ownEnabled || uberEnabled) && (
                      <div className="grid gap-2">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                          Opção de entrega
                        </p>
                        <div className="grid gap-2 grid-cols-1">
                          {ownEnabled ? (
                            <button
                              type="button"
                              onClick={() => setDeliveryOption("own")}
                              className={`rounded-xl border px-3 py-2.5 text-left ${
                                deliveryOption === "own"
                                  ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                                  : "border-slate-200"
                              }`}
                            >
                              <p className="text-xs font-semibold text-slate-900">
                                Entrega da loja / Motoboy
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {ownFeeBrl > 0
                                  ? formatBRL(ownFeeBrl)
                                  : "Grátis"}{" "}
                                · ~{ownEtaLabel}
                              </p>
                            </button>
                          ) : null}
                          {uberEnabled ? (
                            <button
                              type="button"
                              onClick={() => setDeliveryOption("uber")}
                              className={`rounded-xl border px-3 py-2.5 text-left ${
                                deliveryOption === "uber"
                                  ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                                  : "border-slate-200"
                              }`}
                            >
                              <p className="text-xs font-semibold text-slate-900">
                                Entrega Automática via Uber
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500">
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
                    className="min-h-[70px] rounded-xl border border-slate-200 px-3 py-2 text-base"
                  />

                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                    Pagamento
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["pix", "Pix Instantâneo"],
                        ["card", "Cartão de Crédito"],
                        ["on_delivery", "Pagar no WhatsApp / Entrega"],
                        ["link", "Link"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setPayMethod(id);
                          setCheckoutNotice(null);
                        }}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold leading-snug ${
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

                  {payMethod === "on_delivery" ? (
                    <input
                      value={changeFor}
                      onChange={(e) => setChangeFor(e.target.value)}
                      placeholder="Dinheiro: troco para R$"
                      inputMode="decimal"
                      className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-base"
                    />
                  ) : null}
                  {payMethod === "pix" && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                      {!hasMerchantPix ? (
                        <p className="text-xs text-amber-700">
                          O lojista ainda não cadastrou a chave Pix no painel.
                          Você pode enviar o pedido pelo WhatsApp.
                        </p>
                      ) : total <= 0 ? (
                        <p className="text-xs text-slate-500">
                          Adicione itens para gerar o Pix.
                        </p>
                      ) : (
                        <>
                          <p className="mb-2 text-[11px] font-semibold text-emerald-700">
                            Pix direto · 0% de comissão · pague com o QR ou
                            copie o código
                          </p>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(pixPayload)}`}
                            alt="QR Code Pix BR Code"
                            className="mx-auto size-44 rounded-xl bg-white p-2"
                          />
                          <p className="mt-2 break-all rounded-lg bg-white p-2 font-mono text-[10px] leading-relaxed text-slate-600">
                            {pixPayload}
                          </p>
                          <button
                            type="button"
                            onClick={copyPix}
                            className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold"
                          >
                            {copied ? (
                              <>
                                <Check className="size-3.5 text-emerald-600" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="size-3.5" />
                                Copiar Código Pix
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
                          ? `Entrega da loja (~${ownEtaLabel})`
                          : "Frete"}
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
                  />
                </div>
              ) : null}
              {checkoutNotice ? (
                <p
                  role="status"
                  className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium leading-relaxed text-amber-950"
                >
                  {checkoutNotice}
                </p>
              ) : null}
              {couponDiscount > 0 ? (
                <div className="mb-1 flex items-center justify-between text-xs text-emerald-700">
                  <span>Cupom {couponCode}</span>
                  <span>-{formatBRL(couponDiscount)}</span>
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
              ) : (
                <button
                  type="button"
                  disabled={
                    lines.length === 0 ||
                    confirming ||
                    splitBusy ||
                    (payMethod === "pix" && !hasMerchantPix && !hasStripeConnect)
                  }
                  onClick={() => void confirmOrder()}
                  className="w-full rounded-2xl px-4 py-3 text-sm font-bold disabled:opacity-50"
                  style={{ background: primary, color: onPrimary }}
                >
                  {splitBusy
                    ? "Abrindo checkout seguro…"
                    : confirming
                      ? "Confirmando pagamento…"
                      : payMethod === "card"
                        ? "Pagar com cartão"
                        : payMethod === "pix"
                          ? "Pagar no Pix"
                          : payMethod === "on_delivery"
                            ? "Pagar no WhatsApp / Entrega"
                            : "Confirmar pagamento e pedir"}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
      <PedidoAoVivoTracker
        slug={pedidoSlug}
        storeName={site.nome_empresa}
        storeWhatsapp={site.whatsapp}
        launchId={liveOrderId}
        clearCartBar={isCompleto && lojaOn && cartCount > 0}
      />
    </section>
  );
}
