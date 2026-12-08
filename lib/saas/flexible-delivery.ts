/**
 * Entrega Inteligente Flexível — delivery mode helpers (store + checkout).
 */

export type StoreDeliveryMode = "uber_auto" | "own_delivery" | "both";
export type OwnDeliveryFeeType = "fixed" | "by_neighborhood" | "free";
export type CheckoutDeliveryOption = "uber" | "own";

export type FlexibleDeliveryStore = {
  delivery_mode?: StoreDeliveryMode | string | null;
  uber_direct_enabled?: boolean | null;
  own_delivery_fee_type?: OwnDeliveryFeeType | string | null;
  own_delivery_fixed_fee?: number | string | null;
  own_delivery_estimated_minutes?: number | string | null;
  uber_pickup_address?: string | null;
  uber_pickup_phone?: string | null;
  conteudo_json?: Record<string, unknown> | null;
};

const PREVIEW_OWN_FEE_CENTS = 899;
const DEFAULT_OWN_ETA = 40;

function str(v: unknown): string {
  return String(v ?? "").trim();
}

function fromContent(store: FlexibleDeliveryStore, key: string): string {
  const c = store.conteudo_json;
  if (!c || typeof c !== "object") return "";
  return str(c[key]);
}

function numFrom(
  top: unknown,
  nested: unknown,
  fallback: number,
): number {
  const a = Number(top);
  if (Number.isFinite(a)) return a;
  const b = Number(nested);
  if (Number.isFinite(b)) return b;
  return fallback;
}

export function parseDeliveryMode(
  raw: unknown,
): StoreDeliveryMode | null {
  const v = str(raw).toLowerCase();
  if (v === "uber_auto" || v === "own_delivery" || v === "both") return v;
  return null;
}

export function parseOwnFeeType(raw: unknown): OwnDeliveryFeeType {
  const v = str(raw).toLowerCase();
  if (v === "by_neighborhood" || v === "free" || v === "fixed") return v;
  return "fixed";
}

/** Resolve mode; legacy uber_direct_enabled → uber_auto. */
export function resolveDeliveryMode(
  store: FlexibleDeliveryStore,
): StoreDeliveryMode | null {
  const top = parseDeliveryMode(store.delivery_mode);
  if (top) return top;
  const nested = parseDeliveryMode(fromContent(store, "delivery_mode"));
  if (nested) return nested;
  if (
    store.uber_direct_enabled === true ||
    fromContent(store, "uber_direct_enabled") === "true"
  ) {
    return "uber_auto";
  }
  return null;
}

export function offersUberDelivery(store: FlexibleDeliveryStore): boolean {
  const mode = resolveDeliveryMode(store);
  return mode === "uber_auto" || mode === "both";
}

export function offersOwnDelivery(store: FlexibleDeliveryStore): boolean {
  const mode = resolveDeliveryMode(store);
  return mode === "own_delivery" || mode === "both";
}

export function resolveOwnDeliveryFeeType(
  store: FlexibleDeliveryStore,
): OwnDeliveryFeeType {
  const top = parseOwnFeeType(store.own_delivery_fee_type);
  if (store.own_delivery_fee_type != null && str(store.own_delivery_fee_type)) {
    return top;
  }
  return parseOwnFeeType(fromContent(store, "own_delivery_fee_type"));
}

/** Own delivery fee in cents. */
export function getOwnDeliveryFixedFeeCents(
  store: FlexibleDeliveryStore,
): number {
  const n = numFrom(
    store.own_delivery_fixed_fee,
    fromContent(store, "own_delivery_fixed_fee"),
    0,
  );
  return Math.max(0, Math.round(n));
}

export function getOwnDeliveryEstimatedMinutes(
  store: FlexibleDeliveryStore,
): number {
  const n = numFrom(
    store.own_delivery_estimated_minutes,
    fromContent(store, "own_delivery_estimated_minutes"),
    DEFAULT_OWN_ETA,
  );
  return Math.max(5, Math.min(240, Math.round(n)));
}

/** Customer-facing own delivery fee in BRL. */
export function getOwnDeliveryFeeBrl(store: FlexibleDeliveryStore): number {
  const type = resolveOwnDeliveryFeeType(store);
  if (type === "free") return 0;
  const cents = getOwnDeliveryFixedFeeCents(store);
  return Number((cents / 100).toFixed(2));
}

export function syncUberEnabledFromMode(
  mode: StoreDeliveryMode | null,
): boolean {
  return mode === "uber_auto" || mode === "both";
}

export function previewFlexibleDeliveryDefaults(): {
  delivery_mode: "both";
  uber_direct_enabled: true;
  uber_direct_mode: "demo";
  own_delivery_fee_type: "fixed";
  own_delivery_fixed_fee: number;
  own_delivery_estimated_minutes: number;
} {
  return {
    delivery_mode: "both",
    uber_direct_enabled: true,
    uber_direct_mode: "demo",
    own_delivery_fee_type: "fixed",
    own_delivery_fixed_fee: PREVIEW_OWN_FEE_CENTS,
    own_delivery_estimated_minutes: DEFAULT_OWN_ETA,
  };
}

export function deliveryModeLabel(mode: StoreDeliveryMode): string {
  if (mode === "uber_auto") return "Entrega Automática via Uber";
  if (mode === "own_delivery") return "Entrega Própria";
  return "Uber + Entrega Própria (O cliente escolhe)";
}

export function checkoutDeliveryOptionLabel(
  option: CheckoutDeliveryOption,
): string {
  return option === "uber"
    ? "Entrega Automática via Uber"
    : "Entrega da loja";
}
