import { NextResponse } from "next/server";
import { createLojistaWallet } from "@/lib/saas/asaas";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/lojista/criar-carteira-split
 * Creates an Asaas subaccount (or simulated wallet) and optionally persists
 * asaas_wallet_id + lojista_* into the site's conteudo_json.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const siteId = String(body.siteId || body.site_id || "").trim();
    const cpfCnpj = String(
      body.cpfCnpj || body.cpf_cnpj || body.lojista_cpf_cnpj || "",
    ).trim();
    const nomeRazaoSocial = String(
      body.nomeRazaoSocial ||
        body.nome ||
        body.razaoSocial ||
        body.lojista_razao_social ||
        "",
    ).trim();
    const email = String(
      body.email || body.lojista_email || "",
    )
      .trim()
      .toLowerCase();
    const mobilePhone = String(body.mobilePhone || body.phone || "").trim();

    const wallet = await createLojistaWallet({
      name: nomeRazaoSocial,
      email,
      cpfCnpj,
      mobilePhone,
    });

    let site: Record<string, unknown> | null = null;
    if (siteId) {
      const supabase = getSupabaseAdmin();
      const { data: existing, error } = await supabase
        .from("sites")
        .select("*")
        .eq("id", siteId)
        .maybeSingle();
      if (error) throw error;
      if (!existing) {
        return NextResponse.json(
          { error: "site_not_found", walletId: wallet.walletId },
          { status: 404 },
        );
      }

      const prev = withContentDefaults(
        existing.conteudo_json as Partial<ConteudoSite>,
        { cidade: String(existing.cidade || ""), estilo: existing.estilo },
      );
      const nextContent: ConteudoSite = {
        ...prev,
        asaas_wallet_id: wallet.walletId,
        lojista_cpf_cnpj: cpfCnpj.replace(/\D+/g, ""),
        lojista_razao_social: nomeRazaoSocial,
        lojista_email: email,
      };

      const { data: updated, error: upErr } = await supabase
        .from("sites")
        .update({ conteudo_json: nextContent })
        .eq("id", siteId)
        .select("*")
        .maybeSingle();
      if (upErr) throw upErr;
      site = updated as Record<string, unknown>;
    }

    return NextResponse.json({
      ok: true,
      walletId: wallet.walletId,
      accountId: wallet.accountId || null,
      simulated: wallet.simulated,
      asaasError:
        wallet.simulated && wallet.raw && typeof wallet.raw === "object"
          ? String(
              (wallet.raw as { error?: string; reason?: string }).error ||
                (wallet.raw as { reason?: string }).reason ||
                "",
            ) || null
          : null,
      siteId: siteId || null,
      site,
      lojista: {
        cpf_cnpj: cpfCnpj.replace(/\D+/g, ""),
        razao_social: nomeRazaoSocial,
        email,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "wallet_create_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
