import {
  connectAccountReadyFlags,
  hasStripeSecretKey,
  repairConnectTransferCapability,
} from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export type ConnectSyncResult =
  | { ok: false; status: number; error: string }
  | {
      ok: true;
      siteId: string;
      stripeAccountId: string;
      linked: boolean;
      simulated?: boolean;
      country?: string;
      type?: string;
      charges_enabled: boolean;
      details_submitted: boolean;
      payouts_enabled: boolean;
      transfers?: string;
      stripe_connect_enabled: boolean;
      connected: boolean;
    };

/**
 * Reads the Express account, requests transfers when missing, and persists
 * stripe_connect_enabled only when charges_enabled and transfers are active.
 */
export async function syncStripeConnectStatus(
  siteId: string,
): Promise<ConnectSyncResult> {
  const id = String(siteId || "").trim();
  if (!id) return { ok: false, status: 400, error: "siteId é obrigatório." };

  const supabase = getSupabaseAdmin();
  const { data: existing, error } = await supabase
    .from("sites")
    .select("id, nome_empresa, conteudo_json, cidade, estilo")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!existing) return { ok: false, status: 404, error: "site_not_found" };

  const prev = withContentDefaults(
    existing.conteudo_json as Partial<ConteudoSite>,
    { cidade: String(existing.cidade || ""), estilo: existing.estilo },
  );
  const accountId = prev.stripe_account_id;

  if (!accountId) {
    return {
      ok: true,
      siteId: id,
      stripeAccountId: "",
      stripe_connect_enabled: false,
      connected: false,
      charges_enabled: false,
      details_submitted: false,
      payouts_enabled: false,
      linked: false,
    };
  }

  if (!hasStripeSecretKey() || accountId.startsWith("acct_sim_")) {
    return {
      ok: true,
      siteId: id,
      stripeAccountId: accountId,
      stripe_connect_enabled: Boolean(prev.stripe_connect_enabled),
      connected: Boolean(prev.stripe_connect_enabled),
      charges_enabled: Boolean(prev.stripe_connect_enabled),
      details_submitted: Boolean(prev.stripe_connect_enabled),
      payouts_enabled: Boolean(prev.stripe_connect_enabled),
      linked: true,
      simulated: true,
    };
  }

  const account = await repairConnectTransferCapability(accountId);
  if (!account) {
    return {
      ok: true,
      siteId: id,
      stripeAccountId: accountId,
      stripe_connect_enabled: false,
      connected: false,
      charges_enabled: false,
      details_submitted: false,
      payouts_enabled: false,
      transfers: "",
      linked: true,
    };
  }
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
    await supabase.from("sites").update({ conteudo_json: next }).eq("id", id);
  }

  return {
    ok: true,
    siteId: id,
    stripeAccountId: accountId,
    linked: true,
    country: account.country || "BR",
    type: account.type || "express",
    ...flags,
    connected: flags.stripe_connect_enabled,
  };
}
