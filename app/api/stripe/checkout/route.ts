import { NextResponse } from "next/server";
import {
  normalizeAfiliadoCodigo,
  pricingForAfiliadoRef,
} from "@/lib/saas/afiliados";
import { resolveComissaoDinamicaParaRef } from "@/lib/saas/afiliados-server";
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
    const tipoDominio: TipoDominio = parseTipoDominio(
      body.tipo_dominio ||
        conteudo.tipo_dominio ||
        inferTipoDominioFromFqdn(String(site.dominio || "")),
    );
    const comissaoDinamica = afiliadoRef
      ? await resolveComissaoDinamicaParaRef(afiliadoRef)
      : 0;
    // vendas proxy: resolveVip uses count; pass enough so pricing matches commission
    const pricingBase = pricingForAfiliadoRef(afiliadoRef, 0, tipoDominio);
    const pricing =
      pricingBase.afiliadoAtivo && tipoDominio === "dominio_proprio"
        ? {
            ...pricingBase,
            // VIP dynamic commission only applies to paid .com.br path.
            comissaoCentavos: Math.max(
              pricingBase.comissaoCentavos,
              comissaoDinamica || 0,
            ),
            ativacaoCentavos: Math.max(
              pricingBase.ativacaoCentavos,
              (Math.max(pricingBase.comissaoCentavos, comissaoDinamica || 0) ||
                0) + pricingBase.retencaoPlataformaCentavos,
            ),
          }
        : pricingBase;

    const dominio =
      resolveDominioFqdn(
        sanitizeDomainSlug(body.dominio || site.dominio || "") ||
          String(body.dominio || site.dominio || ""),
        tipoDominio,
      ) || String(site.dominio || "");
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
          tipo_dominio: tipoDominio,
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
      const patch: Record<string, unknown> = {
        conteudo_json: nextConteudo,
        ...(dominio ? { dominio } : {}),
      };
      if (needsPromote) patch.status_pagamento = "pendente";
      await supabase.from("sites").update(patch).eq("id", siteId);
    } else if (conteudo.tipo_dominio !== tipoDominio || (dominio && dominio !== site.dominio)) {
      await supabase
        .from("sites")
        .update({
          dominio,
          conteudo_json: withContentDefaults(
            { ...conteudo, tipo_dominio: tipoDominio },
            {},
          ),
        })
        .eq("id", siteId);
    }

    const stripe = getStripe();
    const base = appBaseUrl(request);

    const metadata: Record<string, string> = {
      siteId,
      dominio,
      nomeEmpresa,
      tipo_dominio: tipoDominio,
    };
    if (pricing.afiliadoAtivo) {
      // ref_code + afiliado_ref: renewals keep eternal affiliate link on invoice.paid
      metadata.ref_code = afiliadoRef;
      metadata.afiliado_ref = afiliadoRef;
      metadata.comissao_afiliado = String(pricing.comissaoCentavos);
      metadata.comissao = String(Math.round(pricing.comissaoCentavos / 100));
    }

    // Prefer Dashboard Price (R$ 70/mês). Fallback: dynamic price_data at PRECO_MENSAL_CENTAVOS.
    const stripePriceId = String(process.env.STRIPE_PRICE_ID || "")
      .trim()
      .replace(/^['"]|['"]$/g, "");
    const hasStripePriceId =
      Boolean(stripePriceId) &&
      !/^(sua_|your_|xxx|placeholder|price_xxx)/i.test(stripePriceId);

    const monthlyLineItem = hasStripePriceId
      ? { quantity: 1, price: stripePriceId }
      : {
          quantity: 1,
          price_data: {
            currency: "brl" as const,
            // PRECO_MENSAL_CENTAVOS (R$70) — applies to subdominio_gratis AND dominio_proprio
            unit_amount: pricing.mensalCentavos,
            recurring: { interval: "month" as const },
            product_data: {
              name: "Manutenção mensal do site (R$ 70,00/mês após 30 dias)",
              description: `Hospedagem e painel — ${nomeEmpresa} · trial 30 dias · válido para ${
                tipoDominio === "subdominio_gratis"
                  ? "endereço grátis"
                  : "domínio .com.br"
              }`,
            },
          },
        };

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      locale: "pt-BR",
      // SDK v23 create params use allowed_*; card-only filter.
      allowed_payment_method_types: ["card"],
      ...(emailCliente ? { customer_email: emailCliente } : {}),
      client_reference_id: siteId,
      metadata,
      subscription_data: {
        // Same 30-day trial + R$70/mês for BOTH tipo_dominio options.
        trial_period_days: 30,
        metadata: {
          siteId,
          dominio,
          tipo_dominio: tipoDominio,
          ...(pricing.afiliadoAtivo
            ? {
                ref_code: afiliadoRef,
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
                : tipoDominio === "subdominio_gratis"
                  ? `Ativação + endereço grátis ${dominio}`
                  : `Ativação + registro do domínio ${dominio}`,
              description: pricing.afiliadoAtivo
                ? `Via parceiro ${afiliadoRef} · ${nomeEmpresa} · retenção R$ ${(pricing.retencaoPlataformaCentavos / 100).toFixed(0)}`
                : `Setup para ${nomeEmpresa} (${tipoDominio})`,
            },
          },
        },
        monthlyLineItem,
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
