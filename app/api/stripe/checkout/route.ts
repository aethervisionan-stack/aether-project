import { NextResponse } from "next/server";
import {
  normalizeAfiliadoCodigo,
  pricingForAfiliadoRef,
} from "@/lib/saas/afiliados";
import { resolveComissaoDinamicaParaRef } from "@/lib/saas/afiliados-server";
import { toComBrDomain } from "@/lib/saas/domain";
import { appBaseUrl, getStripe } from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { isStatusPrevia } from "@/lib/saas/previas";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      siteId?: string;
      dominio?: string;
      nomeEmpresa?: string;
      emailCliente?: string;
      afiliado_ref?: string;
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

    const conteudo = withContentDefaults(
      site.conteudo_json as Partial<ConteudoSite>,
      {},
    );
    const afiliadoRef = normalizeAfiliadoCodigo(
      body.afiliado_ref || conteudo.afiliado_ref || "",
    );
    const comissaoDinamica = afiliadoRef
      ? await resolveComissaoDinamicaParaRef(afiliadoRef)
      : 0;
    // vendas proxy: resolveVip uses count; pass enough so pricing matches commission
    const pricingBase = pricingForAfiliadoRef(afiliadoRef);
    const pricing = pricingBase.afiliadoAtivo
      ? {
          ...pricingBase,
          comissaoCentavos: comissaoDinamica || pricingBase.comissaoCentavos,
        }
      : pricingBase;

    const dominio =
      toComBrDomain(body.dominio || "") ||
      toComBrDomain(site.dominio) ||
      site.dominio;
    const nomeEmpresa =
      String(body.nomeEmpresa || site.nome_empresa || "Sua empresa").trim();
    const emailCliente = String(body.emailCliente || "").trim().toLowerCase();

    // Persist afiliado_ref; promote quick-preview → pendente before Stripe.
    const needsRefPersist =
      pricing.afiliadoAtivo && conteudo.afiliado_ref !== afiliadoRef;
    const needsPromote = isStatusPrevia(String(site.status_pagamento || ""));
    if (needsRefPersist || needsPromote) {
      const nextConteudo = withContentDefaults(
        {
          ...conteudo,
          ...(pricing.afiliadoAtivo
            ? {
                afiliado_ref: afiliadoRef,
                comissao_afiliado_centavos: pricing.comissaoCentavos,
                comissao_status:
                  conteudo.comissao_status === "pago" ||
                  conteudo.comissao_status === "solicitado" ||
                  conteudo.comissao_status === "liberado"
                    ? conteudo.comissao_status
                    : "pendente",
              }
            : {}),
          ...(needsPromote ? { is_previa: false } : {}),
        },
        {},
      );
      const patch: Record<string, unknown> = { conteudo_json: nextConteudo };
      if (needsPromote) patch.status_pagamento = "pendente";
      await supabase.from("sites").update(patch).eq("id", siteId);
    }

    const stripe = getStripe();
    const base = appBaseUrl(request);

    const metadata: Record<string, string> = {
      siteId,
      dominio,
      nomeEmpresa,
    };
    if (pricing.afiliadoAtivo) {
      metadata.afiliado_ref = afiliadoRef;
      metadata.comissao_afiliado = String(pricing.comissaoCentavos);
      metadata.comissao = String(Math.round(pricing.comissaoCentavos / 100));
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      locale: "pt-BR",
      // SDK v23 create params use allowed_*; card-only filter.
      allowed_payment_method_types: ["card"],
      ...(emailCliente ? { customer_email: emailCliente } : {}),
      client_reference_id: siteId,
      metadata,
      subscription_data: {
        trial_period_days: 30,
        metadata: {
          siteId,
          dominio,
          ...(pricing.afiliadoAtivo
            ? {
                afiliado_ref: afiliadoRef,
                comissao_afiliado: String(pricing.comissaoCentavos),
              }
            : {}),
        },
      },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "brl",
            unit_amount: pricing.ativacaoCentavos,
            product_data: {
              name: pricing.afiliadoAtivo
                ? `${pricing.ativacaoLabel} — ${dominio}`
                : `Ativação + registro do domínio ${dominio}`,
              description: pricing.afiliadoAtivo
                ? `Via parceiro ${afiliadoRef} · ${nomeEmpresa}`
                : `Setup e 1º mês para ${nomeEmpresa}`,
            },
          },
        },
        {
          quantity: 1,
          price_data: {
            currency: "brl",
            unit_amount: pricing.mensalCentavos,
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
          message: pricing.checkoutSubmitMessage,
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
      afiliado_ref: pricing.afiliadoAtivo ? afiliadoRef : "",
      ativacaoCentavos: pricing.ativacaoCentavos,
      comissaoCentavos: pricing.comissaoCentavos,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao criar checkout Stripe.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
