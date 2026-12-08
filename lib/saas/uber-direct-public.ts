import { maskSecret } from "@/lib/saas/crypto-secret";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";
import {
  canOfferUberDirectFreight,
  getUberFeeMargin,
  getUberFeeMarginType,
  getUberFreeShippingMinOrder,
  isUberDirectEnabled,
  resolveUberDirectMode,
  resolveUberFeeMode,
  storeFromSiteRow,
  type UberDirectStore,
  type UberFeeMarginType,
  type UberFeeMode,
} from "@/services/uberDirect";

export type UberPublicFields = {
  uber_direct_enabled: boolean;
  uber_direct_mode: "demo" | "production";
  uber_customer_id: string;
  uber_client_id: string;
  uber_client_secret: string;
  uber_pickup_address: string;
  uber_pickup_phone: string;
  uber_pickup_name: string;
  uber_fee_mode: UberFeeMode;
  uber_fee_margin: number;
  uber_fee_margin_type: UberFeeMarginType;
  uber_free_shipping_min_order: number;
  can_offer_freight: boolean;
};

/** Strip/mask secrets before sending store Uber fields to the browser. */
export function publicUberFieldsFromStore(
  store: UberDirectStore,
): UberPublicFields {
  return {
    uber_direct_enabled: isUberDirectEnabled(store),
    uber_direct_mode: resolveUberDirectMode(store),
    uber_customer_id: String(store.uber_customer_id || "").trim(),
    uber_client_id: String(store.uber_client_id || "").trim(),
    uber_client_secret: maskSecret(store.uber_client_secret),
    uber_pickup_address: String(store.uber_pickup_address || "").trim(),
    uber_pickup_phone: String(store.uber_pickup_phone || "").trim(),
    uber_pickup_name: String(store.uber_pickup_name || "").trim(),
    uber_fee_mode: resolveUberFeeMode(store),
    uber_fee_margin: getUberFeeMargin(store),
    uber_fee_margin_type: getUberFeeMarginType(store),
    uber_free_shipping_min_order: getUberFreeShippingMinOrder(store),
    can_offer_freight: canOfferUberDirectFreight(store),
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
    uber_customer_id: pub.uber_customer_id,
    uber_client_id: pub.uber_client_id,
    uber_client_secret: pub.uber_client_secret,
    uber_pickup_address: pub.uber_pickup_address,
    uber_pickup_phone: pub.uber_pickup_phone,
    uber_pickup_name: pub.uber_pickup_name,
    uber_fee_mode: pub.uber_fee_mode,
    uber_fee_margin: pub.uber_fee_margin,
    uber_fee_margin_type: pub.uber_fee_margin_type,
    uber_free_shipping_min_order: pub.uber_free_shipping_min_order,
  };
}

export function siteRecordWithUber(row: Record<string, unknown>): SiteRecord {
  const store = storeFromSiteRow(row);
  const baseContent = row.conteudo_json as Partial<ConteudoSite>;
  const content = mergeUberIntoConteudo(
    {
      ...(typeof baseContent === "object" && baseContent ? baseContent : {}),
    } as ConteudoSite,
    store,
  );
  const pub = publicUberFieldsFromStore(store);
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
    uber_customer_id: store.uber_customer_id,
    uber_client_id: store.uber_client_id,
    uber_client_secret: maskSecret(store.uber_client_secret),
    uber_pickup_address: store.uber_pickup_address,
    uber_pickup_phone: store.uber_pickup_phone,
    uber_pickup_name: store.uber_pickup_name,
    uber_fee_mode: pub.uber_fee_mode,
    uber_fee_margin: pub.uber_fee_margin,
    uber_fee_margin_type: pub.uber_fee_margin_type,
    uber_free_shipping_min_order: pub.uber_free_shipping_min_order,
    conteudo_json: content,
  };
}
