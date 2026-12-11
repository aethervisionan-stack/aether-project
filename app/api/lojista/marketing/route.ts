import { NextResponse } from "next/server";
import {
  normalizeGa4MeasurementId,
  normalizeMetaPixelId,
} from "@/lib/saas/storefront-tracking";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/lojista/marketing
 * Saves optional Meta Pixel ID + GA4 Measurement ID on public.sites
 * + mirrors into conteudo_json for storefront injection.
 * Empty strings clear the IDs.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const siteId = String(body.siteId || body.site_id || "").trim();
    if (!siteId) {
      return NextResponse.json(
        { error: "siteId é obrigatório." },
        { status: 400 },
      );
    }

    const metaRaw = String(
      body.metaPixelId ?? body.meta_pixel_id ?? "",
    ).trim();
    const ga4Raw = String(
      body.ga4MeasurementId ?? body.ga4_measurement_id ?? "",
    ).trim();

    const metaPixelId = metaRaw ? normalizeMetaPixelId(metaRaw) : "";
    const ga4MeasurementId = ga4Raw
      ? normalizeGa4MeasurementId(ga4Raw)
      : "";

    if (metaRaw && !metaPixelId) {
      return NextResponse.json(
        {
          error:
            "Meta Pixel ID inválido. Use só os números do Pixel (ex.: 123456789012345).",
        },
        { status: 400 },
      );
    }
    if (ga4Raw && !ga4MeasurementId) {
      return NextResponse.json(
        {
          error:
            "GA4 Measurement ID inválido. Use o formato G-XXXXXXXXXX.",
        },
        { status: 400 },
      );
    }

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

    const prev = withContentDefaults(
      existing.conteudo_json as Partial<ConteudoSite>,
      { cidade: String(existing.cidade || ""), estilo: existing.estilo },
    );

    const nextContent: ConteudoSite = {
      ...prev,
      metaPixelId,
      ga4MeasurementId,
    };

    const basePatch: Record<string, unknown> = {
      conteudo_json: nextContent,
      meta_pixel_id: metaPixelId,
      ga4_measurement_id: ga4MeasurementId,
    };

    let updated = existing as Record<string, unknown>;
    const { data: withCols, error: colErr } = await supabase
      .from("sites")
      .update(basePatch)
      .eq("id", siteId)
      .select("*")
      .maybeSingle();

    if (colErr) {
      const msg = String(colErr.message || colErr);
      if (/meta_pixel|ga4_measurement|column/i.test(msg)) {
        const { data: jsonOnly, error: jsonErr } = await supabase
          .from("sites")
          .update({ conteudo_json: nextContent })
          .eq("id", siteId)
          .select("*")
          .maybeSingle();
        if (jsonErr) throw jsonErr;
        updated = (jsonOnly || existing) as Record<string, unknown>;
      } else {
        throw colErr;
      }
    } else if (withCols) {
      updated = withCols as Record<string, unknown>;
    }

    const parts: string[] = [];
    if (metaPixelId) parts.push("Meta Pixel");
    if (ga4MeasurementId) parts.push("GA4");
    const status =
      parts.length > 0
        ? `✅ Tracking ativo: ${parts.join(" + ")}`
        : "Tracking desativado (IDs limpos)";

    return NextResponse.json({
      ok: true,
      siteId,
      marketing: {
        metaPixelId,
        ga4MeasurementId,
      },
      status,
      site: updated,
      hint:
        "Se as colunas meta_pixel_id / ga4_measurement_id ainda não existem, cole docs/20260411_sites_marketing_pixels.sql no SQL Editor do Supabase.",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao salvar tracking.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
