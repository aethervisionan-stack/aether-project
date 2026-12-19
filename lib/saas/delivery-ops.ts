/**
 * Operação de delivery: taxa por bairro, cupom e textos de despacho.
 * Tudo vive no conteudo_json da loja — sem coluna nova no Supabase.
 */

export type NeighborhoodFee = {
  bairro: string;
  taxa: number;
};

export type StoreCoupon = {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  active: boolean;
};

export type DeliveryOpsContent = {
  delivery_neighborhoods?: NeighborhoodFee[] | null;
  delivery_default_fee?: number | null;
  frete_gratis_min?: number | null;
  taxa_entrega?: number | null;
  own_delivery_free_threshold?: number | null;
  own_delivery_fixed_fee?: number | null;
  store_coupons?: StoreCoupon[] | null;
  own_delivery_fee_type?: string | null;
};

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function money(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Number(n.toFixed(2));
}

export function parseNeighborhoodFees(raw: unknown): NeighborhoodFee[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const rows: NeighborhoodFee[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as { bairro?: unknown; taxa?: unknown };
    const bairro = String(row.bairro || "").trim().slice(0, 80);
    const key = fold(bairro);
    if (!bairro || !key || seen.has(key)) continue;
    seen.add(key);
    rows.push({ bairro, taxa: money(row.taxa) });
    if (rows.length >= 80) break;
  }
  return rows;
}

export function parseStoreCoupons(raw: unknown): StoreCoupon[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const rows: StoreCoupon[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as {
      code?: unknown;
      kind?: unknown;
      value?: unknown;
      active?: unknown;
    };
    const code = String(row.code || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 20);
    if (!code || seen.has(code)) continue;
    const kind = row.kind === "fixed" ? "fixed" : "percent";
    const value = money(row.value);
    if (value <= 0) continue;
    if (kind === "percent" && value > 90) continue;
    seen.add(code);
    rows.push({
      code,
      kind,
      value,
      active: row.active !== false,
    });
    if (rows.length >= 40) break;
  }
  return rows;
}

export function freeShippingMinBrl(content: DeliveryOpsContent): number {
  const brl = money(content.frete_gratis_min);
  if (brl > 0) return brl;
  const cents = Number(content.own_delivery_free_threshold);
  if (Number.isFinite(cents) && cents > 0) return Number((cents / 100).toFixed(2));
  return 0;
}

export function matchNeighborhoodFee(
  neighborhoods: NeighborhoodFee[],
  bairro: string,
  address: string,
): NeighborhoodFee | null {
  const selected = fold(bairro);
  if (selected) {
    const exact = neighborhoods.find((row) => fold(row.bairro) === selected);
    if (exact) return exact;
  }
  const hay = fold(`${bairro} ${address}`);
  if (!hay) return null;
  let best: NeighborhoodFee | null = null;
  for (const row of neighborhoods) {
    const key = fold(row.bairro);
    if (!key) continue;
    if (hay.includes(key) && (!best || key.length > fold(best.bairro).length)) {
      best = row;
    }
  }
  return best;
}

/** Taxa de entrega própria em reais, com bairro e frete grátis. */
export function resolveOwnDeliveryFeeBrl(
  content: DeliveryOpsContent,
  input: {
    fulfillment: string;
    productsBrl: number;
    bairro?: string;
    address?: string;
  },
): number {
  if (input.fulfillment !== "delivery") return 0;
  if (String(content.own_delivery_fee_type || "") === "free") return 0;
  const products = money(input.productsBrl);
  const min = freeShippingMinBrl(content);
  if (min > 0 && products + 0.001 >= min) return 0;

  const feeType = String(content.own_delivery_fee_type || "fixed");
  const neighborhoods = parseNeighborhoodFees(content.delivery_neighborhoods);
  if (feeType === "by_neighborhood" && neighborhoods.length > 0) {
    const hit = matchNeighborhoodFee(
      neighborhoods,
      String(input.bairro || ""),
      String(input.address || ""),
    );
    if (hit) return hit.taxa;
    const fallback = money(content.delivery_default_fee);
    if (fallback > 0) return fallback;
    return money(content.taxa_entrega);
  }

  const fixedCents = Number(content.own_delivery_fixed_fee);
  if (Number.isFinite(fixedCents) && fixedCents > 0) {
    return Number((fixedCents / 100).toFixed(2));
  }
  return money(content.taxa_entrega);
}

export function findActiveCoupon(
  coupons: StoreCoupon[],
  code: string,
): StoreCoupon | null {
  const want = String(code || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (!want) return null;
  return coupons.find((row) => row.code === want && row.active) || null;
}

export function couponDiscountBrl(
  coupon: StoreCoupon | null,
  productsBrl: number,
): number {
  if (!coupon) return 0;
  const products = money(productsBrl);
  if (products <= 0) return 0;
  const raw =
    coupon.kind === "percent"
      ? (products * coupon.value) / 100
      : coupon.value;
  return Number(Math.min(products, Math.max(0, raw)).toFixed(2));
}

export function priceStorefrontOrder(
  content: DeliveryOpsContent,
  input: {
    fulfillment: string;
    deliveryOption?: string;
    productsBrl: number;
    uberFeeBrl?: number;
    bairro?: string;
    address?: string;
    couponCode?: string;
  },
): {
  products: number;
  fee: number;
  discount: number;
  total: number;
  couponCode: string;
} {
  const products = money(input.productsBrl);
  const coupon = findActiveCoupon(
    parseStoreCoupons(content.store_coupons),
    String(input.couponCode || ""),
  );
  const discount = couponDiscountBrl(coupon, products);
  const fee =
    input.fulfillment === "delivery" && input.deliveryOption === "uber"
      ? money(input.uberFeeBrl)
      : resolveOwnDeliveryFeeBrl(content, {
          fulfillment: input.fulfillment,
          productsBrl: products,
          bairro: input.bairro,
          address: input.address,
        });
  return {
    products,
    fee,
    discount,
    total: orderTotalBrl(products, fee, discount),
    couponCode: coupon?.code || "",
  };
}

export function orderTotalBrl(
  productsBrl: number,
  feeBrl: number,
  discountBrl: number,
): number {
  return Number(
    Math.max(0, money(productsBrl) - money(discountBrl) + money(feeBrl)).toFixed(2),
  );
}

export function mapsSearchUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

export function wazeSearchUrl(address: string): string {
  return `https://waze.com/ul?q=${encodeURIComponent(address.trim())}&navigate=yes`;
}

export function motoboyDispatchText(input: {
  orderLabel: string;
  customerName: string;
  address: string;
  total: number;
  pagoNoPix: boolean;
  formatMoney: (value: number) => string;
}): string {
  const address = input.address.trim() || "Endereço não informado no pedido";
  const charge = input.pagoNoPix
    ? "✅ JÁ PAGO NO PIX"
    : `Valor a receber na entrega: ${input.formatMoney(input.total)}`;
  return [
    `Pedido ${input.orderLabel}`,
    `Cliente: ${input.customerName.trim() || "Cliente"}`,
    `Endereço: ${address}`,
    `Google Maps: ${mapsSearchUrl(address)}`,
    `Waze: ${wazeSearchUrl(address)}`,
    charge,
  ].join("\n");
}

export function repurchaseCouponText(input: {
  firstName: string;
  storeName: string;
  couponCode: string;
  couponLabel: string;
  storeLink: string;
}): string {
  const name = input.firstName.trim() || "cliente";
  return [
    `Oi ${name}! Aqui é da ${input.storeName}.`,
    `Faz um tempo que você não pede com a gente. Separei o cupom ${input.couponCode} (${input.couponLabel}) pra você voltar.`,
    `É só usar no checkout do site: ${input.storeLink}`,
  ].join("\n");
}

export function couponLabel(coupon: StoreCoupon): string {
  if (coupon.kind === "percent") return `${coupon.value}% OFF`;
  return `R$ ${coupon.value.toFixed(2).replace(".", ",")} OFF`;
}
