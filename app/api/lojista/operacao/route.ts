import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import {
  parseNeighborhoodFees,
  parseStoreCoupons,
} from "@/lib/saas/delivery-ops";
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

function publicOps(content: ConteudoSite) {
  return {
    delivery_neighborhoods: content.delivery_neighborhoods,
    delivery_default_fee: content.delivery_default_fee,
    frete_gratis_min: content.frete_gratis_min,
    store_coupons: content.store_coupons,
    motoboy_whatsapp: content.motoboy_whatsapp,
  };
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
    const supabase = getSupabaseAdmin({ cache: "no-store" });
    const { data, error } = await supabase
      .from("sites")
      .select("conteudo_json, cidade, estilo")
      .eq("id", resolved.siteId)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }
    const content = withContentDefaults(
      data.conteudo_json as Partial<ConteudoSite>,
      { cidade: String(data.cidade || ""), estilo: data.estilo },
    );
    return NextResponse.json({ ok: true, ...publicOps(content) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao ler a operação.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const resolved = await resolveOwnerSiteId(
      String(body.siteId || body.site_id || ""),
    );
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", resolved.siteId)
      .maybeSingle();
    if (error) throw error;
    if (!existing) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }

    const prev = withContentDefaults(
      existing.conteudo_json as Partial<ConteudoSite>,
      { cidade: String(existing.cidade || ""), estilo: existing.estilo },
    );

    const next: ConteudoSite = { ...prev };
    if ("delivery_neighborhoods" in body) {
      next.delivery_neighborhoods = parseNeighborhoodFees(
        body.delivery_neighborhoods,
      );
    }
    if ("own_delivery_fee_type" in body) {
      const feeType = String(body.own_delivery_fee_type || "").trim();
      if (feeType === "fixed" || feeType === "by_neighborhood" || feeType === "free") {
        next.own_delivery_fee_type = feeType;
      }
    }
    if ("delivery_default_fee" in body) {
      const fee = Number(body.delivery_default_fee);
      next.delivery_default_fee =
        Number.isFinite(fee) && fee >= 0 ? Number(fee.toFixed(2)) : 0;
    }
    if ("frete_gratis_min" in body) {
      const min = Number(body.frete_gratis_min);
      next.frete_gratis_min =
        Number.isFinite(min) && min >= 0 ? Number(min.toFixed(2)) : 0;
      next.own_delivery_free_threshold = Math.round(next.frete_gratis_min * 100);
    }
    if ("store_coupons" in body) {
      next.store_coupons = parseStoreCoupons(body.store_coupons);
    }
    if ("motoboy_whatsapp" in body) {
      next.motoboy_whatsapp = String(body.motoboy_whatsapp || "")
        .trim()
        .slice(0, 20);
    }

    const { error: saveErr } = await supabase
      .from("sites")
      .update({ conteudo_json: next })
      .eq("id", resolved.siteId);
    if (saveErr) throw saveErr;

    return NextResponse.json({ ok: true, ...publicOps(next) });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao salvar a operação.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
