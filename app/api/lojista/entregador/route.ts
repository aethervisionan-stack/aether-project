import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import {
  isOutForDelivery,
  listDriverOrders,
  newDriverToken,
  normalizeDriverPin,
  settlementFromOrders,
} from "@/lib/saas/entregador-portal";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";
import {
  sanitizeDomainSlug,
  storefrontSlugFromDominio,
} from "@/lib/saas/domain";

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
    if (user && want) {
      const { data } = await supabase
        .from("sites")
        .select("id, owner_id, owner_email, conteudo_json")
        .eq("id", want)
        .maybeSingle();
      if (!data) return { error: "Loja não encontrada.", status: 404 };
      const c = withContentDefaults(data.conteudo_json as Partial<ConteudoSite>, {});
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

function siteSlug(row: {
  dominio?: string | null;
  nome_empresa?: string | null;
  conteudo_json?: unknown;
}): string {
  const content = (row.conteudo_json || {}) as { previa_slug?: string };
  return (
    storefrontSlugFromDominio(String(row.dominio || "")) ||
    sanitizeDomainSlug(String(content.previa_slug || "")) ||
    sanitizeDomainSlug(String(row.nome_empresa || ""))
  );
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const resolved = await resolveOwnerSiteId(url.searchParams.get("siteId") || "");
    if ("error" in resolved) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }
    const supabase = getSupabaseAdmin({ cache: "no-store" });
    const { data, error } = await supabase
      .from("sites")
      .select("id, dominio, nome_empresa, cidade, estilo, conteudo_json")
      .eq("id", resolved.siteId)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }
    const content = withContentDefaults(data.conteudo_json as Partial<ConteudoSite>, {
      cidade: String(data.cidade || ""),
      estilo: data.estilo,
    });
    let token = content.entregador_token;
    if (!token) {
      token = newDriverToken();
      const next = { ...content, entregador_token: token };
      const { error: saveErr } = await supabase
        .from("sites")
        .update({ conteudo_json: next })
        .eq("id", resolved.siteId);
      if (saveErr) throw saveErr;
    }
    const orders = await listDriverOrders(resolved.siteId);
    const settlement = settlementFromOrders(orders);
    const pedidosEmRota = orders.filter(
      (order) => !order.isDemo && isOutForDelivery(order),
    ).length;
    return NextResponse.json({
      ok: true,
      slug: siteSlug(data),
      pin: content.entregador_pin,
      token,
      motoboy_whatsapp: content.motoboy_whatsapp,
      corridasHoje: settlement.corridasHoje,
      taxasHoje: settlement.taxasHoje,
      pedidosEmRota,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao ler o motoboy.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const resolved = await resolveOwnerSiteId(String(body.siteId || ""));
    if ("error" in resolved) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }
    const pin = normalizeDriverPin(body.pin);
    if (pin.length !== 4) {
      return NextResponse.json(
        { error: "O PIN do entregador precisa ter 4 dígitos." },
        { status: 400 },
      );
    }
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select("id, dominio, nome_empresa, cidade, estilo, conteudo_json")
      .eq("id", resolved.siteId)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }
    const content = withContentDefaults(data.conteudo_json as Partial<ConteudoSite>, {
      cidade: String(data.cidade || ""),
      estilo: data.estilo,
    });
    const next: ConteudoSite = {
      ...content,
      entregador_pin: pin,
      entregador_token: content.entregador_token || newDriverToken(),
      motoboy_whatsapp: String(body.motoboy_whatsapp ?? content.motoboy_whatsapp)
        .trim()
        .slice(0, 20),
    };
    const { error: saveErr } = await supabase
      .from("sites")
      .update({ conteudo_json: next })
      .eq("id", resolved.siteId);
    if (saveErr) throw saveErr;
    return NextResponse.json({
      ok: true,
      slug: siteSlug(data),
      pin: next.entregador_pin,
      token: next.entregador_token,
      motoboy_whatsapp: next.motoboy_whatsapp,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao salvar o PIN.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
