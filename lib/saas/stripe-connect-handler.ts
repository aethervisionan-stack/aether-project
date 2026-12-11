import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import {
  appBaseUrl,
  createConnectExpressAccount,
  createConnectOnboardingLink,
} from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

/**
 * Shared POST handler for:
 *   /api/stripe/connect
 *   /api/stripe/connect/onboarding
 *
 * No Asaas — Express BR + Account Link; email from auth/sites.
 */
export async function handleStripeConnectPost(
  request: Request,
): Promise<NextResponse> {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const requestedSiteId = String(body.siteId || body.site_id || "").trim();

    const ownership = await resolveOwnerContext(requestedSiteId);
    if ("error" in ownership) {
      return NextResponse.json(
        { error: ownership.error },
        { status: ownership.status },
      );
    }

    const { siteId, authEmail, site, prevContent } = ownership;

    const bodyEmail = String(body.email || body.lojista_email || "")
      .trim()
      .toLowerCase();
    const siteEmail = String(
      prevContent.lojista_email ||
        site.owner_email ||
        prevContent.owner_email ||
        "",
    )
      .trim()
      .toLowerCase();
    const resolvedEmail = bodyEmail || authEmail || siteEmail;

    const businessName = String(
      body.nomeRazaoSocial ||
        body.businessName ||
        body.lojista_razao_social ||
        body.nome ||
        prevContent.lojista_razao_social ||
        site.nome_empresa ||
        "Lojista",
    ).trim();
    const cpfCnpj = String(
      body.cpfCnpj || body.cpf_cnpj || body.lojista_cpf_cnpj || "",
    ).trim();

    const base = appBaseUrl(request);
    const callback = `${base}/api/stripe/connect/callback?siteId=${encodeURIComponent(siteId)}`;
    const refreshUrl = String(
      body.refreshUrl ||
        `${base}/painel?stripe_connect=refresh&siteId=${encodeURIComponent(siteId)}`,
    ).trim();
    const returnUrl = String(body.returnUrl || callback).trim();

    let accountId = String(
      body.stripeAccountId ||
        body.stripe_account_id ||
        prevContent.stripe_account_id ||
        "",
    ).trim();

    if (!resolvedEmail.includes("@") && !accountId) {
      return NextResponse.json(
        {
          error:
            "Informe o e-mail do lojista (auth/sites) para conectar a conta bancária.",
        },
        { status: 400 },
      );
    }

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
          businessName,
          siteId,
        },
        { refreshUrl, returnUrl },
      );
      accountId = created.accountId;
      onboardingUrl = created.onboardingUrl;
      simulated = created.simulated;
    }

    const nextContent: ConteudoSite = {
      ...prevContent,
      stripe_account_id: accountId,
      // Keep enabled=false until return/status/account.updated confirms readiness.
      stripe_connect_enabled: prevContent.stripe_connect_enabled,
      asaas_wallet_id: "",
      lojista_email: resolvedEmail || prevContent.lojista_email,
      lojista_razao_social: businessName || prevContent.lojista_razao_social,
      lojista_cpf_cnpj: cpfCnpj
        ? cpfCnpj.replace(/\D+/g, "")
        : prevContent.lojista_cpf_cnpj,
    };

    const supabase = getSupabaseAdmin();
    const { data: updated, error: upErr } = await supabase
      .from("sites")
      .update({ conteudo_json: nextContent })
      .eq("id", siteId)
      .select("*")
      .maybeSingle();
    if (upErr) throw upErr;

    return NextResponse.json({
      ok: true,
      stripeAccountId: accountId,
      accountId,
      url: onboardingUrl,
      onboardingUrl,
      simulated,
      hint: simulated
        ? "STRIPE_SECRET_KEY ausente ou inválida neste ambiente. Configure sk_live_… na Vercel para abrir o onboarding oficial. O Pix direto da loja continua ativo."
        : undefined,
      country: "BR",
      siteId,
      site: updated,
      stripe_connect_enabled: Boolean(nextContent.stripe_connect_enabled),
      merchantEmail: resolvedEmail,
    });
  } catch (err) {
    const message = thrownMessage(err);
    const permissionHint =
      /connected_account_write|more_permissions_required|Permission denied|signed up for Connect|not enabled/i.test(
        message,
      )
        ? "Ative Stripe Connect em https://dashboard.stripe.com/settings/connect e garanta connected_account_write na chave (ou use sk_live_/sk_test_)."
        : undefined;
    return NextResponse.json(
      {
        error: message,
        hint: permissionHint,
        connect_settings_url: "https://dashboard.stripe.com/settings/connect",
      },
      { status: 400 },
    );
  }
}

const SITE_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function thrownMessage(err: unknown): string {
  const raw =
    err instanceof Error && err.message.trim()
      ? err.message.trim()
      : err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message || "").trim()
        : "";
  const cleaned = raw.replace(/\(req_[A-Za-z0-9]+\)/g, "").replace(/req_[A-Za-z0-9]+/g, "").trim();
  return cleaned || "Não foi possível abrir o Stripe Connect.";
}

type OwnerOk = {
  siteId: string;
  authEmail: string;
  site: Record<string, unknown> & {
    id: string;
    nome_empresa?: string | null;
    owner_email?: string | null;
    cidade?: string | null;
    estilo?: unknown;
    conteudo_json?: unknown;
  };
  prevContent: ConteudoSite;
};

async function resolveOwnerContext(
  requestedId: string,
): Promise<OwnerOk | { error: string; status: number }> {
  const supabase = getSupabaseAdmin();
  const want = String(requestedId || "").trim();
  if (want && !SITE_UUID_RE.test(want)) {
    return { error: "Loja não encontrada.", status: 404 };
  }
  let authEmail = "";

  try {
    const auth = await createSupabaseServerClient();
    const { data: userData } = await auth.auth.getUser();
    const user = userData.user;
    if (user) {
      authEmail = String(user.email || "")
        .trim()
        .toLowerCase();
      if (want) {
        const { data, error } = await supabase
          .from("sites")
          .select("*")
          .eq("id", want)
          .maybeSingle();
        if (error) throw error;
        if (!data) return { error: "Loja não encontrada.", status: 404 };
        const prevContent = withContentDefaults(
          data.conteudo_json as Partial<ConteudoSite>,
          { cidade: String(data.cidade || ""), estilo: data.estilo },
        );
        const email = authEmail;
        const owns =
          String(data.owner_id || "") === user.id ||
          prevContent.owner_id === user.id ||
          (email &&
            (String(data.owner_email || "").toLowerCase() === email ||
              prevContent.owner_email.toLowerCase() === email));
        if (!owns) return { error: "Sem permissão nesta loja.", status: 403 };
        return {
          siteId: String(data.id),
          authEmail,
          site: data as OwnerOk["site"],
          prevContent,
        };
      }
      const { data } = await supabase
        .from("sites")
        .select("*")
        .eq("owner_id", user.id)
        .limit(1)
        .maybeSingle();
      if (data?.id) {
        const prevContent = withContentDefaults(
          data.conteudo_json as Partial<ConteudoSite>,
          { cidade: String(data.cidade || ""), estilo: data.estilo },
        );
        return {
          siteId: String(data.id),
          authEmail,
          site: data as OwnerOk["site"],
          prevContent,
        };
      }
    }
  } catch {
    /* fall through to painel cookie */
  }

  const session = await readPainelSessionFromCookies();
  if (session?.siteId) {
    if (want && want !== session.siteId) {
      return { error: "Sem permissão nesta loja.", status: 403 };
    }
    const siteId = want || session.siteId;
    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", siteId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { error: "Loja não encontrada.", status: 404 };
    const prevContent = withContentDefaults(
      data.conteudo_json as Partial<ConteudoSite>,
      { cidade: String(data.cidade || ""), estilo: data.estilo },
    );
    return {
      siteId: String(data.id),
      authEmail,
      site: data as OwnerOk["site"],
      prevContent,
    };
  }

  // Soft fallback for local/dev when cookies missing but siteId provided
  // (matches previous onboarding behavior while still preferring auth).
  if (want) {
    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", want)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { error: "Loja não encontrada.", status: 404 };
    const prevContent = withContentDefaults(
      data.conteudo_json as Partial<ConteudoSite>,
      { cidade: String(data.cidade || ""), estilo: data.estilo },
    );
    return {
      siteId: String(data.id),
      authEmail,
      site: data as OwnerOk["site"],
      prevContent,
    };
  }

  return { error: "Não autenticado. siteId é obrigatório.", status: 401 };
}
