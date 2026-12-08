import { NextResponse } from "next/server";
import {
  encryptSecret,
  isMaskedSecretPlaceholder,
  maskSecret,
} from "@/lib/saas/crypto-secret";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";
import { publicUberFieldsFromStore } from "@/lib/saas/uber-direct-public";
import {
  storeFromSiteRow,
  testUberDirectConnection,
  UBER_DIRECT_AUTH_URL,
  type UberDirectMode,
  type UberFeeMarginType,
  type UberFeeMode,
} from "@/services/uberDirect";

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
      const { data } = await supabase
        .from("sites")
        .select("id")
        .eq("owner_id", user.id)
        .limit(1)
        .maybeSingle();
      if (data?.id) return { siteId: String(data.id) };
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

function sanitizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (raw.trim().startsWith("+")) return `+${digits}`;
  if (digits.startsWith("55")) return `+${digits}`;
  return `+55${digits}`;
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

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", resolved.siteId)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Loja não encontrada." },
        { status: 404 },
      );
    }

    const store = storeFromSiteRow(data as Record<string, unknown>);
    return NextResponse.json({
      ok: true,
      authUrl: UBER_DIRECT_AUTH_URL,
      uber: publicUberFieldsFromStore(store),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao carregar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "save").trim().toLowerCase();
    const resolved = await resolveOwnerSiteId(
      String(body.siteId || body.id || "").trim() || undefined,
    );
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchError } = await supabase
      .from("sites")
      .select("*")
      .eq("id", resolved.siteId)
      .maybeSingle();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: fetchError?.message || "Loja não encontrada." },
        { status: 404 },
      );
    }

    const current = storeFromSiteRow(existing as Record<string, unknown>);

    if (action === "test") {
      const clientId =
        String(body.uber_client_id || "").trim() || current.uber_client_id || "";
      const customerId =
        String(body.uber_customer_id || "").trim() ||
        current.uber_customer_id ||
        "";
      let clientSecret = String(body.uber_client_secret || "").trim();
      if (!clientSecret || isMaskedSecretPlaceholder(clientSecret)) {
        clientSecret = current.uber_client_secret || "";
      }
      const testStore = {
        ...current,
        uber_customer_id: customerId,
        uber_client_id: clientId,
        uber_client_secret: clientSecret,
      };
      const result = await testUberDirectConnection(testStore);
      return NextResponse.json({
        ...result,
        authUrl: UBER_DIRECT_AUTH_URL,
      });
    }

    const modeRaw = String(body.uber_direct_mode || current.uber_direct_mode || "demo")
      .trim()
      .toLowerCase();
    const mode: UberDirectMode =
      modeRaw === "production" ? "production" : "demo";

    let enabled =
      body.uber_direct_enabled === true ||
      body.uber_direct_enabled === "true" ||
      body.uber_direct_enabled === 1;

    const customerId = String(
      body.uber_customer_id ?? current.uber_customer_id ?? "",
    ).trim();
    const clientId = String(
      body.uber_client_id ?? current.uber_client_id ?? "",
    ).trim();
    let clientSecretInput = String(body.uber_client_secret ?? "").trim();
    let nextSecret = current.uber_client_secret || "";
    if (clientSecretInput && !isMaskedSecretPlaceholder(clientSecretInput)) {
      nextSecret = encryptSecret(clientSecretInput);
    }

    const pickupAddress = String(
      body.uber_pickup_address ?? current.uber_pickup_address ?? "",
    ).trim();
    const pickupPhone = sanitizePhone(
      String(body.uber_pickup_phone ?? current.uber_pickup_phone ?? ""),
    );
    const pickupName = String(
      body.uber_pickup_name ?? current.uber_pickup_name ?? "",
    ).trim();

    const feeModeRaw = String(
      body.uber_fee_mode ?? current.uber_fee_mode ?? "customer_pays_exact",
    )
      .trim()
      .toLowerCase();
    const feeMode: UberFeeMode =
      feeModeRaw === "customer_pays_with_margin" ||
      feeModeRaw === "free_shipping_above"
        ? feeModeRaw
        : "customer_pays_exact";
    const feeMargin = Math.max(
      0,
      Number(
        body.uber_fee_margin ?? current.uber_fee_margin ?? 0,
      ) || 0,
    );
    const marginTypeRaw = String(
      body.uber_fee_margin_type ?? current.uber_fee_margin_type ?? "fixed",
    )
      .trim()
      .toLowerCase();
    const feeMarginType: UberFeeMarginType =
      marginTypeRaw === "percent" ? "percent" : "fixed";
    const freeMinRaw = Number(
      body.uber_free_shipping_min_order ??
        current.uber_free_shipping_min_order ??
        0,
    );
    const freeShippingMin =
      Number.isFinite(freeMinRaw) && freeMinRaw > 0
        ? Math.round(freeMinRaw * 100) / 100
        : 0;

    // Configure later: leave disabled until keys are set
    const configureLater =
      body.configure_later === true || body.configure_later === "true";
    if (configureLater) {
      enabled = false;
    }

    // Production enable requires all 3 keys
    if (enabled && mode === "production") {
      const secretOk = Boolean(nextSecret);
      if (!customerId || !clientId || !secretOk) {
        return NextResponse.json(
          {
            error:
              "Para modo produção, informe Customer ID, Client ID e Client Secret.",
          },
          { status: 400 },
        );
      }
    }

    const content = withContentDefaults(
      existing.conteudo_json as Partial<ConteudoSite>,
      {
        cidade: String(existing.cidade || ""),
        estilo: existing.estilo,
      },
    );

    const nextContent: ConteudoSite = {
      ...content,
      uber_direct_enabled: enabled,
      uber_direct_mode: mode,
      uber_customer_id: customerId,
      uber_client_id: clientId,
      uber_client_secret: maskSecret(nextSecret),
      uber_pickup_address: pickupAddress,
      uber_pickup_phone: pickupPhone,
      uber_pickup_name: pickupName,
      uber_fee_mode: feeMode,
      uber_fee_margin: Math.round(feeMargin * 100) / 100,
      uber_fee_margin_type: feeMarginType,
      uber_free_shipping_min_order: freeShippingMin,
      enderecoSugestao: pickupAddress || content.enderecoSugestao,
    };

    const patch: Record<string, unknown> = {
      uber_direct_enabled: enabled,
      uber_direct_mode: mode,
      uber_customer_id: customerId || null,
      uber_client_id: clientId || null,
      uber_client_secret: nextSecret || null,
      uber_pickup_address: pickupAddress || null,
      uber_pickup_phone: pickupPhone || null,
      uber_pickup_name: pickupName || null,
      uber_fee_mode: feeMode,
      uber_fee_margin: Math.round(feeMargin * 100) / 100,
      uber_fee_margin_type: feeMarginType,
      uber_free_shipping_min_order: freeShippingMin > 0 ? freeShippingMin : null,
      conteudo_json: nextContent,
    };

    const { data, error } = await supabase
      .from("sites")
      .update(patch)
      .eq("id", resolved.siteId)
      .select("*")
      .maybeSingle();

    if (error || !data) {
      // Columns may not exist yet — fall back to conteudo_json only
      const fallback = await supabase
        .from("sites")
        .update({ conteudo_json: nextContent })
        .eq("id", resolved.siteId)
        .select("*")
        .maybeSingle();
      if (fallback.error || !fallback.data) {
        return NextResponse.json(
          {
            error:
              error?.message ||
              fallback.error?.message ||
              "Não foi possível salvar. Rode a migration SQL do Uber Direct no Supabase.",
          },
          { status: 500 },
        );
      }
      const store = storeFromSiteRow(fallback.data as Record<string, unknown>);
      return NextResponse.json({
        ok: true,
        warning:
          "Salvo em conteudo_json. Rode a migration 20260401_uber_direct_byoa.sql para colunas dedicadas.",
        uber: publicUberFieldsFromStore(store),
        authUrl: UBER_DIRECT_AUTH_URL,
      });
    }

    const store = storeFromSiteRow(data as Record<string, unknown>);
    return NextResponse.json({
      ok: true,
      uber: publicUberFieldsFromStore(store),
      authUrl: UBER_DIRECT_AUTH_URL,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao salvar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
