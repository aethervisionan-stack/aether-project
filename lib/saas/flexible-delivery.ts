/**
 * Entrega Inteligente Flexível — delivery mode helpers (store + checkout).
 * Launch methods: own (motoboy), pickup, Lalamove BYOA; Uber Direct Em breve.
 */

export type StoreDeliveryMode = "uber_auto" | "own_delivery" | "both";
export type OwnDeliveryFeeType = "fixed" | "by_neighborhood" | "free";
export type CheckoutDeliveryOption = "uber" | "own" | "lalamove";

export type FlexibleDeliveryStore = {
  delivery_mode?: StoreDeliveryMode | string | null;
  uber_direct_enabled?: boolean | null;
  own_delivery_enabled?: boolean | null;
  pickup_enabled?: boolean | null;
  own_delivery_fee_type?: OwnDeliveryFeeType | string | null;
  own_delivery_fixed_fee?: number | string | null;
  own_delivery_estimated_minutes?: number | string | null;
  own_delivery_free_threshold?: number | string | null;
  own_delivery_eta_min?: number | string | null;
  own_delivery_eta_max?: number | string | null;
  lalamove_enabled?: boolean | null;
  lalamove_api_key?: string | null;
  lalamove_api_secret?: string | null;
  lalamove_market?: string | null;
  uber_pickup_address?: string | null;
  uber_pickup_phone?: string | null;
  conteudo_json?: Record<string, unknown> | null;
};

const PREVIEW_OWN_FEE_CENTS = 899;
const DEFAULT_OWN_ETA = 40;
const DEFAULT_ETA_MIN = 30;
const DEFAULT_ETA_MAX = 45;
const DEFAULT_FREE_THRESHOLD_CENTS = 6000;

function str(v: unknown): string {
  return String(v ?? "").trim();
}

function fromContent(store: FlexibleDeliveryStore, key: string): string {
  const c = store.conteudo_json;
  if (!c || typeof c !== "object") return "";
  return str(c[key]);
}

function boolFrom(
  top: unknown,
  nested: unknown,
  fallback: boolean,
): boolean {
  if (top === true || top === "true" || top === 1) return true;
  if (top === false || top === "false" || top === 0) return false;
  if (nested === "true" || nested === "1" || nested === true) return true;
  if (nested === "false" || nested === "0" || nested === false) return false;
  return fallback;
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

/**
 * Sync legacy delivery_mode from independent toggles.
 * Uber stays off while Em breve (scopes pending).
 */
export function syncDeliveryModeFromToggles(input: {
  ownEnabled: boolean;
  uberEnabled?: boolean;
}): StoreDeliveryMode | null {
  if (input.uberEnabled && input.ownEnabled) return "both";
  if (input.uberEnabled) return "uber_auto";
  if (input.ownEnabled) return "own_delivery";
  return null;
}

export function offersUberDelivery(store: FlexibleDeliveryStore): boolean {
  const mode = resolveDeliveryMode(store);
  return mode === "uber_auto" || mode === "both";
}

export function isOwnDeliveryEnabled(store: FlexibleDeliveryStore): boolean {
  const hasExplicit =
    store.own_delivery_enabled != null ||
    fromContent(store, "own_delivery_enabled") !== "";
  if (hasExplicit) {
    return boolFrom(
      store.own_delivery_enabled,
      fromContent(store, "own_delivery_enabled"),
      true,
    );
  }
  const mode = resolveDeliveryMode(store);
  if (mode === "own_delivery" || mode === "both") return true;
  if (mode === "uber_auto") return false;
  return true;
}

export function offersOwnDelivery(store: FlexibleDeliveryStore): boolean {
  return isOwnDeliveryEnabled(store);
}

export function isPickupEnabled(store: FlexibleDeliveryStore): boolean {
  const hasExplicit =
    store.pickup_enabled != null ||
    fromContent(store, "pickup_enabled") !== "";
  if (hasExplicit) {
    return boolFrom(
      store.pickup_enabled,
      fromContent(store, "pickup_enabled"),
      true,
    );
  }
  return true;
}

export function isLalamoveConfigured(store: FlexibleDeliveryStore): boolean {
  const key =
    str(store.lalamove_api_key) || fromContent(store, "lalamove_api_key");
  const secret =
    str(store.lalamove_api_secret) ||
    fromContent(store, "lalamove_api_secret");
  const configuredFlag = fromContent(store, "lalamove_configured");
  if (configuredFlag === "true" || configuredFlag === "1") return true;
  return Boolean(key && secret);
}

export function offersLalamoveDelivery(store: FlexibleDeliveryStore): boolean {
  const enabled = boolFrom(
    store.lalamove_enabled,
    fromContent(store, "lalamove_enabled"),
    false,
  );
  return enabled && isLalamoveConfigured(store);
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
  const max = getOwnDeliveryEtaMax(store);
  return max;
}

export function getOwnDeliveryEtaMin(store: FlexibleDeliveryStore): number {
  const n = numFrom(
    store.own_delivery_eta_min,
    fromContent(store, "own_delivery_eta_min"),
    DEFAULT_ETA_MIN,
  );
  return Math.max(5, Math.min(240, Math.round(n)));
}

export function getOwnDeliveryEtaMax(store: FlexibleDeliveryStore): number {
  const legacy = numFrom(
    store.own_delivery_estimated_minutes,
    fromContent(store, "own_delivery_estimated_minutes"),
    DEFAULT_OWN_ETA,
  );
  const n = numFrom(
    store.own_delivery_eta_max,
    fromContent(store, "own_delivery_eta_max"),
    legacy || DEFAULT_ETA_MAX,
  );
  const min = getOwnDeliveryEtaMin(store);
  return Math.max(min, Math.min(240, Math.round(n)));
}

export function formatOwnDeliveryEta(store: FlexibleDeliveryStore): string {
  const min = getOwnDeliveryEtaMin(store);
  const max = getOwnDeliveryEtaMax(store);
  if (min === max) return `${min} min`;
  return `${min}–${max} min`;
}

/** Free-delivery threshold in cents (0 = disabled). */
export function getOwnDeliveryFreeThresholdCents(
  store: FlexibleDeliveryStore,
): number {
  const n = numFrom(
    store.own_delivery_free_threshold,
    fromContent(store, "own_delivery_free_threshold"),
    DEFAULT_FREE_THRESHOLD_CENTS,
  );
  return Math.max(0, Math.round(n));
}

/** Customer-facing own delivery fee in BRL (respects fee type + threshold). */
export function getOwnDeliveryFeeBrl(
  store: FlexibleDeliveryStore,
  productsBrl = 0,
): number {
  const type = resolveOwnDeliveryFeeType(store);
  if (type === "free") return 0;
  const thresholdCents = getOwnDeliveryFreeThresholdCents(store);
  if (
    thresholdCents > 0 &&
    productsBrl * 100 >= thresholdCents - 0.001
  ) {
    return 0;
  }
  const cents = getOwnDeliveryFixedFeeCents(store);
  return Number((cents / 100).toFixed(2));
}

export function getStorePickupAddress(store: FlexibleDeliveryStore): string {
  return (
    str(store.uber_pickup_address) ||
    fromContent(store, "uber_pickup_address") ||
    fromContent(store, "enderecoSugestao")
  );
}

export function syncUberEnabledFromMode(
  mode: StoreDeliveryMode | null,
): boolean {
  return mode === "uber_auto" || mode === "both";
}

export function previewFlexibleDeliveryDefaults(): {
  delivery_mode: "own_delivery";
  uber_direct_enabled: false;
  uber_direct_mode: "demo";
  own_delivery_enabled: true;
  pickup_enabled: true;
  own_delivery_fee_type: "fixed";
  own_delivery_fixed_fee: number;
  own_delivery_estimated_minutes: number;
  own_delivery_free_threshold: number;
  own_delivery_eta_min: number;
  own_delivery_eta_max: number;
  lalamove_enabled: false;
} {
  return {
    delivery_mode: "own_delivery",
    uber_direct_enabled: false,
    uber_direct_mode: "demo",
    own_delivery_enabled: true,
    pickup_enabled: true,
    own_delivery_fee_type: "fixed",
    own_delivery_fixed_fee: PREVIEW_OWN_FEE_CENTS,
    own_delivery_estimated_minutes: DEFAULT_ETA_MAX,
    own_delivery_free_threshold: DEFAULT_FREE_THRESHOLD_CENTS,
    own_delivery_eta_min: DEFAULT_ETA_MIN,
    own_delivery_eta_max: DEFAULT_ETA_MAX,
    lalamove_enabled: false,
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
  if (option === "uber") return "Entrega Automática via Uber";
  if (option === "lalamove") return "Lalamove";
  return "Entrega da loja";
}
