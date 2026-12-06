import { NextResponse } from "next/server";
import {
  affiliateMonthlyProfitCentavos,
  normalizeAfiliadoCodigo,
  parseAffiliateDomainType,
  resolveAffiliateCustomPricing,
  tipoDominioToDomainType,
} from "@/lib/saas/afiliados";
import {
  inferTipoDominioFromFqdn,
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
  type TipoDominio,
} from "@/lib/saas/domain";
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
      tipo_dominio?: TipoDominio;
      domainType?: string;
      domain_type?: string;
      customMonthlyPrice?: number | string;
      custom_monthly_price?: number | string;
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

    const domainTypeRaw =
      body.domainType ||
      body.domain_type ||
      conteudo.domain_type ||
      body.tipo_dominio ||
      conteudo.tipo_dominio ||
      inferTipoDominioFromFqdn(String(site.dominio || ""));

    const customMonthlyRaw =
      body.customMonthlyPrice ??
      body.custom_monthly_price ??
      (conteudo.custom_monthly_price > 0
        ? conteudo.custom_monthly_price
        : undefined) ??
      100;

    // Backend floor: Math.max(70, Number(customMonthlyPrice))
    const pricing = resolveAffiliateCustomPricing({
      domainType: domainTypeRaw,
      customMonthlyPrice: Math.max(70, Number(customMonthlyRaw)),
    });

    const tipoDominio: TipoDominio = parseTipoDominio(
      body.tipo_dominio || pricing.tipoDominio,
    );
    const domainType = parseAffiliateDomainType(
      domainTypeRaw || tipoDominioToDomainType(tipoDominio),
    );
    // Re-resolve if tipo_dominio override differed
    const finalPricing =
      domainType !== pricing.domainType
        ? resolveAffiliateCustomPricing({
            domainType,
            customMonthlyPrice: pricing.customMonthlyPrice,
          })
        : pricing;

    const affiliateProfitCentavos = affiliateMonthlyProfitCentavos(
      finalPricing.customMonthlyPrice,
    );

    const dominio =
      resolveDominioFqdn(
        sanitizeDomainSlug(body.dominio || site.dominio || "") ||
          String(body.dominio || site.dominio || ""),
        finalPricing.tipoDominio,
      ) || String(site.dominio || "");
    const nomeEmpresa = String(
      body.nomeEmpresa || site.nome_empresa || "Sua empresa",
    ).trim();
    const emailCliente = String(body.emailCliente || "").trim().toLowerCase();

    const nextConteudo = withContentDefaults(
      {
        ...conteudo,
        tipo_dominio: finalPricing.tipoDominio,
        domain_type: finalPricing.domainType,
        custom_monthly_price: finalPricing.customMonthlyPrice,
        first_month_price: finalPricing.firstMonthPrice,
        ...(afiliadoRef
          ? {
              afiliado_ref: afiliadoRef,
              comissao_afiliado_centavos: affiliateProfitCentavos,
              comissao_status:
                conteudo.comissao_status === "pago" ||
                conteudo.comissao_status === "solicitado" ||
                conteudo.comissao_status === "liberado"
                  ? conteudo.comissao_status
                  : "pendente",
            }
          : {}),
        ...(isStatusPrevia(String(site.status_pagamento || ""))
          ? { is_previa: false }
          : {}),
      },
      {},
    );

    const patch: Record<string, unknown> = {
      conteudo_json: nextConteudo,
      dominio,
      domain_type: finalPricing.domainType,
      custom_monthly_price: finalPricing.customMonthlyPrice,
      first_month_price: finalPricing.firstMonthPrice,
    };
    if (isStatusPrevia(String(site.status_pagamento || ""))) {
      patch.status_pagamento = "pendente";
    }

    // Persist pricing columns; ignore if migration not applied yet.
    {
      const { error: upErr } = await supabase
        .from("sites")
        .update(patch)
        .eq("id", siteId);
      if (upErr) {
        const msg = String(upErr.message || "").toLowerCase();
        if (
          msg.includes("domain_type") ||
          msg.includes("custom_monthly_price") ||
          msg.includes("first_month_price") ||
          msg.includes("column")
        ) {
          await supabase
            .from("sites")
            .update({
              conteudo_json: nextConteudo,
              dominio,
              ...(isStatusPrevia(String(site.status_pagamento || ""))
                ? { status_pagamento: "pendente" }
                : {}),
            })
            .eq("id", siteId);
        } else {
          throw upErr;
        }
      }
    }

    const stripe = getStripe();
    const base = appBaseUrl(request);

    const metadata: Record<string, string> = {
      siteId,
      dominio,
      nomeEmpresa,
      tipo_dominio: finalPricing.tipoDominio,
      domain_type: finalPricing.domainType,
      custom_monthly_price: String(finalPricing.customMonthlyPrice),
      first_month_price: String(finalPricing.firstMonthPrice),
      affiliate_monthly_profit: String(finalPricing.affiliateMonthlyProfit),
    };
    if (afiliadoRef) {
      metadata.ref_code = afiliadoRef;
      metadata.afiliado_ref = afiliadoRef;
      metadata.comissao_afiliado = String(affiliateProfitCentavos);
      metadata.comissao = String(Math.round(affiliateProfitCentavos / 100));
    }

    const monthlyLineItem = {
      quantity: 1,
      price_data: {
        currency: "brl" as const,
        unit_amount: finalPricing.monthlyCentavos,
        recurring: { interval: "month" as const },
        product_data: {
          name: `Manutenção mensal do site (${finalPricing.customMonthlyPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/mês)`,
          description: `Hospedagem e painel — ${nomeEmpresa} · ${
            finalPricing.domainType === "free"
              ? "subdomínio grátis"
              : "domínio .com.br"
          }`,
        },
      },
    };

    // free = recurring only; paid = recurring + one-time R$50 domain fee
    const line_items =
      finalPricing.domainType === "paid"
        ? [
            {
              quantity: 1,
              price_data: {
                currency: "brl" as const,
                unit_amount: finalPricing.domainFeeCentavos,
                product_data: {
                  name: `Taxa de domínio .com.br — ${dominio}`,
                  description: `Setup único R$ 50 · ${nomeEmpresa}`,
                },
              },
            },
            monthlyLineItem,
          ]
        : [monthlyLineItem];

    const firstChargeLabel =
      finalPricing.domainType === "paid"
        ? `Hoje: ${finalPricing.firstMonthPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} (mensalidade + taxa domínio R$ 50). Depois ${finalPricing.customMonthlyPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/mês.`
        : `Mensalidade ${finalPricing.customMonthlyPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/mês no subdomínio grátis.`;

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      locale: "pt-BR",
      allowed_payment_method_types: ["card"],
      ...(emailCliente ? { customer_email: emailCliente } : {}),
      client_reference_id: siteId,
      metadata,
      subscription_data: {
        metadata: {
          siteId,
          dominio,
          tipo_dominio: finalPricing.tipoDominio,
          domain_type: finalPricing.domainType,
          custom_monthly_price: String(finalPricing.customMonthlyPrice),
          affiliate_monthly_profit: String(finalPricing.affiliateMonthlyProfit),
          ...(afiliadoRef
            ? {
                ref_code: afiliadoRef,
                afiliado_ref: afiliadoRef,
                comissao_afiliado: String(affiliateProfitCentavos),
              }
            : {}),
        },
      },
      line_items,
      custom_text: {
        submit: {
          message: firstChargeLabel,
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
      afiliado_ref: afiliadoRef || "",
      domain_type: finalPricing.domainType,
      custom_monthly_price: finalPricing.customMonthlyPrice,
      first_month_price: finalPricing.firstMonthPrice,
      affiliate_monthly_profit: finalPricing.affiliateMonthlyProfit,
      ativacaoCentavos: finalPricing.domainFeeCentavos,
      comissaoCentavos: affiliateProfitCentavos,
      mensalCentavos: finalPricing.monthlyCentavos,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao criar checkout Stripe.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
