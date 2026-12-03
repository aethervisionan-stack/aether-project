import { NextResponse } from "next/server";
import {
  generateAccessCode,
  nextChargeDateISO,
} from "@/lib/saas/access-code";
import { toComBrDomain } from "@/lib/saas/domain";
import { provisionarDominioEApontarDNS } from "@/lib/saas/provision-domain";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";

/**
 * Stripe webhook stub for SaaS domain activation.
 * When STRIPE_WEBHOOK_SECRET is set, expects `Stripe-Signature` header presence
 * (full signature verify can be wired once Stripe SDK is added).
 * Metadata should include `siteId` and optional `dominio`.
 */
export async function POST(request: Request) {
  try {
    const secret = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
    if (secret) {
      const sig = request.headers.get("stripe-signature");
      if (!sig) {
        return NextResponse.json(
          { error: "Assinatura Stripe ausente." },
          { status: 401 },
        );
      }
      // Ready hook: swap in stripe.webhooks.constructEvent when SDK is installed.
    }

    const payload = (await request.json().catch(() => ({}))) as {
      type?: string;
      data?: {
        object?: {
          metadata?: { siteId?: string; site_id?: string; dominio?: string };
          id?: string;
        };
      };
      siteId?: string;
      dominio?: string;
    };

    const type = String(payload.type || "");
    const isPaidEvent =
      !type ||
      type === "checkout.session.completed" ||
      type === "payment_intent.succeeded" ||
      type === "invoice.paid";

    if (!isPaidEvent) {
      return NextResponse.json({ received: true, ignored: type });
    }

    const meta = payload.data?.object?.metadata || {};
    const siteId = String(
      meta.siteId || meta.site_id || payload.siteId || "",
    ).trim();
    const dominioRaw = String(meta.dominio || payload.dominio || "").trim();

    if (!siteId) {
      return NextResponse.json(
        { error: "metadata.siteId ausente no evento Stripe." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from("sites")
      .select("id, dominio, cidade, estilo, conteudo_json")
      .eq("id", siteId)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Site não encontrado para o webhook." },
        { status: 404 },
      );
    }

    const dominio =
      toComBrDomain(dominioRaw) ||
      toComBrDomain(existing.dominio) ||
      existing.dominio;

    const provision = await provisionarDominioEApontarDNS(siteId, dominio);
    const prev = withContentDefaults(
      (provision.site?.conteudo_json ||
        existing.conteudo_json) as Partial<ConteudoSite>,
      { cidade: existing.cidade, estilo: existing.estilo },
    );
    const codigo_acesso = prev.codigo_acesso || generateAccessCode();
    const conteudo = withContentDefaults(
      {
        ...prev,
        dominio_status: provision.dominio_status,
        codigo_acesso,
        assinatura_status: "ativa",
        assinatura_proxima_cobranca:
          prev.assinatura_proxima_cobranca || nextChargeDateISO(),
      },
      { cidade: existing.cidade, estilo: existing.estilo },
    );

    await supabase
      .from("sites")
      .update({
        status_pagamento: "ativo",
        dominio: provision.dominio,
        conteudo_json: conteudo,
      })
      .eq("id", siteId);

    return NextResponse.json({
      received: true,
      siteId,
      dominio: provision.dominio,
      dominio_status: provision.dominio_status,
      codigo_acesso,
      mensagem: provision.mensagem,
      ok: provision.ok,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha no webhook Stripe.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
