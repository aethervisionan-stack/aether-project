import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  createQuote,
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

    if (error || !data) {
      // Allow demo quote for ephemeral preview ids without DB row
      if (String(body.demo || "").trim() === "true" || siteId.startsWith("demo")) {
        const quote = await createQuote(
          {
            id: siteId,
            uber_direct_enabled: true,
            uber_direct_mode: "demo",
            nome_empresa: "Demo",
            conteudo_json: { uber_direct_enabled: true, uber_direct_mode: "demo" },
          },
          {
            dropoffAddress: dropoffAddress || `CEP ${dropoffCep}`,
            dropoffCep,
            pickupAddress: String(body.pickupAddress || "").trim(),
          },
        );
        return NextResponse.json(quote);
      }
      return NextResponse.json(
        { error: error?.message || "Loja não encontrada." },
        { status: 404 },
      );
    }

    const store = storeFromSiteRow(data as Record<string, unknown>);
    const quote = await createQuote(store, {
      dropoffAddress: dropoffAddress || `CEP ${dropoffCep}`,
      dropoffCep,
      pickupAddress: String(body.pickupAddress || "").trim() || undefined,
    });

    return NextResponse.json(quote, { status: quote.ok ? 200 : 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "quote_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
