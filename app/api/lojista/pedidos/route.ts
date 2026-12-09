import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { listSiteOrdersBySiteId } from "@/lib/saas/site-orders";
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

    const orders = listSiteOrdersBySiteId(resolved.siteId).map((o) => ({
      id: o.id,
      status: o.status,
      fulfillment: o.fulfillment,
      delivery_option: o.delivery_option,
      fulfillment_status: o.fulfillment_status,
      customerName: o.customerName,
      address: o.address,
      total: o.total,
      createdAt: o.createdAt,
      paidAt: o.paidAt,
      uberDirectId: o.uberDirectId,
      uberDirectStatus: o.uberDirectStatus,
      uberTrackingUrl: o.uberTrackingUrl,
    }));

    return NextResponse.json({ ok: true, orders });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao listar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
