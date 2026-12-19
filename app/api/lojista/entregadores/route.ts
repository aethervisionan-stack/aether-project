import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import {
  assignOrderToPartnerDriver,
  markPartnerSettlementPaid,
  merchantPartnerBoard,
  registerMerchantDriver,
  removePartnerDriver,
  saveRouting,
  updatePartnerLink,
} from "@/lib/saas/entregadores-parceiros";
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

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const resolved = await resolveOwnerSiteId(url.searchParams.get("siteId") || "");
    if ("error" in resolved) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }
    const board = await merchantPartnerBoard(resolved.siteId);
    if (!board) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }
    const supabase = getSupabaseAdmin({ cache: "no-store" });
    const { data } = await supabase
      .from("sites")
      .select("dominio, nome_empresa, conteudo_json")
      .eq("id", resolved.siteId)
      .maybeSingle();
    const content = (data?.conteudo_json || {}) as { previa_slug?: string };
    const slug =
      storefrontSlugFromDominio(String(data?.dominio || "")) ||
      sanitizeDomainSlug(String(content.previa_slug || "")) ||
      sanitizeDomainSlug(String(data?.nome_empresa || ""));
    return NextResponse.json({
      ok: true,
      slug,
      drivers: board.drivers,
      roteamento_automatico: board.content.roteamento_automatico,
      roteamento_modo: board.content.roteamento_modo,
      motoboy_principal_id: board.content.motoboy_principal_id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao listar motoboys.";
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
    const action = String(body.action || "");
    if (action === "cadastrar") {
      await registerMerchantDriver(resolved.siteId, {
        nome: String(body.nome || ""),
        whatsapp: String(body.whatsapp || ""),
        pin: String(body.pin || ""),
        pix: String(body.pix || ""),
      });
    } else if (action === "atribuir") {
      await assignOrderToPartnerDriver(
        resolved.siteId,
        String(body.orderId || ""),
        String(body.driverId || "").trim(),
      );
    } else if (action === "remover") {
      const next = await removePartnerDriver(
        resolved.siteId,
        String(body.driverId || ""),
      );
      if (!next) {
        return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
      }
    } else if (action === "aprovar" || action === "pausar") {
      const next = await updatePartnerLink(
        resolved.siteId,
        String(body.driverId || ""),
        action === "aprovar" ? "aprovado" : "pausado",
      );
      if (!next) {
        return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
      }
    } else if (action === "acerto") {
      const next = await markPartnerSettlementPaid(
        resolved.siteId,
        String(body.driverId || ""),
      );
      if (!next) {
        return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
      }
    } else if (action === "roteamento") {
      const modo = body.roteamento_modo === "principal" ? "principal" : "todos_online";
      const next = await saveRouting(resolved.siteId, {
        roteamento_automatico: body.roteamento_automatico === true,
        roteamento_modo: modo,
        motoboy_principal_id: String(body.motoboy_principal_id || ""),
      });
      if (!next) {
        return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
      }
    } else {
      return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    }
    const board = await merchantPartnerBoard(resolved.siteId);
    return NextResponse.json({
      ok: true,
      drivers: board?.drivers || [],
      roteamento_automatico: board?.content.roteamento_automatico === true,
      roteamento_modo: board?.content.roteamento_modo || "todos_online",
      motoboy_principal_id: board?.content.motoboy_principal_id || "",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao atualizar vínculo.";
    const status = /Informe|PIN|WhatsApp|motoboy|Pedido|retirada|aprovado/i.test(
      message,
    )
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
