import { NextResponse } from "next/server";
import {
  connectAccountReadyFlags,
  getStripe,
  hasStripeSecretKey,
} from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/stripe/connect/status?siteId=…
 * Reads the connected Express account and persists stripe_connect_enabled
 * when charges_enabled + details_submitted.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const siteId = String(searchParams.get("siteId") || "").trim();
    if (!siteId) {
      return NextResponse.json(
        { error: "siteId é obrigatório." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error } = await supabase
      .from("sites")
      .select("id, nome_empresa, conteudo_json, cidade, estilo")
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
    const accountId = prev.stripe_account_id;

    if (!accountId) {
      return NextResponse.json({
        ok: true,
        siteId,
        stripeAccountId: "",
        stripe_connect_enabled: false,
        charges_enabled: false,
        details_submitted: false,
        payouts_enabled: false,
        linked: false,
      });
    }

    if (!hasStripeSecretKey() || accountId.startsWith("acct_sim_")) {
      return NextResponse.json({
        ok: true,
        siteId,
        stripeAccountId: accountId,
        stripe_connect_enabled: Boolean(prev.stripe_connect_enabled),
        charges_enabled: Boolean(prev.stripe_connect_enabled),
        details_submitted: Boolean(prev.stripe_connect_enabled),
        payouts_enabled: Boolean(prev.stripe_connect_enabled),
        linked: true,
        simulated: true,
      });
    }

    const account = await getStripe().accounts.retrieve(accountId);
    const flags = connectAccountReadyFlags(account);

    if (flags.stripe_connect_enabled !== prev.stripe_connect_enabled) {
      const next = withContentDefaults(
        {
          ...prev,
          stripe_account_id: accountId,
          stripe_connect_enabled: flags.stripe_connect_enabled,
        },
        { cidade: String(existing.cidade || ""), estilo: existing.estilo },
      );
      await supabase
        .from("sites")
        .update({ conteudo_json: next })
        .eq("id", siteId);
    }

    return NextResponse.json({
      ok: true,
      siteId,
      stripeAccountId: accountId,
      linked: true,
      country: account.country || "BR",
      type: account.type || "express",
      ...flags,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "connect_status_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
