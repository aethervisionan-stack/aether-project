import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PIX_TIPOS = new Set([
  "cpf",
  "cnpj",
  "email",
  "telefone",
  "aleatoria",
]);

function normalizePixTipo(raw: unknown): string {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  return PIX_TIPOS.has(v) ? v : "";
}

/**
 * POST /api/lojista/pix
 * Saves merchant Pix key (tipo, chave, titular, cidade) on public.sites
 * + mirrors into conteudo_json for storefront checkout EMV.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const requestedId = String(body.siteId || body.site_id || "").trim();
    const { resolveOwnerSiteId } = await import("@/lib/security/ownerAuth");
    const owner = await resolveOwnerSiteId(requestedId);
    if ("error" in owner) {
      return NextResponse.json({ error: owner.error }, { status: owner.status });
    }
    const siteId = owner.siteId;

    const pixTipo = normalizePixTipo(body.pixTipo || body.pix_tipo);
    const pixChave = String(body.pixChave || body.pix_chave || body.chavePix || "")
      .trim();
    const pixTitularNome = String(
      body.pixTitularNome || body.pix_titular_nome || body.nomeTitular || "",
    ).trim();
    const pixCidade = String(
      body.pixCidade || body.pix_cidade || body.cidade || "",
    ).trim();

    if (!pixChave) {
      return NextResponse.json(
        { error: "Informe a chave Pix." },
        { status: 400 },
      );
    }
    if (!pixTipo) {
      return NextResponse.json(
        {
          error:
            "Informe o tipo da chave Pix (CPF, CNPJ, e-mail, telefone ou aleatória).",
        },
        { status: 400 },
      );
    }
    if (!pixTitularNome) {
      return NextResponse.json(
        { error: "Informe o nome do titular." },
        { status: 400 },
      );
    }
    if (!pixCidade) {
      return NextResponse.json(
        { error: "Informe a cidade do recebedor Pix." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", siteId)
      .maybeSingle();
    if (error) throw error;
    if (!existing) {
      return NextResponse.json({ error: "site_not_found" }, { status: 404 });
    }

    const prev = withContentDefaults(
      existing.conteudo_json as Partial<ConteudoSite>,
      { cidade: String(existing.cidade || ""), estilo: existing.estilo },
    );

    const nextContent: ConteudoSite = {
      ...prev,
      chavePix: pixChave,
      pixTipo,
      pixTitularNome,
      pixCidade,
      // Direct Pix replaces legacy Asaas wallet path for this merchant.
      asaas_wallet_id: "",
    };

    const basePatch: Record<string, unknown> = {
      conteudo_json: nextContent,
      pix_tipo: pixTipo,
      pix_chave: pixChave,
      pix_titular_nome: pixTitularNome.slice(0, 120),
      pix_cidade: pixCidade.slice(0, 60),
    };

    let updated = existing as Record<string, unknown>;
    const { data: withCols, error: colErr } = await supabase
      .from("sites")
      .update(basePatch)
      .eq("id", siteId)
      .select("*")
      .maybeSingle();

    if (colErr) {
      // Columns may be missing until migration is pasted in Dashboard.
      const msg = String(colErr.message || colErr);
      if (/pix_tipo|pix_chave|pix_titular|pix_cidade|column/i.test(msg)) {
        const { data: jsonOnly, error: jsonErr } = await supabase
          .from("sites")
          .update({ conteudo_json: nextContent })
          .eq("id", siteId)
          .select("*")
          .maybeSingle();
        if (jsonErr) throw jsonErr;
        updated = (jsonOnly || existing) as Record<string, unknown>;
      } else {
        throw colErr;
      }
    } else if (withCols) {
      updated = withCols as Record<string, unknown>;
    }

    return NextResponse.json({
      ok: true,
      siteId,
      pix: {
        tipo: pixTipo,
        chave: pixChave,
        titularNome: pixTitularNome,
        cidade: pixCidade,
      },
      status: "✅ Recebimento via Pix Ativo (0% de comissão)",
      site: updated,
      hint:
        "Se as colunas pix_* ainda não existem, cole docs/20260407_sites_pix_direto.sql no SQL Editor do Supabase.",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao salvar chave Pix.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
