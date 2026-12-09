import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";
import {
  encryptSecret,
  isMaskedSecretPlaceholder,
  maskSecret,
} from "@/lib/saas/crypto-secret";
import { parseLalamoveMarket } from "@/lib/saas/lalamove-markets";
import { publicUberFieldsFromStore } from "@/lib/saas/uber-direct-public";
import {
  parseDeliveryMode,
  parseOwnFeeType,
  syncDeliveryModeFromToggles,
  syncUberEnabledFromMode,
  type StoreDeliveryMode,
} from "@/lib/saas/flexible-delivery";
import {
  hasCentralUberCredentials,
  resolveUberDirectMode,
  storeFromSiteRow,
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
      platformReady: hasCentralUberCredentials(),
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
    const currentRow = existing as Record<string, unknown>;
    const currentContent =
      (existing.conteudo_json as Record<string, unknown> | null) || {};

    const readBool = (key: string, fallback: boolean): boolean => {
      if (body[key] === true || body[key] === "true" || body[key] === 1) {
        return true;
      }
      if (body[key] === false || body[key] === "false" || body[key] === 0) {
        return false;
      }
      if (currentRow[key] === true || currentRow[key] === false) {
        return Boolean(currentRow[key]);
      }
      if (
        currentContent[key] === true ||
        currentContent[key] === false ||
        currentContent[key] === "true" ||
        currentContent[key] === "false"
      ) {
        return (
          currentContent[key] === true || currentContent[key] === "true"
        );
      }
      return fallback;
    };

    const ownDeliveryEnabled = readBool("own_delivery_enabled", true);
    const pickupEnabled = readBool("pickup_enabled", true);
    // Uber Direct scopes pending — keep disabled unless explicit legacy mode
    const uberComingSoon =
      body.uber_direct_coming_soon === true ||
      body.uber_direct_coming_soon === "true" ||
      body.force_uber_off !== false;

    let deliveryMode: StoreDeliveryMode | null = null;
    if (
      body.own_delivery_enabled != null ||
      body.pickup_enabled != null ||
      body.lalamove_enabled != null
    ) {
      deliveryMode = syncDeliveryModeFromToggles({
        ownEnabled: ownDeliveryEnabled,
        uberEnabled: false,
      });
    } else {
      deliveryMode = parseDeliveryMode(body.delivery_mode);
      if (!deliveryMode) {
        const legacyEnabled =
          body.uber_direct_enabled === true ||
          body.uber_direct_enabled === "true" ||
          body.uber_direct_enabled === 1;
        if (body.uber_direct_enabled != null) {
          deliveryMode = legacyEnabled ? "uber_auto" : null;
        } else {
          deliveryMode =
            parseDeliveryMode(current.delivery_mode) ||
            (current.uber_direct_enabled ? "uber_auto" : null);
        }
      }
      if (uberComingSoon && deliveryMode === "uber_auto") {
        deliveryMode = ownDeliveryEnabled ? "own_delivery" : null;
      }
      if (uberComingSoon && deliveryMode === "both") {
        deliveryMode = "own_delivery";
      }
    }

    const enabled = uberComingSoon
      ? false
      : syncUberEnabledFromMode(deliveryMode);
    const ownFeeType = parseOwnFeeType(
      body.own_delivery_fee_type ?? current.own_delivery_fee_type,
    );
    const ownFeeCents = Math.max(
      0,
      Math.round(
        Number(
          body.own_delivery_fixed_fee ?? current.own_delivery_fixed_fee ?? 600,
        ) || 0,
      ),
    );
    const etaMin = Math.max(
      5,
      Math.min(
        240,
        Math.round(
          Number(
            body.own_delivery_eta_min ??
              currentRow.own_delivery_eta_min ??
              currentContent.own_delivery_eta_min ??
              30,
          ) || 30,
        ),
      ),
    );
    const etaMax = Math.max(
      etaMin,
      Math.min(
        240,
        Math.round(
          Number(
            body.own_delivery_eta_max ??
              body.own_delivery_estimated_minutes ??
              currentRow.own_delivery_eta_max ??
              current.own_delivery_estimated_minutes ??
              45,
          ) || 45,
        ),
      ),
    );
    const ownEta = etaMax;
    const freeThresholdCents = Math.max(
      0,
      Math.round(
        Number(
          body.own_delivery_free_threshold ??
            currentRow.own_delivery_free_threshold ??
            currentContent.own_delivery_free_threshold ??
            6000,
        ) || 0,
      ),
    );

    const lalamoveEnabled = readBool("lalamove_enabled", false);
    const lalamoveMarket = parseLalamoveMarket(
      body.lalamove_market ??
        currentRow.lalamove_market ??
        currentContent.lalamove_market ??
        "BR_SAO",
    );
    const incomingKey = String(body.lalamove_api_key ?? "").trim();
    const incomingSecret = String(body.lalamove_api_secret ?? "").trim();
    const existingKey = String(
      currentRow.lalamove_api_key || currentContent.lalamove_api_key || "",
    ).trim();
    const existingSecret = String(
      currentRow.lalamove_api_secret ||
        currentContent.lalamove_api_secret ||
        "",
    ).trim();
    const lalamoveApiKey =
      !incomingKey || isMaskedSecretPlaceholder(incomingKey)
        ? existingKey
        : incomingKey;
    let lalamoveApiSecret = existingSecret;
    if (incomingSecret && !isMaskedSecretPlaceholder(incomingSecret)) {
      lalamoveApiSecret = encryptSecret(incomingSecret);
    }
    const lalamoveConfigured = Boolean(lalamoveApiKey && lalamoveApiSecret);
    if (lalamoveEnabled && !lalamoveConfigured) {
      return NextResponse.json(
        {
          error:
            "Para ativar Lalamove, informe API Key e API Secret da sua conta.",
        },
        { status: 400 },
      );
    }

    const pickupAddress = String(
      body.uber_pickup_address ??
        body.pickup_address ??
        current.uber_pickup_address ??
        "",
    ).trim();
    const pickupPhone = sanitizePhone(
      String(
        body.uber_pickup_phone ??
          body.pickup_phone ??
          current.uber_pickup_phone ??
          "",
      ),
    );
    const pickupName = String(
      body.uber_pickup_name ??
        current.uber_pickup_name ??
        existing.nome_empresa ??
        "",
    ).trim();

    if (
      (pickupEnabled || lalamoveEnabled || ownDeliveryEnabled) &&
      !pickupAddress
    ) {
      return NextResponse.json(
        {
          error:
            "Informe o endereço da loja (CEP, rua, número, bairro, cidade, UF) para logística e retirada.",
        },
        { status: 400 },
      );
    }

    const content = withContentDefaults(
      existing.conteudo_json as Partial<ConteudoSite>,
      {
        cidade: String(existing.cidade || ""),
        estilo: existing.estilo,
      },
    );

    const mode = resolveUberDirectMode({
      ...current,
      uber_direct_enabled: enabled,
      conteudo_json: {
        ...content,
        is_previa: content.is_previa,
        previa_slug: content.previa_slug,
      },
    });

    const nextContent: ConteudoSite = {
      ...content,
      delivery_mode: deliveryMode || "",
      own_delivery_fee_type: ownFeeType,
      own_delivery_fixed_fee: ownFeeCents,
      own_delivery_estimated_minutes: ownEta,
      own_delivery_enabled: ownDeliveryEnabled,
      pickup_enabled: pickupEnabled,
      own_delivery_free_threshold: freeThresholdCents,
      own_delivery_eta_min: etaMin,
      own_delivery_eta_max: etaMax,
      lalamove_enabled: lalamoveEnabled && lalamoveConfigured,
      lalamove_api_key: lalamoveApiKey ? maskSecret(lalamoveApiKey) : "",
      lalamove_api_secret: "",
      lalamove_market: lalamoveMarket,
      lalamove_configured: lalamoveConfigured,
      uber_direct_enabled: enabled,
      uber_direct_mode: mode,
      uber_pickup_address: pickupAddress,
      uber_pickup_phone: pickupPhone,
      uber_pickup_name: pickupName,
      uber_customer_id: "",
      uber_client_id: "",
      uber_client_secret: "",
      enderecoSugestao: pickupAddress || content.enderecoSugestao,
    };

    const patch: Record<string, unknown> = {
      delivery_mode: deliveryMode,
      own_delivery_fee_type: ownFeeType,
      own_delivery_fixed_fee: ownFeeCents,
      own_delivery_estimated_minutes: ownEta,
      own_delivery_enabled: ownDeliveryEnabled,
      pickup_enabled: pickupEnabled,
      own_delivery_free_threshold: freeThresholdCents,
      own_delivery_eta_min: etaMin,
      own_delivery_eta_max: etaMax,
      lalamove_enabled: lalamoveEnabled && lalamoveConfigured,
      lalamove_api_key: lalamoveApiKey || null,
      lalamove_api_secret: lalamoveApiSecret || null,
      lalamove_market: lalamoveMarket,
      uber_direct_enabled: enabled,
      uber_direct_mode: mode,
      uber_pickup_address: pickupAddress || null,
      uber_pickup_phone: pickupPhone || null,
      uber_pickup_name: pickupName || null,
      conteudo_json: nextContent,
    };

    const { data, error } = await supabase
      .from("sites")
      .update(patch)
      .eq("id", resolved.siteId)
      .select("*")
      .maybeSingle();

    if (error || !data) {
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
              "Não foi possível salvar.",
          },
          { status: 500 },
        );
      }
      const store = storeFromSiteRow(fallback.data as Record<string, unknown>);
      return NextResponse.json({
        ok: true,
        platformReady: hasCentralUberCredentials(),
        uber: publicUberFieldsFromStore(store),
      });
    }

    const store = storeFromSiteRow(data as Record<string, unknown>);
    return NextResponse.json({
      ok: true,
      platformReady: hasCentralUberCredentials(),
      uber: publicUberFieldsFromStore(store),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao salvar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
