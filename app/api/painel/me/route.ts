import { NextResponse } from "next/server";
import { normalizeWhatsappDigits } from "@/lib/saas/access-code";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { hasStripeSecretKey } from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";
import { mergeUberIntoConteudo } from "@/lib/saas/uber-direct-public";
import {
  resolveUberDirectMode,
  storeFromSiteRow,
} from "@/services/uberDirect";

export const runtime = "nodejs";

function mapSite(row: Record<string, unknown>): SiteRecord {
  const store = storeFromSiteRow(row);
  const pixTipo = String(row.pix_tipo || "").trim();
  const pixChave = String(row.pix_chave || "").trim();
  const pixTitularNome = String(row.pix_titular_nome || "").trim();
  const pixCidade = String(row.pix_cidade || "").trim();
  const metaPixelId = String(row.meta_pixel_id || "")
    .replace(/\D+/g, "")
    .slice(0, 20);
  const ga4MeasurementId = String(row.ga4_measurement_id || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .slice(0, 24);
  const conteudo = mergeUberIntoConteudo(
    withContentDefaults(
      {
        ...(row.conteudo_json as Partial<ConteudoSite>),
        ...(pixChave ? { chavePix: pixChave } : {}),
        ...(pixTipo ? { pixTipo } : {}),
        ...(pixTitularNome ? { pixTitularNome } : {}),
        ...(pixCidade ? { pixCidade } : {}),
        ...(metaPixelId ? { metaPixelId } : {}),
        ...(ga4MeasurementId ? { ga4MeasurementId } : {}),
      },
      {
        cidade: String(row.cidade || ""),
      },
    ),
    store,
  );
  return {
    id: String(row.id),
    nome_empresa: String(row.nome_empresa || ""),
    dominio: String(row.dominio || ""),
    whatsapp: String(row.whatsapp || ""),
    cidade: String(row.cidade || ""),
    estilo: row.estilo as SiteRecord["estilo"],
    imagens_urls: Array.isArray(row.imagens_urls)
      ? (row.imagens_urls as string[])
      : [],
    status_pagamento: String(row.status_pagamento || ""),
    owner_id: (row.owner_id as string) || conteudo.owner_id || null,
    owner_email: (row.owner_email as string) || conteudo.owner_email || null,
    owner_phone: (row.owner_phone as string) || conteudo.owner_phone || null,
    uber_direct_enabled: Boolean(store.uber_direct_enabled),
    uber_direct_mode: resolveUberDirectMode(store),
    uber_customer_id: null,
    uber_client_id: null,
    uber_client_secret: null,
    uber_pickup_address: store.uber_pickup_address,
    uber_pickup_phone: store.uber_pickup_phone,
    uber_pickup_name: store.uber_pickup_name,
    delivery_mode: (conteudo.delivery_mode || null) as SiteRecord["delivery_mode"],
    own_delivery_fee_type: conteudo.own_delivery_fee_type,
    own_delivery_fixed_fee: conteudo.own_delivery_fixed_fee,
    own_delivery_estimated_minutes: conteudo.own_delivery_estimated_minutes,
    pix_tipo: pixTipo || conteudo.pixTipo || null,
    pix_chave: pixChave || conteudo.chavePix || null,
    pix_titular_nome: pixTitularNome || conteudo.pixTitularNome || null,
    pix_cidade: pixCidade || conteudo.pixCidade || null,
    meta_pixel_id: metaPixelId || conteudo.metaPixelId || null,
    ga4_measurement_id: ga4MeasurementId || conteudo.ga4MeasurementId || null,
    conteudo_json: conteudo,
  };
}

function ownedByUser(
  row: Record<string, unknown>,
  userId: string,
  email: string,
  phone: string,
): boolean {
  const c = withContentDefaults(row.conteudo_json as Partial<ConteudoSite>, {});
  if (String(row.owner_id || "") === userId || c.owner_id === userId) {
    return true;
  }
  if (email) {
    const e = email.toLowerCase();
    if (String(row.owner_email || "").toLowerCase() === e) return true;
    if (c.owner_email.toLowerCase() === e) return true;
  }
  if (phone) {
    const p = normalizeWhatsappDigits(phone);
    const candidates = [
      String(row.owner_phone || ""),
      c.owner_phone,
      String(row.whatsapp || ""),
    ].map(normalizeWhatsappDigits);
    if (p && candidates.some((x) => x && (x === p || x.endsWith(p.slice(-11))))) {
      return true;
    }
  }
  return false;
}

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    // 1) Supabase Auth session
    try {
      const auth = await createSupabaseServerClient();
      const { data: userData } = await auth.auth.getUser();
      const user = userData.user;
      if (user) {
        const email = String(user.email || "").toLowerCase();
        const phone = String(user.phone || "");

        let rows: Record<string, unknown>[] = [];

        const byOwnerId = await supabase
          .from("sites")
          .select("*")
          .eq("owner_id", user.id)
          .limit(50);
        if (!byOwnerId.error && byOwnerId.data?.length) {
          rows = byOwnerId.data as Record<string, unknown>[];
        } else {
          const { data: all } = await supabase.from("sites").select("*").limit(120);
          rows = ((all || []) as Record<string, unknown>[]).filter((r) =>
            ownedByUser(r, user.id, email, phone),
          );
        }

        const sites = rows.map(mapSite);
        return NextResponse.json({
          auth: "supabase",
          user: { id: user.id, email, phone },
          sites,
          site: sites[0] || null,
          stripeConnectAvailable: hasStripeSecretKey(),
        });
      }
    } catch {
      /* fall through to demo cookie */
    }

    // 2) Legacy / demo HMAC cookie
    const session = await readPainelSessionFromCookies();
    if (!session?.siteId) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", session.siteId)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "Sessão inválida. Entre novamente." },
        { status: 401 },
      );
    }

    const site = mapSite(data as Record<string, unknown>);
    return NextResponse.json({
      auth: "demo",
      user: null,
      sites: [site],
      site,
      stripeConnectAvailable: hasStripeSecretKey(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao carregar o painel.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
