import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";
import { maskSecret } from "@/lib/saas/crypto-secret";
import {
  getOwnDeliveryEstimatedMinutes,
  getOwnDeliveryEtaMax,
  getOwnDeliveryEtaMin,
  getOwnDeliveryFixedFeeCents,
  getOwnDeliveryFreeThresholdCents,
  isOwnDeliveryEnabled,
  isPickupEnabled,
  offersLalamoveDelivery,
  offersOwnDelivery,
  offersUberDelivery,
  resolveDeliveryMode,
  resolveOwnDeliveryFeeType,
  type OwnDeliveryFeeType,
  type StoreDeliveryMode,
} from "@/lib/saas/flexible-delivery";
import {
  canOfferUberDirectFreight,
  getUberFeeMargin,
  getUberFeeMarginType,
  getUberFreeShippingMinOrder,
  hasCentralUberCredentials,
  isUberDirectEnabled,
  resolveUberDirectMode,
  resolveUberFeeMode,
  storeFromSiteRow,
  type UberDirectStore,
  type UberFeeMarginType,
  type UberFeeMode,
} from "@/services/uberDirect";
import {
  isLalamoveConfigured,
  resolveLalamoveApiKey,
  resolveLalamoveMarket,
  storeFromSiteRow as lalamoveStoreFromRow,
  type LalamoveStore,
} from "@/services/lalamove";

export type UberPublicFields = {
  uber_direct_enabled: boolean;
  uber_direct_mode: "demo" | "production";
  uber_pickup_address: string;
  uber_pickup_phone: string;
  uber_pickup_name: string;
  uber_fee_mode: UberFeeMode;
  uber_fee_margin: number;
  uber_fee_margin_type: UberFeeMarginType;
  uber_free_shipping_min_order: number;
  can_offer_freight: boolean;
  platform_ready: boolean;
  /** Legacy empty — central model does not expose keys */
  uber_customer_id: string;
  uber_client_id: string;
  uber_client_secret: string;
  delivery_mode: StoreDeliveryMode | "";
  own_delivery_fee_type: OwnDeliveryFeeType;
  own_delivery_fixed_fee: number;
  own_delivery_estimated_minutes: number;
  own_delivery_enabled: boolean;
  pickup_enabled: boolean;
  own_delivery_free_threshold: number;
  own_delivery_eta_min: number;
  own_delivery_eta_max: number;
  lalamove_enabled: boolean;
  lalamove_api_key: string;
  lalamove_api_secret: string;
  lalamove_market: string;
  lalamove_configured: boolean;
  offers_uber: boolean;
  offers_own: boolean;
  offers_pickup: boolean;
  offers_lalamove: boolean;
  /** Uber Direct homologação — UI badge Em breve */
  uber_direct_coming_soon: true;
};

function asLalamoveStore(store: UberDirectStore): LalamoveStore {
  return lalamoveStoreFromRow({
    id: store.id,
    nome_empresa: store.nome_empresa,
    lalamove_enabled: (store as { lalamove_enabled?: boolean | null })
      .lalamove_enabled,
    lalamove_api_key: (store as { lalamove_api_key?: string | null })
      .lalamove_api_key,
    lalamove_api_secret: (store as { lalamove_api_secret?: string | null })
      .lalamove_api_secret,
    lalamove_market: (store as { lalamove_market?: string | null })
      .lalamove_market,
    uber_pickup_address: store.uber_pickup_address,
    uber_pickup_phone: store.uber_pickup_phone,
    uber_pickup_name: store.uber_pickup_name,
    conteudo_json: store.conteudo_json,
  });
}

/** Strip secrets — central model never returns API keys to the browser. */
export function publicUberFieldsFromStore(
  store: UberDirectStore,
): UberPublicFields {
  const mode = resolveDeliveryMode(store);
  const lalamove = asLalamoveStore(store);
  const configured = isLalamoveConfigured(lalamove);
  const apiKey = resolveLalamoveApiKey(lalamove);
  return {
    uber_direct_enabled: isUberDirectEnabled(store) || offersUberDelivery(store),
    uber_direct_mode: resolveUberDirectMode(store),
    uber_pickup_address: String(store.uber_pickup_address || "").trim(),
    uber_pickup_phone: String(store.uber_pickup_phone || "").trim(),
    uber_pickup_name: String(store.uber_pickup_name || "").trim(),
    uber_fee_mode: resolveUberFeeMode(store),
    uber_fee_margin: getUberFeeMargin(store),
    uber_fee_margin_type: getUberFeeMarginType(store),
    uber_free_shipping_min_order: getUberFreeShippingMinOrder(store),
    can_offer_freight: canOfferUberDirectFreight(store),
    platform_ready: hasCentralUberCredentials(),
    uber_customer_id: "",
    uber_client_id: "",
    uber_client_secret: "",
    delivery_mode: mode || "",
    own_delivery_fee_type: resolveOwnDeliveryFeeType(store),
    own_delivery_fixed_fee: getOwnDeliveryFixedFeeCents(store),
    own_delivery_estimated_minutes: getOwnDeliveryEstimatedMinutes(store),
    own_delivery_enabled: isOwnDeliveryEnabled(store),
    pickup_enabled: isPickupEnabled(store),
    own_delivery_free_threshold: getOwnDeliveryFreeThresholdCents(store),
    own_delivery_eta_min: getOwnDeliveryEtaMin(store),
    own_delivery_eta_max: getOwnDeliveryEtaMax(store),
    lalamove_enabled: offersLalamoveDelivery(store),
    lalamove_api_key: apiKey ? maskSecret(apiKey) : "",
    lalamove_api_secret: configured ? "••••••••••••" : "",
    lalamove_market: resolveLalamoveMarket(lalamove),
    lalamove_configured: configured,
    offers_uber: offersUberDelivery(store),
    offers_own: offersOwnDelivery(store),
    offers_pickup: isPickupEnabled(store),
    offers_lalamove: offersLalamoveDelivery(store),
    uber_direct_coming_soon: true,
  };
}

export function mergeUberIntoConteudo(
  content: ConteudoSite,
  store: UberDirectStore,
): ConteudoSite {
  const pub = publicUberFieldsFromStore(store);
  return {
    ...content,
    uber_direct_enabled: pub.uber_direct_enabled,
    uber_direct_mode: pub.uber_direct_mode,
    uber_customer_id: "",
    uber_client_id: "",
    uber_client_secret: "",
    uber_pickup_address: pub.uber_pickup_address,
    uber_pickup_phone: pub.uber_pickup_phone,
    uber_pickup_name: pub.uber_pickup_name,
    uber_fee_mode: pub.uber_fee_mode,
    uber_fee_margin: pub.uber_fee_margin,
    uber_fee_margin_type: pub.uber_fee_margin_type,
    uber_free_shipping_min_order: pub.uber_free_shipping_min_order,
    delivery_mode: pub.delivery_mode,
    own_delivery_fee_type: pub.own_delivery_fee_type,
    own_delivery_fixed_fee: pub.own_delivery_fixed_fee,
    own_delivery_estimated_minutes: pub.own_delivery_estimated_minutes,
    own_delivery_enabled: pub.own_delivery_enabled,
    pickup_enabled: pub.pickup_enabled,
    own_delivery_free_threshold: pub.own_delivery_free_threshold,
    own_delivery_eta_min: pub.own_delivery_eta_min,
    own_delivery_eta_max: pub.own_delivery_eta_max,
    lalamove_enabled: pub.lalamove_enabled,
    lalamove_api_key: pub.lalamove_api_key,
    lalamove_api_secret: "",
    lalamove_market: pub.lalamove_market,
    lalamove_configured: pub.lalamove_configured,
  };
}

export function siteRecordWithUber(row: Record<string, unknown>): SiteRecord {
  const store = storeFromSiteRow(row);
  const baseContent = row.conteudo_json as Partial<ConteudoSite>;
  const content = mergeUberIntoConteudo(
    {
      ...(typeof baseContent === "object" && baseContent ? baseContent : {}),
    } as ConteudoSite,
    {
      ...store,
      lalamove_enabled: row.lalamove_enabled as boolean | null | undefined,
      lalamove_api_key: row.lalamove_api_key as string | null | undefined,
      lalamove_api_secret: row.lalamove_api_secret as string | null | undefined,
      lalamove_market: row.lalamove_market as string | null | undefined,
      own_delivery_enabled: row.own_delivery_enabled as
        | boolean
        | null
        | undefined,
      pickup_enabled: row.pickup_enabled as boolean | null | undefined,
      own_delivery_free_threshold: row.own_delivery_free_threshold as
        | number
        | null
        | undefined,
      own_delivery_eta_min: row.own_delivery_eta_min as
        | number
        | null
        | undefined,
      own_delivery_eta_max: row.own_delivery_eta_max as
        | number
        | null
        | undefined,
    } as UberDirectStore,
  );
  const pub = publicUberFieldsFromStore({
    ...store,
    ...row,
  } as UberDirectStore);
  return {
    id: String(row.id),
    nome_empresa: String(row.nome_empresa || ""),
    dominio: String(row.dominio || ""),
    whatsapp: String(row.whatsapp || ""),
    cidade: String(row.cidade || ""),
    estilo: row.estilo as SiteRecord["estilo"],
    imagens_urls: Array.isArray(row.imagens_urls)
      ? (row.imagens_urls as string[])
      : [],
    status_pagamento: String(row.status_pagamento || ""),
    owner_id: (row.owner_id as string) || null,
    owner_email: (row.owner_email as string) || null,
    owner_phone: (row.owner_phone as string) || null,
    uber_direct_enabled: store.uber_direct_enabled,
    uber_direct_mode: resolveUberDirectMode(store),
    uber_customer_id: null,
    uber_client_id: null,
    uber_client_secret: null,
    uber_pickup_address: store.uber_pickup_address,
    uber_pickup_phone: store.uber_pickup_phone,
    uber_pickup_name: store.uber_pickup_name,
    uber_fee_mode: pub.uber_fee_mode,
    uber_fee_margin: pub.uber_fee_margin,
    uber_fee_margin_type: pub.uber_fee_margin_type,
    uber_free_shipping_min_order: pub.uber_free_shipping_min_order,
    delivery_mode: pub.delivery_mode || null,
    own_delivery_fee_type: pub.own_delivery_fee_type,
    own_delivery_fixed_fee: pub.own_delivery_fixed_fee,
    own_delivery_estimated_minutes: pub.own_delivery_estimated_minutes,
    own_delivery_enabled: pub.own_delivery_enabled,
    pickup_enabled: pub.pickup_enabled,
    own_delivery_free_threshold: pub.own_delivery_free_threshold,
    own_delivery_eta_min: pub.own_delivery_eta_min,
    own_delivery_eta_max: pub.own_delivery_eta_max,
    lalamove_enabled: pub.lalamove_enabled,
    lalamove_api_key: pub.lalamove_api_key || null,
    lalamove_api_secret: null,
    lalamove_market: pub.lalamove_market,
    conteudo_json: content,
  };
}
