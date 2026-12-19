import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import {
  createDemoDeliveryOrder,
  createSiteOrder,
  getSiteOrder,
  listPersistedPainelOrders,
  listSiteOrdersBySiteId,
  patchSiteOrder,
  removeDemoDeliveryOrder,
  updatePersistedPedidoStatus,
  type SiteOrder,
} from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    /* fall through */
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

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const resolved = await resolveOwnerSiteId(
      url.searchParams.get("siteId") || undefined,
    );
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
    }

    const persisted = await listPersistedPainelOrders(resolved.siteId);
    const byId = new Map(persisted.map((order) => [order.id, order]));
    for (const order of listSiteOrdersBySiteId(resolved.siteId)) {
      if (!(order.pagamento_confirmado === true || order.status === "paid")) continue;
      const previous = byId.get(order.id);
      byId.set(order.id, {
        id: order.id,
        status: order.fila_status === "novo" ? "novo" : order.status,
        payMethod: order.payMethod,
        fulfillment: order.fulfillment,
        delivery_option: order.delivery_option,
        fulfillment_status: order.fulfillment_status,
        fila_status: order.fila_status,
        pagamento_confirmado: order.pagamento_confirmado === true,
        visualizado: order.visualizado === true,
        customerName: order.customerName,
        whatsapp: order.whatsapp,
        address: order.address,
        notes: order.notes,
        total: order.total,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
        items: order.items,
        empresa: order.empresa,
        valorProdutos: order.valorProdutos,
        valorFrete: order.valorFrete99 || order.valorFreteUber || 0,
        couponCode: order.couponCode,
        couponDiscount: order.couponDiscount,
        changeFor: order.changeFor,
        bairro: order.bairro,
        uberDirectId: order.uberDirectId,
        uberDirectStatus: order.uberDirectStatus,
        uberTrackingUrl: order.uberTrackingUrl,
        external_source: order.external_source,
        entregador_id: order.entregador_id || previous?.entregador_id,
        entregador_nome: order.entregador_nome || previous?.entregador_nome,
        isDemo: order.isDemo === true || previous?.isDemo === true,
      });
    }
    const orders = Array.from(byId.values());

    return NextResponse.json({ ok: true, orders });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao listar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      orderId?: string;
      fulfillment_status?: string;
      visualizado?: boolean;
    };
    const resolved = await resolveOwnerSiteId(body.siteId);
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
    }
    const orderId = String(body.orderId || "").trim();
    if (!orderId) {
      return NextResponse.json({ error: "orderId obrigatório." }, { status: 400 });
    }
    const existing = getSiteOrder(orderId);
    if (existing && existing.siteId !== resolved.siteId && orderId !== "DEMO-01") {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }
    if (existing && existing.siteId === resolved.siteId) {
      const { flushLojaPedido } = await import("@/lib/saas/site-orders");
      await flushLojaPedido(orderId);
    }
    const requested = String(body.fulfillment_status || "").trim();
    const accepted =
      requested === "em_preparo" ||
      requested === "preparing" ||
      requested === "out_for_delivery" ||
      requested === "entrega" ||
      requested === "saiu_para_entrega" ||
      requested === "delivered";
    const fila =
      requested === "em_preparo" || requested === "preparing"
        ? "em_preparo"
        : requested === "out_for_delivery" ||
            requested === "entrega" ||
            requested === "saiu_para_entrega"
          ? "em_rota"
          : requested === "delivered"
            ? "concluido"
            : undefined;
    const statusPatch: Partial<SiteOrder> = {
      ...(accepted
        ? { fulfillment_status: requested as SiteOrder["fulfillment_status"] }
        : {}),
      ...(fila ? { fila_status: fila } : {}),
      ...(body.visualizado === true || accepted ? { visualizado: true } : {}),
    };
    const next = existing ? patchSiteOrder(orderId, statusPatch) : null;
    const saved = await updatePersistedPedidoStatus(
      resolved.siteId,
      orderId,
      statusPatch,
    );
    if (!next && !saved) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }
    const { getLojaPedido } = await import("@/lib/saas/loja-pedidos-store");
    const stored = await getLojaPedido(orderId, resolved.siteId);
    return NextResponse.json({
      ok: true,
      order: {
        ...(next || {}),
        id: orderId,
        entregador_id: String(stored?.payload.entregador_id || next?.entregador_id || ""),
        entregador_nome: String(
          stored?.payload.entregador_nome || next?.entregador_nome || "",
        ),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao atualizar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { enforceCommerceRateLimit } = await import("@/lib/security/rateLimit");
    const limited = enforceCommerceRateLimit(request, "pedidos");
    if (limited) return limited;
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      customerName?: string;
      whatsapp?: string;
      total?: number | string;
      notes?: string;
      external_source?: string;
      fulfillment?: "delivery" | "pickup";
      empresa?: string;
      demo?: boolean;
      valorFrete?: number | string;
      valorFrete99?: number | string;
    };
    const resolved = await resolveOwnerSiteId(body.siteId);
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
    }

    if (body.demo === true) {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("sites")
        .select("nome_empresa")
        .eq("id", resolved.siteId)
        .maybeSingle();
      const order = await createDemoDeliveryOrder(
        resolved.siteId,
        String(data?.nome_empresa || "Loja"),
      );
      return NextResponse.json({ ok: true, order });
    }

    const total = Number(body.total);
    const customerName = String(body.customerName || "").trim();
    if (!customerName || !Number.isFinite(total) || total <= 0) {
      return NextResponse.json(
        { error: "Informe cliente e total válidos." },
        { status: 400 },
      );
    }

    let empresa = String(body.empresa || "").trim();
    if (!empresa) {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("sites")
        .select("nome_empresa")
        .eq("id", resolved.siteId)
        .maybeSingle();
      empresa = String(data?.nome_empresa || "Loja").trim() || "Loja";
    }

    const notes = String(body.notes || "").trim();
    const source = String(body.external_source || "Externo").trim() || "Externo";
    const created = createSiteOrder({
      siteId: resolved.siteId,
      empresa,
      whatsapp: String(body.whatsapp || "").replace(/\D+/g, ""),
      payMethod: "on_delivery",
      fulfillment: body.fulfillment === "pickup" ? "pickup" : "delivery",
      customerName,
      address: notes,
      notes: notes ? `[${source}] ${notes}` : `[${source}]`,
      lines: [
        {
          product: {
            id: "external",
            nome: notes || `Pedido ${source}`,
            descricao: "",
            preco: total,
            categoria: "Externo",
            destaque: false,
          },
          qty: 1,
          subtotal: total,
        },
      ],
      total,
      fulfillment_status: "new",
      external_source: source,
      valorFrete99: Number(body.valorFrete99 ?? body.valorFrete) || 0,
    });

    const patched = patchSiteOrder(created.id, {
      status: "paid",
      paidAt: new Date().toISOString(),
      pagamento_confirmado: true,
      fulfillment_status: "new",
      fila_status: "novo",
      external_source: source,
    });
    const { flushLojaPedido } = await import("@/lib/saas/site-orders");
    await flushLojaPedido(created.id);

    return NextResponse.json({ ok: true, order: patched || created });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao criar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      demo?: boolean;
      orderId?: string;
    };
    const resolved = await resolveOwnerSiteId(body.siteId);
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
    }
    const orderId = String(body.orderId || "").trim();
    if (body.demo !== true && orderId !== "DEMO-01") {
      return NextResponse.json(
        { error: "Só a simulação pode ser removida por aqui." },
        { status: 400 },
      );
    }
    await removeDemoDeliveryOrder(resolved.siteId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao remover";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
