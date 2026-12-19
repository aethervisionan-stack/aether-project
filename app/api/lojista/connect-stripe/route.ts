import { NextResponse } from "next/server";
import {
  appBaseUrl,
  createConnectExpressAccount,
  createConnectOnboardingLink,
} from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/lojista/connect-stripe
 * Creates (or reuses) a Stripe Connect Express account, persists
 * stripe_account_id on the site, and returns an Account Link URL.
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
    const email = String(
      body.email || body.lojista_email || "",
    )
      .trim()
      .toLowerCase();
    const businessName = String(
      body.nomeRazaoSocial ||
        body.businessName ||
        body.lojista_razao_social ||
        body.nome ||
        "",
    ).trim();
    const cpfCnpj = String(
      body.cpfCnpj || body.cpf_cnpj || body.lojista_cpf_cnpj || "",
    ).trim();

    const base = appBaseUrl(request);
    const callback = siteId
      ? `${base}/api/stripe/connect/callback?siteId=${encodeURIComponent(siteId)}`
      : `${base}/painel?stripe_connected=1`;
    const refreshUrl = String(
      body.refreshUrl ||
        `${base}/painel?stripe_connect=refresh${
          siteId ? `&siteId=${encodeURIComponent(siteId)}` : ""
        }`,
    ).trim();
    const returnUrl = String(body.returnUrl || callback).trim();

    let existingAccountId = String(
      body.stripeAccountId || body.stripe_account_id || "",
    ).trim();
    let site: Record<string, unknown> | null = null;
    let prevContent: ConteudoSite | null = null;

    if (siteId) {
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
      site = existing as Record<string, unknown>;
      prevContent = withContentDefaults(
        existing.conteudo_json as Partial<ConteudoSite>,
        { cidade: String(existing.cidade || ""), estilo: existing.estilo },
      );
      if (!existingAccountId) {
        existingAccountId = prevContent.stripe_account_id;
      }
    }

    const resolvedEmail =
      email ||
      prevContent?.lojista_email ||
      "";
    if (!resolvedEmail.includes("@") && !existingAccountId) {
      return NextResponse.json(
        { error: "Informe o e-mail do lojista para conectar a conta bancária." },
        { status: 400 },
      );
    }

    let accountId = existingAccountId;
    let onboardingUrl: string | null = null;
    let simulated = false;

    if (accountId) {
      const link = await createConnectOnboardingLink(accountId, {
        refreshUrl,
        returnUrl,
      });
      onboardingUrl = link.url;
      simulated = link.simulated;
    } else {
      const created = await createConnectExpressAccount(
        {
          email: resolvedEmail,
          businessName:
            businessName ||
            prevContent?.lojista_razao_social ||
            String(site?.nome_empresa || "Lojista"),
          siteId,
        },
        { refreshUrl, returnUrl },
      );
      accountId = created.accountId;
      onboardingUrl = created.onboardingUrl;
      simulated = created.simulated;
    }

    if (siteId && prevContent) {
      const supabase = getSupabaseAdmin();
      const nextContent: ConteudoSite = {
        ...prevContent,
        stripe_account_id: accountId,
        // Enabled flips true via /api/stripe/connect/status or account.updated.
        stripe_connect_enabled: prevContent.stripe_connect_enabled,
        // Clear legacy Asaas wallet — Stripe Connect is the receive path.
        asaas_wallet_id: "",
        lojista_email: resolvedEmail || prevContent.lojista_email,
        lojista_razao_social:
          businessName || prevContent.lojista_razao_social,
        lojista_cpf_cnpj: cpfCnpj
          ? cpfCnpj.replace(/\D+/g, "")
          : prevContent.lojista_cpf_cnpj,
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
      stripeAccountId: accountId,
      accountId,
      url: onboardingUrl,
      onboardingUrl,
      simulated,
      siteId: siteId || null,
      site,
      lojista: {
        cpf_cnpj: cpfCnpj.replace(/\D+/g, "") || prevContent?.lojista_cpf_cnpj || "",
        razao_social:
          businessName || prevContent?.lojista_razao_social || "",
        email: resolvedEmail,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "connect_stripe_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
