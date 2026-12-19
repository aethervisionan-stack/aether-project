import { randomBytes, randomUUID } from "crypto";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  claimLojaPedidoIfUnassigned,
  getLojaPedido,
  latestOrderArchive,
  listLojaPedidoPayloads,
  releaseLojaPedidoAssignment,
  skipLojaPedidoForDriver,
  upsertLojaPedido,
} from "@/lib/saas/loja-pedidos-store";
import {
  driverAccessOk,
  isDeliveredToday,
  isOutForDelivery,
  listPartnerVisibleOrders,
  loadDriverSite,
  orderPayloadPaid,
  startOfSaoPauloDay,
  type DriverOrder,
} from "@/lib/saas/entregador-portal";
import {
  sanitizeDomainSlug,
  storefrontSlugFromDominio,
} from "@/lib/saas/domain";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export type PartnerDriver = ConteudoSite["entregadores_parceiros"][number];

export const DRIVER_SESSION_COOKIE = "myn_entregador_sessao";
export const DRIVER_SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export function driverSessionCookie(session: string) {
  return {
    name: DRIVER_SESSION_COOKIE,
    value: session,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DRIVER_SESSION_MAX_AGE,
  };
}

function sessionExpiryIso() {
  return new Date(Date.now() + DRIVER_SESSION_MAX_AGE * 1000).toISOString();
}

function newDriverSession(siteId: string) {
  return `${siteId}.${randomBytes(24).toString("hex")}`;
}

function sessionStillValid(exp: string) {
  if (!exp) return true;
  const ms = Date.parse(exp);
  return Number.isFinite(ms) && ms > Date.now();
}

function withIssuedSession(
  content: ConteudoSite,
  session: string,
  kind: "loja" | "parceiro",
  driverId: string,
): ConteudoSite {
  const exp = sessionExpiryIso();
  const kept = content.entregador_sessoes.filter((row) => row.token !== session);
  return {
    ...content,
    entregador_sessoes: [
      ...kept,
      { token: session, exp, kind, driverId },
    ].slice(-40),
  };
}

export function digitsPhone(raw: unknown): string {
  return String(raw || "").replace(/\D+/g, "").slice(0, 15);
}

export function phonesMatch(left: unknown, right: unknown): boolean {
  const a = phoneKey(left);
  const b = phoneKey(right);
  return Boolean(a) && a === b;
}

function phoneKey(raw: unknown): string {
  let digits = digitsPhone(raw);
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  return digits;
}

export function partnerPin(raw: unknown): string {
  return String(raw || "").replace(/\D+/g, "").slice(0, 6);
}

export function publicPartner(driver: PartnerDriver) {
  return {
    id: driver.id,
    nome: driver.nome,
    whatsapp: driver.whatsapp,
    pix: driver.pix,
    status: driver.status,
    online: driver.online,
    createdAt: driver.createdAt,
  };
}

async function readSiteContent(siteId: string): Promise<ConteudoSite | null> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data, error } = await supabase
    .from("sites")
    .select("conteudo_json, cidade, estilo")
    .eq("id", siteId)
    .maybeSingle();
  if (error || !data) return null;
  return withContentDefaults(data.conteudo_json as Partial<ConteudoSite>, {
    cidade: String(data.cidade || ""),
    estilo: data.estilo,
  });
}

async function writeSiteContent(siteId: string, content: ConteudoSite): Promise<void> {
  const archive = await latestOrderArchive(siteId);
  const next: ConteudoSite = {
    ...content,
    loja_pedidos_arquivo: archive.map((row) => ({
      id: row.id,
      payload: row.payload,
      updated_at: row.updated_at,
    })),
  };
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { error } = await supabase
    .from("sites")
    .update({ conteudo_json: next })
    .eq("id", siteId);
  if (error) throw error;
  await mirrorPartnersTable(siteId, next.entregadores_parceiros);
}

async function mirrorPartnersTable(siteId: string, drivers: PartnerDriver[]) {
  try {
    const supabase = getSupabaseAdmin();
    for (const driver of drivers) {
      await supabase.from("entregadores_parceiros").upsert(
        {
          id: driver.id,
          site_id: siteId,
          nome: driver.nome,
          whatsapp: driver.whatsapp,
          pin: driver.pin,
          pix: driver.pix,
          status: driver.status,
          online: driver.online,
          session_token: driver.session_token,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
    }
  } catch {
    /* a loja continua no JSONB se a tabela ainda não existir */
  }
}

export async function registerPartnerDriver(input: {
  slug: string;
  nome: string;
  whatsapp: string;
  pin: string;
  pix: string;
}): Promise<{ status: PartnerDriver["status"]; storeName: string }> {
  const loaded = await loadDriverSite(input.slug);
  if (!loaded) throw new Error("Loja não encontrada.");
  const nome = input.nome.trim().slice(0, 80);
  const whatsapp = digitsPhone(input.whatsapp);
  const pin = partnerPin(input.pin);
  const pix = input.pix.trim().slice(0, 80);
  if (nome.length < 3) throw new Error("Informe o nome completo.");
  if (whatsapp.length < 10) throw new Error("Informe um WhatsApp válido.");
  if (pin.length < 4) throw new Error("O PIN precisa ter de 4 a 6 dígitos.");
  if (!pix) throw new Error("Informe a chave Pix para receber os acertos.");

  const content = await readSiteContent(loaded.site.id);
  if (!content) throw new Error("Loja não encontrada.");
  const existing = content.entregadores_parceiros.find(
    (row) => row.whatsapp === whatsapp,
  );
  if (existing) {
    throw new Error("Esse WhatsApp já pediu vínculo nesta loja. Entre com o PIN.");
  }
  const driver: PartnerDriver = {
    id: randomUUID(),
    nome,
    whatsapp,
    pin,
    pix,
    status: "pendente",
    online: false,
    session_token: "",
    session_exp: "",
    createdAt: new Date().toISOString(),
    acerto_pago_em: "",
  };
  await writeSiteContent(loaded.site.id, {
    ...content,
    entregadores_parceiros: [...content.entregadores_parceiros, driver],
  });
  return { status: driver.status, storeName: loaded.site.nome_empresa };
}

export async function registerMerchantDriver(
  siteId: string,
  input: { nome: string; whatsapp: string; pin: string; pix?: string },
): Promise<PartnerDriver> {
  const nome = input.nome.trim().slice(0, 80);
  const whatsapp = digitsPhone(input.whatsapp);
  const pin = partnerPin(input.pin);
  const pix = String(input.pix || "").trim().slice(0, 80);
  if (nome.length < 3) throw new Error("Informe o nome do motoboy.");
  if (whatsapp.length < 10) throw new Error("Informe um WhatsApp válido.");
  if (pin.length < 4) throw new Error("O PIN precisa ter de 4 a 6 dígitos.");

  const content = await readSiteContent(siteId);
  if (!content) throw new Error("Loja não encontrada.");
  const existing = content.entregadores_parceiros.find(
    (row) => row.whatsapp === whatsapp,
  );
  if (existing) {
    throw new Error("Esse WhatsApp já está vinculado nesta loja.");
  }
  const driver: PartnerDriver = {
    id: randomUUID(),
    nome,
    whatsapp,
    pin,
    pix,
    status: "aprovado",
    online: false,
    session_token: "",
    session_exp: "",
    createdAt: new Date().toISOString(),
    acerto_pago_em: "",
  };
  await writeSiteContent(siteId, {
    ...content,
    entregadores_parceiros: [...content.entregadores_parceiros, driver],
  });
  return driver;
}

export async function assignOrderToPartnerDriver(
  siteId: string,
  orderId: string,
  driverId: string,
): Promise<void> {
  const content = await readSiteContent(siteId);
  if (!content) throw new Error("Loja não encontrada.");
  const stored = await getLojaPedido(orderId, siteId);
  if (!stored || stored.site_id !== siteId) {
    throw new Error("Pedido não encontrado.");
  }
  if (String(stored.payload.fulfillment || "delivery") === "pickup") {
    throw new Error("Pedido de retirada não vai para motoboy.");
  }
  if (!driverId) {
    const released = await releaseLojaPedidoAssignment({ id: orderId, siteId });
    if (released !== "released") throw new Error("Pedido não encontrado.");
    return;
  }
  const driver = content.entregadores_parceiros.find((row) => row.id === driverId);
  if (!driver || driver.status !== "aprovado") {
    throw new Error("Escolha um motoboy aprovado desta loja.");
  }
  const payload = { ...stored.payload };
  payload.entregador_id = driver.id;
  payload.entregador_nome = driver.nome;
  payload.updatedAt = new Date().toISOString();
  await upsertLojaPedido({
    id: orderId,
    siteId,
    payload,
    updatedAt: String(payload.updatedAt),
  });
}

export async function loginPartnerDriver(input: {
  slug: string;
  whatsapp: string;
  pin: string;
}): Promise<{
  session: string;
  slug: string;
  storeName: string;
  driver: ReturnType<typeof publicPartner>;
}> {
  const loaded = await loadDriverSite(input.slug);
  if (!loaded) throw new Error("Loja não encontrada.");
  const whatsapp = digitsPhone(input.whatsapp);
  const pin = partnerPin(input.pin);
  const content = await readSiteContent(loaded.site.id);
  if (!content) throw new Error("Loja não encontrada.");
  const driver = whatsapp
    ? content.entregadores_parceiros.find(
        (row) => phonesMatch(row.whatsapp, whatsapp) && row.pin === pin,
      )
    : undefined;
  if (!driver) {
    if (driverAccessOk(content, { pin: input.pin })) {
      const store = await openStoreDriverSession({
        slug: input.slug,
        pin: input.pin,
      });
      return {
        ...store,
        driver: publicPartner(storeFleetDriver()),
      };
    }
    throw new Error("WhatsApp ou PIN inválido.");
  }
  if (driver.status === "pendente") {
    throw new Error("Seu cadastro ainda aguarda aprovação do lojista.");
  }
  if (driver.status !== "aprovado") {
    throw new Error("Seu vínculo com esta loja está pausado.");
  }
  const session = newDriverSession(loaded.site.id);
  const exp = sessionExpiryIso();
  const nextDrivers = content.entregadores_parceiros.map((row) =>
    row.id === driver.id
      ? { ...row, session_token: session, session_exp: exp, online: true }
      : row,
  );
  await writeSiteContent(
    loaded.site.id,
    withIssuedSession(
      { ...content, entregadores_parceiros: nextDrivers },
      session,
      "parceiro",
      driver.id,
    ),
  );
  return {
    session,
    slug:
      storefrontSlugFromDominio(String(loaded.site.dominio || "")) ||
      sanitizeDomainSlug(String(loaded.site.slug || "")) ||
      input.slug,
    storeName: loaded.site.nome_empresa,
    driver: publicPartner({ ...driver, online: true, session_token: session }),
  };
}

export async function partnerFromSession(session: string): Promise<{
  siteId: string;
  slug: string;
  storeName: string;
  content: ConteudoSite;
  driver: PartnerDriver;
} | null> {
  const token = String(session || "").trim();
  const split = token.indexOf(".");
  if (split < 1) return null;
  const siteId = token.slice(0, split);
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data, error } = await supabase
    .from("sites")
    .select("id, dominio, nome_empresa, cidade, estilo, conteudo_json")
    .eq("id", siteId)
    .maybeSingle();
  if (error || !data) return null;
  const content = withContentDefaults(data.conteudo_json as Partial<ConteudoSite>, {
    cidade: String(data.cidade || ""),
    estilo: data.estilo,
  });
  const listed = content.entregador_sessoes.find((item) => item.token === token);
  const driver = content.entregadores_parceiros.find(
    (item) =>
      item.session_token &&
      item.session_token === token &&
      sessionStillValid(item.session_exp || listed?.exp || ""),
  );
  if (!driver) return null;
  if (listed && !sessionStillValid(listed.exp)) return null;
  const slug =
    storefrontSlugFromDominio(String(data.dominio || "")) ||
    sanitizeDomainSlug(String(data.nome_empresa || ""));
  return {
    siteId: String(data.id),
    slug,
    storeName: String(data.nome_empresa || "Loja"),
    content,
    driver,
  };
}

export function driverCanReceive(
  content: ConteudoSite,
  driver: PartnerDriver,
): boolean {
  if (driver.status !== "aprovado" || !driver.online) return false;
  if (!content.roteamento_automatico) return true;
  if (content.roteamento_modo === "principal") {
    return content.motoboy_principal_id === driver.id;
  }
  return true;
}

export function isReleasedPaidOrder(order: DriverOrder): boolean {
  if (order.fulfillment === "pickup") return false;
  const fs = order.fulfillment_status.toLowerCase();
  const fila = order.fila_status.toLowerCase();
  if (
    fs === "delivered" ||
    fs === "concluido" ||
    fs === "done" ||
    fila === "concluido" ||
    fila === "aguardando_pagamento" ||
    fs === "aguardando_pagamento"
  ) {
    return false;
  }
  return true;
}

function skippedBy(order: DriverOrder, driverId: string, payload?: Record<string, unknown>): boolean {
  const raw = payload?.fila_pulada_por;
  if (!Array.isArray(raw)) return false;
  return raw.map((row) => String(row || "").trim()).includes(driverId);
}

function isQueueReady(order: DriverOrder): boolean {
  const tipo = String(order.tipo_entrega || order.fulfillment || "").toLowerCase();
  if (tipo === "pickup" || tipo === "retirada") return false;
  if (!isReleasedPaidOrder(order) && !isOutForDelivery(order)) return false;
  return isOutForDelivery(order) || order.fulfillment_status.toLowerCase() === "ready";
}

export async function partnerQueueBoard(
  siteId: string,
  driver: PartnerDriver,
): Promise<{ mine: DriverOrder[]; queue: DriverOrder[] }> {
  if (driver.status !== "aprovado") return { mine: [], queue: [] };
  const payloads = await listLojaPedidoPayloads(siteId);
  const mine: DriverOrder[] = [];
  const queue: DriverOrder[] = [];
  for (const payload of payloads) {
    const order = toDriverOrderSafe(payload);
    if (!order) continue;
    if (
      !orderPayloadPaid(payload) &&
      !isOutForDelivery({
        ...order,
        status: String(payload.status || ""),
        tipo_entrega: String(payload.tipo_entrega || payload.fulfillment || ""),
      })
    ) {
      continue;
    }
    const assigned = String(order.entregador_id || "").trim();
    if (assigned === driver.id && isReleasedPaidOrder(order)) {
      mine.push(order);
      continue;
    }
    if (assigned) continue;
    if (!driver.online) continue;
    if (!isQueueReady(order)) continue;
    if (skippedBy(order, driver.id, payload)) continue;
    queue.push(order);
  }
  return { mine, queue };
}

function toDriverOrderSafe(payload: Record<string, unknown>): DriverOrder | null {
  const id = String(payload.id || "").trim();
  if (!id) return null;
  return {
    id,
    customerName: String(payload.customerName || "Cliente"),
    whatsapp: String(payload.whatsapp || ""),
    address: String(payload.address || ""),
    total: Number(payload.total) || 0,
    fee: Number(payload.valorFrete99 ?? payload.valorFreteUber) || 0,
    payMethod: String(payload.payMethod || ""),
    paidOnline:
      (payload.pagamento_confirmado === true ||
        String(payload.status || "").toLowerCase() === "paid") &&
      ["pix", "card"].includes(String(payload.payMethod || "").toLowerCase()),
    changeFor: Number(payload.changeFor) || 0,
    createdAt: String(payload.createdAt || ""),
    deliveredAt: String(payload.deliveredAt || ""),
    fulfillment: String(payload.fulfillment || payload.tipo_entrega || "delivery"),
    fulfillment_status: String(payload.fulfillment_status || payload.status || ""),
    fila_status: String(payload.fila_status || ""),
    status: String(payload.status || ""),
    tipo_entrega: String(payload.tipo_entrega || payload.fulfillment || "delivery"),
    entregador_id: String(payload.entregador_id || ""),
    isDemo:
      payload.isDemo === true ||
      id === "DEMO-01" ||
      String(payload.external_source || "") === "DEMO",
  };
}

export async function ordersForPartner(
  siteId: string,
  content: ConteudoSite,
  driver: PartnerDriver,
): Promise<DriverOrder[]> {
  void content;
  const board = await partnerQueueBoard(siteId, driver);
  return board.mine;
}

export async function routeAcceptedDeliveryOrder(
  siteId: string,
  orderId: string,
): Promise<void> {
  const content = await readSiteContent(siteId);
  if (!content?.roteamento_automatico) return;
  const stored = await getLojaPedido(orderId, siteId);
  if (!stored || stored.site_id !== siteId) return;
  const payload = { ...stored.payload };
  if (String(payload.fulfillment || "delivery") === "pickup") return;
  const paid =
    payload.pagamento_confirmado === true ||
    String(payload.status || "").toLowerCase() === "paid" ||
    String(payload.status || "").toLowerCase() === "entrega" ||
    String(payload.status || "").toLowerCase() === "saiu_para_entrega";
  if (!paid) return;

  if (content.roteamento_modo === "principal") {
    const principal = content.entregadores_parceiros.find(
      (driver) =>
        driver.id === content.motoboy_principal_id && driver.status === "aprovado",
    );
    if (!principal) return;
    payload.entregador_id = principal.id;
    payload.entregador_nome = principal.nome;
  } else {
    payload.entregador_id = "";
    payload.entregador_nome = "";
  }
  payload.updatedAt = new Date().toISOString();
  await upsertLojaPedido({
    id: orderId,
    siteId,
    payload,
    updatedAt: String(payload.updatedAt),
    clearAssignment: !String(payload.entregador_id || "").trim(),
  });
}

export function settlementForDriver(
  orders: DriverOrder[],
  driverId: string,
  paidAt = "",
) {
  const start = startOfSaoPauloDay();
  const paidMs = Date.parse(paidAt);
  const done = orders.filter((order) => {
    const assigned = String(
      (order as DriverOrder & { entregador_id?: string }).entregador_id || "",
    );
    return (
      assigned === driverId &&
      !order.isDemo &&
      isDeliveredToday(order, start)
    );
  });
  const unpaid = done.filter((order) => {
    if (!Number.isFinite(paidMs)) return true;
    const stamp = Date.parse(order.deliveredAt || order.createdAt || "");
    return !Number.isFinite(stamp) || stamp > paidMs;
  });
  const taxas = unpaid.reduce((sum, order) => sum + (Number(order.fee) || 0), 0);
  return {
    corridasHoje: done.length,
    taxasHoje: Number(taxas.toFixed(2)),
  };
}

export async function markPartnerSettlementPaid(
  siteId: string,
  driverId: string,
): Promise<ConteudoSite | null> {
  const content = await readSiteContent(siteId);
  if (!content) return null;
  const paidAt = new Date().toISOString();
  const next: ConteudoSite = {
    ...content,
    entregadores_parceiros: content.entregadores_parceiros.map((row) =>
      row.id === driverId ? { ...row, acerto_pago_em: paidAt } : row,
    ),
  };
  await writeSiteContent(siteId, next);
  return next;
}

export async function setPartnerOnline(
  session: string,
  online: boolean,
): Promise<PartnerDriver | null> {
  const found = await partnerFromSession(session);
  if (!found || found.driver.status !== "aprovado") return null;
  const nextDrivers = found.content.entregadores_parceiros.map((row) =>
    row.id === found.driver.id ? { ...row, online } : row,
  );
  await writeSiteContent(found.siteId, {
    ...found.content,
    entregadores_parceiros: nextDrivers,
  });
  const updatedAt = new Date().toISOString();
  try {
    const supabase = getSupabaseAdmin({ cache: "no-store" });
    await supabase
      .from("entregadores_parceiros")
      .update({ online, updated_at: updatedAt })
      .eq("id", found.driver.id)
      .eq("site_id", found.siteId);
  } catch {
    /* o JSONB da loja já guarda o status se a tabela ainda não existir */
  }
  return { ...found.driver, online };
}

export async function confirmPartnerDelivery(
  session: string,
  orderId: string,
): Promise<DriverOrder | null> {
  const found = await partnerFromSession(session);
  if (!found || found.driver.status !== "aprovado") return null;
  const stored = await getLojaPedido(orderId, found.siteId);
  if (!stored || stored.site_id !== found.siteId) return null;
  const board = await partnerQueueBoard(found.siteId, found.driver);
  if (!board.mine.some((order) => order.id === orderId)) return null;
  const payload = { ...stored.payload };
  const deliveredAt = new Date().toISOString();
  payload.fulfillment_status = "delivered";
  payload.fila_status = "concluido";
  payload.status = "concluido";
  payload.visualizado = true;
  payload.deliveredAt = deliveredAt;
  payload.updatedAt = deliveredAt;
  payload.entregador_id = found.driver.id;
  payload.entregador_nome = found.driver.nome;
  const write = await upsertLojaPedido({
    id: orderId,
    siteId: found.siteId,
    payload,
    updatedAt: deliveredAt,
  });
  if (!write) return null;
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  await supabase.from("loja_pedido_status").upsert(
    {
      id: orderId,
      site_id: found.siteId,
      etapa: "entregue",
      fulfillment: "delivery",
      updated_at: deliveredAt,
    },
    { onConflict: "id" },
  );
  const orders = await listPartnerVisibleOrders(found.siteId);
  return orders.find((order) => order.id === orderId) || null;
}

export const STORE_FLEET_DRIVER_ID = "loja";

export function storeFleetDriver(): PartnerDriver {
  return {
    id: STORE_FLEET_DRIVER_ID,
    nome: "Entregador da loja",
    whatsapp: "",
    pin: "",
    pix: "",
    status: "aprovado",
    online: true,
    session_token: "",
    session_exp: "",
    createdAt: "",
    acerto_pago_em: "",
  };
}

async function queueActorFromSession(session: string): Promise<{
  siteId: string;
  driver: PartnerDriver;
  requireOnline: boolean;
} | null> {
  const partner = await partnerFromSession(session);
  if (partner) {
    if (partner.driver.status !== "aprovado") return null;
    return { siteId: partner.siteId, driver: partner.driver, requireOnline: true };
  }
  const store = await storeSessionSite(session);
  if (!store) return null;
  return { siteId: store.siteId, driver: storeFleetDriver(), requireOnline: false };
}

export async function claimPartnerOrder(
  session: string,
  orderId: string,
): Promise<{ ok: true } | { ok: false; taken: boolean; error: string }> {
  const found = await queueActorFromSession(session);
  if (!found) {
    return { ok: false, taken: false, error: "Sessão inválida." };
  }
  if (found.requireOnline && !found.driver.online) {
    return { ok: false, taken: false, error: "Fique online para pegar entregas da fila." };
  }
  const stored = await getLojaPedido(orderId, found.siteId);
  if (!stored || stored.site_id !== found.siteId) {
    return { ok: false, taken: false, error: "Pedido não encontrado." };
  }
  const board = await partnerQueueBoard(found.siteId, found.driver);
  const alreadyMine = board.mine.some((order) => order.id === orderId);
  if (alreadyMine) return { ok: true };
  if (!board.queue.some((order) => order.id === orderId)) {
    const assigned = String(stored.payload.entregador_id || "").trim();
    if (assigned && assigned !== found.driver.id) {
      return {
        ok: false,
        taken: true,
        error: "Ops! Outro entregador acabou de pegar este pedido",
      };
    }
    return { ok: false, taken: false, error: "Este pedido não está disponível na fila." };
  }
  const result = await claimLojaPedidoIfUnassigned({
    id: orderId,
    siteId: found.siteId,
    driverId: found.driver.id,
    driverName: found.driver.nome,
  });
  if (result === "claimed") return { ok: true };
  if (result === "taken") {
    return {
      ok: false,
      taken: true,
      error: "Ops! Outro entregador acabou de pegar este pedido",
    };
  }
  return { ok: false, taken: false, error: "Pedido não encontrado." };
}

export async function skipPartnerOrder(
  session: string,
  orderId: string,
): Promise<boolean> {
  const found = await queueActorFromSession(session);
  if (!found) return false;
  return skipLojaPedidoForDriver({
    id: orderId,
    siteId: found.siteId,
    driverId: found.driver.id,
  });
}

export async function releasePartnerOrder(
  session: string,
  orderId: string,
): Promise<boolean> {
  const found = await queueActorFromSession(session);
  if (!found) return false;
  const released = await releaseLojaPedidoAssignment({
    id: orderId,
    siteId: found.siteId,
    driverId: found.driver.id,
  });
  return released === "released";
}

export async function updatePartnerLink(
  siteId: string,
  driverId: string,
  status: "aprovado" | "pausado",
): Promise<ConteudoSite | null> {
  const content = await readSiteContent(siteId);
  if (!content) return null;
  const next: ConteudoSite = {
    ...content,
    entregadores_parceiros: content.entregadores_parceiros.map((row) =>
      row.id === driverId
        ? {
            ...row,
            status,
            online: status === "aprovado" ? row.online : false,
            session_token: status === "aprovado" ? row.session_token : "",
            session_exp: status === "aprovado" ? row.session_exp : "",
          }
        : row,
    ),
  };
  await writeSiteContent(siteId, next);
  return next;
}

export async function saveRouting(
  siteId: string,
  input: {
    roteamento_automatico: boolean;
    roteamento_modo: "todos_online" | "principal";
    motoboy_principal_id: string;
  },
): Promise<ConteudoSite | null> {
  const content = await readSiteContent(siteId);
  if (!content) return null;
  const next: ConteudoSite = {
    ...content,
    roteamento_automatico: input.roteamento_automatico,
    roteamento_modo: input.roteamento_modo,
    motoboy_principal_id: input.motoboy_principal_id,
  };
  await writeSiteContent(siteId, next);
  return next;
}

export async function removePartnerDriver(
  siteId: string,
  driverId: string,
): Promise<ConteudoSite | null> {
  const content = await readSiteContent(siteId);
  if (!content) return null;
  const next: ConteudoSite = {
    ...content,
    entregadores_parceiros: content.entregadores_parceiros.filter(
      (row) => row.id !== driverId,
    ),
    entregador_sessoes: content.entregador_sessoes.filter(
      (row) => row.driverId !== driverId,
    ),
    motoboy_principal_id:
      content.motoboy_principal_id === driverId ? "" : content.motoboy_principal_id,
  };
  await writeSiteContent(siteId, next);
  return next;
}

export async function openStoreDriverSession(input: {
  slug: string;
  pin?: string;
  token?: string;
}): Promise<{ session: string; slug: string; storeName: string }> {
  const loaded = await loadDriverSite(input.slug);
  if (!loaded) throw new Error("Loja não encontrada.");
  if (!driverAccessOk(loaded.content, input)) {
    throw new Error("PIN ou link inválido.");
  }
  const content = await readSiteContent(loaded.site.id);
  if (!content) throw new Error("Loja não encontrada.");
  const session = newDriverSession(loaded.site.id);
  await writeSiteContent(
    loaded.site.id,
    withIssuedSession(content, session, "loja", ""),
  );
  return {
    session,
    slug:
      storefrontSlugFromDominio(String(loaded.site.dominio || "")) ||
      sanitizeDomainSlug(String(loaded.site.slug || "")) ||
      input.slug,
    storeName: loaded.site.nome_empresa,
  };
}

export async function storeSessionSite(session: string): Promise<{
  siteId: string;
  slug: string;
  storeName: string;
  content: ConteudoSite;
} | null> {
  const token = String(session || "").trim();
  const split = token.indexOf(".");
  if (split < 1) return null;
  const siteId = token.slice(0, split);
  const content = await readSiteContent(siteId);
  if (!content) return null;
  const listed = content.entregador_sessoes.find(
    (item) => item.token === token && item.kind === "loja" && sessionStillValid(item.exp),
  );
  if (!listed) return null;
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data } = await supabase
    .from("sites")
    .select("id, dominio, nome_empresa")
    .eq("id", siteId)
    .maybeSingle();
  if (!data) return null;
  const slug =
    storefrontSlugFromDominio(String(data.dominio || "")) ||
    sanitizeDomainSlug(String(data.nome_empresa || ""));
  return {
    siteId,
    slug,
    storeName: String(data.nome_empresa || "Loja"),
    content,
  };
}

export async function confirmStoreSessionDelivery(session: string, orderId: string) {
  const found = await storeSessionSite(session);
  if (!found) return null;
  const board = await partnerQueueBoard(found.siteId, storeFleetDriver());
  if (!board.mine.some((order) => order.id === orderId)) return null;
  const stored = await getLojaPedido(orderId, found.siteId);
  if (!stored || stored.site_id !== found.siteId) return null;
  const payload = { ...stored.payload };
  const deliveredAt = new Date().toISOString();
  payload.fulfillment_status = "delivered";
  payload.fila_status = "concluido";
  payload.status = "concluido";
  payload.visualizado = true;
  payload.deliveredAt = deliveredAt;
  payload.updatedAt = deliveredAt;
  payload.entregador_id = STORE_FLEET_DRIVER_ID;
  payload.entregador_nome = "Entregador da loja";
  const write = await upsertLojaPedido({
    id: orderId,
    siteId: found.siteId,
    payload,
    updatedAt: deliveredAt,
  });
  if (!write) return null;
  const orders = await listPartnerVisibleOrders(found.siteId);
  return orders.find((order) => order.id === orderId) || null;
}

export async function merchantPartnerBoard(siteId: string) {
  const content = await readSiteContent(siteId);
  if (!content) return null;
  const orders = await listPartnerVisibleOrders(siteId);
  return {
    content,
    drivers: content.entregadores_parceiros.map((driver) => ({
      ...publicPartner(driver),
      pin: driver.pin,
      ...settlementForDriver(orders, driver.id, driver.acerto_pago_em),
    })),
  };
}
