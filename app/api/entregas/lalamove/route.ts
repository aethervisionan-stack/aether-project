import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import {
  getSiteOrder,
  patchSiteOrder,
} from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";
import {
  createLalamoveDelivery,
  createLalamoveQuote,
  isLalamoveConfigured,
  isLalamoveEnabled,
  storeFromSiteRow,
} from "@/services/lalamove";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function loadSite(siteId: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sites")
    .select("*")
    .eq("id", siteId)
    .maybeSingle();
  if (error || !data) return null;
  return data as Record<string, unknown>;
}

async function assertOwner(siteId: string): Promise<
  { ok: true } | { ok: false; status: number; error: string }
> {
  try {
    const auth = await createSupabaseServerClient();
    const { data: userData } = await auth.auth.getUser();
    const user = userData.user;
    if (user) {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("sites")
        .select("id, owner_id, owner_email, conteudo_json")
        .eq("id", siteId)
        .maybeSingle();
      if (!data) return { ok: false, status: 404, error: "Loja não encontrada." };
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
      if (!owns) return { ok: false, status: 403, error: "Sem permissão." };
      return { ok: true };
    }
  } catch {
    /* fall through */
  }

  const session = await readPainelSessionFromCookies();
  if (session?.siteId && session.siteId === siteId) return { ok: true };
  return { ok: false, status: 401, error: "Não autenticado." };
}

/**
 * POST /api/entregas/lalamove
 * body.action: "quote" | "create"
 * Quote is public for checkout (site must have Lalamove enabled).
 * Create (dispatch) requires merchant auth OR paid order ownership flow.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "quote")
      .trim()
      .toLowerCase();
    const siteId = String(body.siteId || body.id || "").trim();
    if (!siteId) {
      return NextResponse.json({ error: "siteId obrigatório." }, { status: 400 });
    }

    const row = await loadSite(siteId);
    if (!row) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }

    const store = storeFromSiteRow(row);
    if (!isLalamoveConfigured(store)) {
      return NextResponse.json(
        { error: "Lalamove não configurado nesta loja." },
        { status: 400 },
      );
    }

    if (action === "quote") {
      if (!isLalamoveEnabled(store)) {
        return NextResponse.json(
          { error: "Lalamove desativado nesta loja." },
          { status: 400 },
        );
      }
      const pickupAddress =
        String(body.pickupAddress || store.uber_pickup_address || "").trim();
      const dropoffAddress = String(
        body.dropoffAddress || body.address || "",
      ).trim();
      const quote = await createLalamoveQuote(store, {
        pickupAddress,
        dropoffAddress,
        pickupLat: body.pickupLat ? String(body.pickupLat) : undefined,
        pickupLng: body.pickupLng ? String(body.pickupLng) : undefined,
        dropoffLat: body.dropoffLat ? String(body.dropoffLat) : undefined,
        dropoffLng: body.dropoffLng ? String(body.dropoffLng) : undefined,
        serviceType: body.serviceType ? String(body.serviceType) : "MOTORCYCLE",
      });
      if (!quote.ok) {
        return NextResponse.json(
          { ok: false, error: quote.message || "Falha na cotação." },
          { status: 400 },
        );
      }
      return NextResponse.json({
        ok: true,
        fee: quote.fee,
        feeCents: quote.feeCents,
        currency: quote.currency,
        quotationId: quote.quotationId,
        quote_id: quote.quotationId,
        quote_expires_at: quote.expiresAt,
        distanceMeters: quote.distanceMeters,
      });
    }

    if (action === "create" || action === "dispatch") {
      const owner = await assertOwner(siteId);
      const orderId = String(body.orderId || "").trim();
      let order = orderId ? getSiteOrder(orderId) : null;

      // Allow dispatch without session only when order belongs to site and is paid
      if (!owner.ok) {
        if (!order || order.siteId !== siteId || order.status !== "paid") {
          return NextResponse.json(
            { error: owner.error },
            { status: owner.status },
          );
        }
      }

      if (order && order.siteId !== siteId) {
        return NextResponse.json(
          { error: "Pedido não pertence a esta loja." },
          { status: 403 },
        );
      }

      let quotationId = String(body.quotationId || body.quote_id || "").trim();
      if (!quotationId && order) {
        const pickupAddress =
          String(store.uber_pickup_address || "").trim() ||
          String(
            (row.conteudo_json as ConteudoSite | null)?.enderecoSugestao || "",
          ).trim();
        const dropoff = String(order.address || "").trim();
        if (!pickupAddress || !dropoff) {
          return NextResponse.json(
            {
              error:
                "Informe endereço da loja e do cliente para despachar Lalamove.",
            },
            { status: 400 },
          );
        }
        const quote = await createLalamoveQuote(store, {
          pickupAddress,
          dropoffAddress: dropoff,
        });
        if (!quote.ok || !quote.quotationId) {
          return NextResponse.json(
            { ok: false, error: quote.message || "Cotação Lalamove falhou." },
            { status: 400 },
          );
        }
        quotationId = quote.quotationId;
      }

      const content = withContentDefaults(
        row.conteudo_json as Partial<ConteudoSite>,
        {
          cidade: String(row.cidade || ""),
          estilo: row.estilo as
            | "Moderno Escuro"
            | "Limpo Corporativo"
            | "Acolhedor Local"
            | undefined,
        },
      );

      const delivery = await createLalamoveDelivery(store, {
        quotationId,
        senderName:
          String(body.senderName || store.uber_pickup_name || row.nome_empresa || "") ||
          "Loja",
        senderPhone:
          String(
            body.senderPhone ||
              store.uber_pickup_phone ||
              row.whatsapp ||
              content.owner_phone ||
              "",
          ).trim(),
        recipientName: String(
          body.recipientName || order?.customerName || "Cliente",
        ).trim(),
        recipientPhone: String(body.recipientPhone || "").trim() || "+5500000000000",
        remarks: String(body.remarks || order?.notes || "").trim(),
        metadata: {
          siteId,
          ...(orderId ? { orderId } : {}),
        },
      });

      if (!delivery.ok) {
        return NextResponse.json(
          { ok: false, error: delivery.message || "Despacho Lalamove falhou." },
          { status: 400 },
        );
      }

      if (order) {
        order =
          patchSiteOrder(order.id, {
            delivery_option: "lalamove",
            fulfillment_status: "lalamove_dispatched",
            valorFreteUber: delivery.fee,
            uberDirectId: delivery.orderId,
            uberDirectStatus: delivery.status,
            uberTrackingUrl: delivery.shareLink,
          }) || order;
      }

      return NextResponse.json({
        ok: true,
        orderId: delivery.orderId,
        status: delivery.status,
        shareLink: delivery.shareLink,
        fee: delivery.fee,
        order,
      });
    }

    return NextResponse.json(
      { error: 'action deve ser "quote" ou "create".' },
      { status: 400 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha Lalamove";
    // Avoid leaking secrets from unexpected errors
    const safe = message.toLowerCase().includes("secret")
      ? "Falha na integração Lalamove."
      : message;
    return NextResponse.json({ error: safe }, { status: 500 });
  }
}
