import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import {
  createSiteOrder,
  getSiteOrder,
  listSiteOrdersBySiteId,
  patchSiteOrder,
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

    const orders = listSiteOrdersBySiteId(resolved.siteId)
      .filter((o) => o.pagamento_confirmado === true || o.status === "paid")
      .map((o) => ({
      id: o.id,
      status: o.fila_status === "novo" ? "novo" : o.status,
      payMethod: o.payMethod,
      fulfillment: o.fulfillment,
      delivery_option: o.delivery_option,
      fulfillment_status: o.fulfillment_status,
      fila_status: o.fila_status,
      pagamento_confirmado: o.pagamento_confirmado === true,
      visualizado: o.visualizado === true,
      customerName: o.customerName,
      whatsapp: o.whatsapp,
      address: o.address,
      notes: o.notes,
      total: o.total,
      createdAt: o.createdAt,
      paidAt: o.paidAt,
      uberDirectId: o.uberDirectId,
      uberDirectStatus: o.uberDirectStatus,
      uberTrackingUrl: o.uberTrackingUrl,
      items: o.items,
      empresa: o.empresa,
      external_source: o.external_source,
    }));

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
    if (!existing || existing.siteId !== resolved.siteId) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }
    const requested = String(body.fulfillment_status || "").trim();
    const accepted =
      requested === "em_preparo" ||
      requested === "preparing" ||
      requested === "out_for_delivery" ||
      requested === "delivered";
    const fila =
      requested === "em_preparo" || requested === "preparing"
        ? "em_preparo"
        : requested === "out_for_delivery"
          ? "em_rota"
          : requested === "delivered"
            ? "concluido"
            : undefined;
    const next = patchSiteOrder(orderId, {
      ...(requested ? { fulfillment_status: requested } : {}),
      ...(fila ? { fila_status: fila } : {}),
      ...(body.visualizado === true || accepted ? { visualizado: true } : {}),
    });
    return NextResponse.json({ ok: true, order: next });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao atualizar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      customerName?: string;
      whatsapp?: string;
      total?: number | string;
      notes?: string;
      external_source?: string;
      fulfillment?: "delivery" | "pickup";
      empresa?: string;
    };
    const resolved = await resolveOwnerSiteId(body.siteId);
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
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
      address: "",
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
    });

    const patched = patchSiteOrder(created.id, {
      status: "paid",
      paidAt: new Date().toISOString(),
      external_source: source,
    });

    return NextResponse.json({ ok: true, order: patched || created });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao criar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
