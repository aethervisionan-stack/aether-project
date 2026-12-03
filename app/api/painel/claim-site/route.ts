import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";

/**
 * Link the authenticated Supabase user to a site (owner_id / email / phone).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
    };
    const siteId = String(body.siteId || "").trim();
    if (!siteId) {
      return NextResponse.json(
        { error: "siteId ausente." },
        { status: 400 },
      );
    }

    const auth = await createSupabaseServerClient();
    const { data: userData, error: userErr } = await auth.auth.getUser();
    if (userErr || !userData.user) {
      return NextResponse.json(
        { error: "Faça login para salvar o projeto." },
        { status: 401 },
      );
    }

    const user = userData.user;
    const owner_id = user.id;
    const owner_email = String(user.email || "").trim().toLowerCase();
    const owner_phone = String(user.phone || "").trim();

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchError } = await supabase
      .from("sites")
      .select("*")
      .eq("id", siteId)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: "Site não encontrado." },
        { status: 404 },
      );
    }

    const conteudo = withContentDefaults(
      {
        ...(existing.conteudo_json as Partial<ConteudoSite>),
        owner_id,
        owner_email,
        owner_phone,
      },
      { cidade: existing.cidade, estilo: existing.estilo },
    );

    const basePatch: Record<string, unknown> = {
      conteudo_json: conteudo,
    };

    // Prefer writing top-level columns when the schema has them.
    const withColumns = {
      ...basePatch,
      owner_id,
      owner_email: owner_email || null,
      owner_phone: owner_phone || null,
    };

    let data = null;
    let error = null as { message?: string } | null;

    ({ data, error } = await supabase
      .from("sites")
      .update(withColumns)
      .eq("id", siteId)
      .select("*")
      .single());

    if (error) {
      // Columns may not exist yet — fall back to conteudo_json only.
      ({ data, error } = await supabase
        .from("sites")
        .update(basePatch)
        .eq("id", siteId)
        .select("*")
        .single());
    }

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Não foi possível vincular o site." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      site: data,
      owner: { owner_id, owner_email, owner_phone },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao vincular o projeto.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
