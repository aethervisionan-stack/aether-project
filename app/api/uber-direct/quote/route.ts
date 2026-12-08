import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  createQuote,
  ensureFreshUberQuote,
  storeFromSiteRow,
} from "@/services/uberDirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const siteId = String(body.siteId || body.storeId || "").trim();
    const dropoffAddress = String(
      body.dropoffAddress || body.address || "",
    ).trim();
    const dropoffCep = String(body.dropoffCep || body.cep || "").trim();
    const orderProductsBrl = Number(
      body.orderProductsBrl ?? body.valorProdutos ?? body.productsTotal ?? 0,
    );
    const refresh = body.refresh === true || body.refresh === "true";
    const existingQuoteId = String(body.quoteId || body.quote_id || "").trim();
    const existingExpires = String(
      body.quoteExpiresAt || body.quote_expires_at || "",
    ).trim();
    const existingFeeCents = Number(body.uber_fee_cents ?? body.uberFeeCents);

    if (!siteId) {
      return NextResponse.json({ error: "siteId obrigatório" }, { status: 400 });
    }
    if (!dropoffAddress && !dropoffCep) {
      return NextResponse.json(
        { error: "Informe o endereço ou CEP de entrega." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", siteId)
      .maybeSingle();

    const demoFallback =
      String(body.demo || "").trim() === "true" || siteId.startsWith("demo");

    let store;
    if (data) {
      store = storeFromSiteRow(data as Record<string, unknown>);
    } else if (demoFallback) {
      store = {
        id: siteId,
        uber_direct_enabled: true,
        uber_direct_mode: "demo" as const,
        uber_fee_mode: "customer_pays_exact" as const,
        nome_empresa: "Demo",
        conteudo_json: {
          uber_direct_enabled: true,
          uber_direct_mode: "demo",
          uber_fee_mode: "customer_pays_exact",
        },
      };
    } else {
      return NextResponse.json(
        { error: error?.message || "Loja não encontrada." },
        { status: 404 },
      );
    }

    const quoteInput = {
      dropoffAddress: dropoffAddress || `CEP ${dropoffCep}`,
      dropoffCep,
      pickupAddress: String(body.pickupAddress || "").trim() || undefined,
      orderProductsBrl: Number.isFinite(orderProductsBrl)
        ? orderProductsBrl
        : 0,
    };

    const quote =
      refresh || existingQuoteId
        ? await ensureFreshUberQuote(store, {
            ...quoteInput,
            quoteId: existingQuoteId || undefined,
            quoteExpiresAt: existingExpires || undefined,
            uberFeeCents: Number.isFinite(existingFeeCents)
              ? existingFeeCents
              : undefined,
          })
        : await createQuote(store, quoteInput);

    return NextResponse.json(quote, { status: quote.ok ? 200 : 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "quote_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
