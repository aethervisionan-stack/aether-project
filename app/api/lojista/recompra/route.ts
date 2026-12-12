import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { listSiteOrdersBySiteId, type SiteOrder } from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RecompraOrder = {
  id: string;
  customerName: string;
  phone: string;
  items: { nome: string; qty: number }[];
  total: number;
  createdAt: string;
};

async function resolveOwnerSiteId(
  requestedId?: string,
): Promise<{ siteId: string } | { error: string; status: number }> {
  const supabase = getSupabaseAdmin();
  const want = String(requestedId || "").trim();

  try {
    const auth = await createSupabaseServerClient();
    const { data: userData } = await auth.auth.getUser();
    const user = userData.user;
    if (user) {
      if (want) {
        const { data } = await supabase
          .from("sites")
          .select("id, owner_id, owner_email, conteudo_json")
          .eq("id", want)
          .maybeSingle();
        if (!data) return { error: "Loja não encontrada.", status: 404 };
        const c = withContentDefaults(
          data.conteudo_json as Partial<ConteudoSite>,
          {},
        );
        const email = String(user.email || "").toLowerCase();
        const owns =
          String(data.owner_id || "") === user.id ||
          c.owner_id === user.id ||
          (email &&
            (String(data.owner_email || "").toLowerCase() === email ||
              c.owner_email.toLowerCase() === email));
        if (!owns) return { error: "Sem permissão nesta loja.", status: 403 };
        return { siteId: String(data.id) };
      }
      const { data } = await supabase
        .from("sites")
        .select("id")
        .eq("owner_id", user.id)
        .limit(1)
        .maybeSingle();
      if (data?.id) return { siteId: String(data.id) };
    }
  } catch {
    /* cookie do painel abaixo */
  }

  const session = await readPainelSessionFromCookies();
  if (session?.siteId) {
    if (want && want !== session.siteId) {
      return { error: "Sem permissão nesta loja.", status: 403 };
    }
    return { siteId: session.siteId };
  }

  return { error: "Não autenticado.", status: 401 };
}

function digits(value: unknown): string {
  return String(value || "").replace(/\D+/g, "");
}

function nationalPhone(value: unknown): string {
  const phone = digits(value);
  if (phone.startsWith("55") && phone.length > 11) return phone.slice(2);
  return phone;
}

function samePhone(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const na = a.startsWith("55") && a.length > 11 ? a.slice(2) : a;
  const nb = b.startsWith("55") && b.length > 11 ? b.slice(2) : b;
  return na === nb;
}

function isCustomerPhone(raw: string, storePhone: string): boolean {
  const phone = nationalPhone(raw);
  if (phone.length < 10) return false;
  if (samePhone(phone, storePhone)) return false;
  return true;
}

function pickCustomerPhone(payload: Record<string, unknown>, storePhone: string): string {
  const buyer =
    payload.buyer && typeof payload.buyer === "object"
      ? (payload.buyer as Record<string, unknown>)
      : {};
  const candidates = [
    payload.customerWhatsapp,
    payload.customerPhone,
    payload.buyerPhone,
    payload.telefone,
    payload.phone,
    buyer.phone,
    buyer.whatsapp,
    payload.whatsapp,
  ];
  for (const candidate of candidates) {
    const phone = nationalPhone(candidate);
    if (isCustomerPhone(phone, storePhone)) return phone;
  }
  return "";
}

function isConfirmed(payload: Record<string, unknown>): boolean {
  if (payload.pagamento_confirmado === true) return true;
  if (String(payload.status || "") === "paid") return true;
  if (String(payload.paidAt || "").trim()) return true;
  const fila = String(payload.fila_status || "");
  return (
    fila === "novo" ||
    fila === "em_preparo" ||
    fila === "em_rota" ||
    fila === "concluido"
  );
}

function itemsOf(payload: Record<string, unknown>): { nome: string; qty: number }[] {
  if (!Array.isArray(payload.items)) return [];
  return payload.items
    .map((row) => {
      const item = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
      const nome = String(item.nome || "").trim();
      const qty = Math.max(1, Number(item.qty) || 1);
      return nome ? { nome, qty } : null;
    })
    .filter((item): item is { nome: string; qty: number } => Boolean(item));
}

function fromPayload(
  payload: Record<string, unknown>,
  storePhone: string,
  fallbackCreatedAt: string,
): RecompraOrder | null {
  if (!isConfirmed(payload)) return null;
  const id = String(payload.id || "").trim();
  if (!id) return null;
  const total = Number(payload.total);
  return {
    id,
    customerName: String(payload.customerName || "").trim() || "Cliente",
    phone: pickCustomerPhone(payload, storePhone),
    items: itemsOf(payload),
    total: Number.isFinite(total) ? total : 0,
    createdAt: String(payload.createdAt || fallbackCreatedAt || "").trim(),
  };
}

function fromMemory(order: SiteOrder, storePhone: string): RecompraOrder | null {
  return fromPayload(order as unknown as Record<string, unknown>, storePhone, order.createdAt);
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const resolved = await resolveOwnerSiteId(
      url.searchParams.get("siteId") || url.searchParams.get("store_id") || undefined,
    );
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
    }

    const supabase = getSupabaseAdmin({ cache: "no-store" });
    const { data: siteRow } = await supabase
      .from("sites")
      .select("whatsapp, conteudo_json")
      .eq("id", resolved.siteId)
      .maybeSingle();
    const siteRecord = siteRow as {
      whatsapp?: string;
      conteudo_json?: { whatsapp?: string };
    } | null;
    const storePhone = nationalPhone(
      siteRecord?.whatsapp || siteRecord?.conteudo_json?.whatsapp || "",
    );

    const byId = new Map<string, RecompraOrder>();
    const seenWithoutPhone = new Set<string>();
    let confirmedWithoutPhone = 0;

    const { data, error } = await supabase
      .from("loja_pedidos")
      .select("payload, created_at")
      .eq("site_id", resolved.siteId)
      .order("created_at", { ascending: false })
      .limit(1000);

    const missingTable = Boolean(
      error && /does not exist|schema cache|42P01/i.test(error.message),
    );
    if (error && !missingTable) {
      console.error("[recompra]", error.message);
      return NextResponse.json(
        { error: "Não foi possível ler os pedidos da loja." },
        { status: 500 },
      );
    }

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        const raw = (row as { payload?: unknown; created_at?: string }).payload;
        const payload =
          raw && typeof raw === "object"
            ? (raw as Record<string, unknown>)
            : null;
        if (!payload) continue;
        const siteOf = String(payload.siteId || payload.site_id || payload.store_id || "");
        if (siteOf && siteOf !== resolved.siteId) continue;
        const createdAt = String(
          (row as { created_at?: string }).created_at || "",
        );
        const order = fromPayload(payload, storePhone, createdAt);
        if (!order) continue;
        if (!order.phone) {
          if (!seenWithoutPhone.has(order.id)) {
            seenWithoutPhone.add(order.id);
            confirmedWithoutPhone += 1;
          }
          continue;
        }
        byId.set(order.id, order);
      }
    }

    for (const memory of listSiteOrdersBySiteId(resolved.siteId)) {
      const order = fromMemory(memory, storePhone);
      if (!order) continue;
      if (!order.phone) {
        if (!byId.has(order.id) && !seenWithoutPhone.has(order.id)) {
          seenWithoutPhone.add(order.id);
          confirmedWithoutPhone += 1;
        }
        continue;
      }
      byId.set(order.id, order);
    }

    const namesByPhone = new Map<string, Set<string>>();
    for (const order of byId.values()) {
      const names = namesByPhone.get(order.phone) || new Set<string>();
      const name = order.customerName.trim().toLowerCase();
      if (name && name !== "cliente") names.add(name);
      namesByPhone.set(order.phone, names);
    }
    const sharedStoreLines = new Set(
      Array.from(namesByPhone.entries())
        .filter(([, names]) => names.size >= 3)
        .map(([phone]) => phone),
    );
    if (sharedStoreLines.size > 0) {
      for (const [id, order] of Array.from(byId.entries())) {
        if (!sharedStoreLines.has(order.phone)) continue;
        byId.delete(id);
        if (!seenWithoutPhone.has(id)) {
          seenWithoutPhone.add(id);
          confirmedWithoutPhone += 1;
        }
      }
    }

    const orders = Array.from(byId.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );

    return NextResponse.json({
      ok: true,
      orders,
      confirmedWithoutPhone,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao ler clientes";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
