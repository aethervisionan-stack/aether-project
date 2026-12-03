import { NextResponse } from "next/server";
import { toComBrDomain } from "@/lib/saas/domain";
import { appBaseUrl, getStripe } from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      siteId?: string;
      dominio?: string;
      nomeEmpresa?: string;
      emailCliente?: string;
    };

    const siteId = String(body.siteId || "").trim();
    if (!siteId) {
      return NextResponse.json(
        { error: "siteId é obrigatório." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: site, error: siteErr } = await supabase
      .from("sites")
      .select("id, nome_empresa, dominio, status_pagamento, conteudo_json")
      .eq("id", siteId)
      .maybeSingle();

    if (siteErr || !site) {
      return NextResponse.json(
        { error: "Site não encontrado." },
        { status: 404 },
      );
    }

    const dominio =
      toComBrDomain(body.dominio || "") ||
      toComBrDomain(site.dominio) ||
      site.dominio;
    const nomeEmpresa =
      String(body.nomeEmpresa || site.nome_empresa || "Sua empresa").trim();
    const emailCliente = String(body.emailCliente || "").trim().toLowerCase();

    const stripe = getStripe();
    const base = appBaseUrl(request);

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      locale: "pt-BR",
      // SDK v23 create params use allowed_*; card-only filter.
      allowed_payment_method_types: ["card"],
      ...(emailCliente ? { customer_email: emailCliente } : {}),
      client_reference_id: siteId,
      metadata: {
        siteId,
        dominio,
        nomeEmpresa,
      },
      subscription_data: {
        trial_period_days: 30,
        metadata: {
          siteId,
          dominio,
        },
      },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "brl",
            unit_amount: 15000, // R$ 150 ativação + domínio
            product_data: {
              name: `Ativação + registro do domínio ${dominio}`,
              description: `Setup e 1º mês para ${nomeEmpresa}`,
            },
          },
        },
        {
          quantity: 1,
          price_data: {
            currency: "brl",
            unit_amount: 5000, // R$ 50/mês manutenção
            recurring: { interval: "month" },
            product_data: {
              name: "Manutenção mensal do site",
              description: `Hospedagem e painel — ${nomeEmpresa}`,
            },
          },
        },
      ],
      custom_text: {
        submit: {
          message:
            "Hoje você paga R$ 150 (ativação + domínio). A mensalidade de R$ 50 começa em 30 dias no cartão.",
        },
      },
      success_url: `${base}/preview/${encodeURIComponent(siteId)}?pagamento=sucesso&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/preview/${encodeURIComponent(siteId)}?pagamento=cancelado`,
    });

    if (!session.url) {
      return NextResponse.json(
        { error: "Stripe não retornou URL de checkout." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao criar checkout Stripe.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
