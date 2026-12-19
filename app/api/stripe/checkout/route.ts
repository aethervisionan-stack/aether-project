import { NextResponse } from "next/server";
import {
  COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
  PRECO_MENSAL_CENTAVOS,
  TRIAL_PERIOD_DAYS,
  affiliateSetupProfitCentavos,
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
  parseAffiliateDomainType,
  resolveAffiliateCustomPricing,
  resolveOfficialDirectPricing,
  tipoDominioToDomainType,
} from "@/lib/saas/afiliados";
import {
  inferTipoDominioFromFqdn,
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
  storefrontSlugFromDominio,
  type TipoDominio,
} from "@/lib/saas/domain";
import { appBaseUrl, getStripe } from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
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
      setupFee?: number | string;
      setup_fee?: number | string;
      /** @deprecated ignored — monthly locked at 70 */
      customMonthlyPrice?: number | string;
      custom_monthly_price?: number | string;
      acceptedTerms?: boolean;
      aceitouTermos?: boolean;
    };

    const siteId = String(body.siteId || "").trim();
    if (!siteId) {
      return NextResponse.json(
        { error: "siteId é obrigatório." },
        { status: 400 },
      );
    }

    const earlyImp = body.setupFee ?? body.setup_fee ?? (body as { imp?: unknown }).imp;
    if (earlyImp !== undefined && earlyImp !== null && String(earlyImp).trim() !== "") {
      const { validateOfferImp } = await import("@/lib/security/partnerGuard");
      const { parseAffiliateDomainType } = await import("@/lib/saas/afiliados");
      const impCheck = validateOfferImp(
        earlyImp,
        parseAffiliateDomainType(body.domainType || body.domain_type || body.tipo_dominio),
      );
      if (!impCheck.ok) {
        return NextResponse.json(
          { error: impCheck.error || "Implantação inválida." },
          { status: 400 },
        );
      }
    }

    const acceptedTerms =
      body.acceptedTerms === true || body.aceitouTermos === true;
    const authUser = await getSupabaseAuthUser();
    if (!authUser) {
      return NextResponse.json(
        {
          error: "auth_required",
          message:
            "Entre com o Google para ativar a loja. Depois do login você volta para esta prévia.",
        },
        { status: 401 },
      );
    }

    if (!acceptedTerms) {
      return NextResponse.json(
        {
          error: "terms_required",
          message:
            "Aceite os Termos de Uso e a Política de Privacidade antes de finalizar o cadastro/pagamento.",
        },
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
    const { sanitizeOfferRef, validateOfferImp } = await import(
      "@/lib/security/partnerGuard"
    );
    const bodyImp = body.setupFee ?? body.setup_fee ?? (body as { imp?: unknown }).imp;
    let afiliadoRef = isAfiliadoCodigoAtivo(
      sanitizeOfferRef(conteudo.afiliado_ref || body.afiliado_ref || ""),
    )
      ? sanitizeOfferRef(conteudo.afiliado_ref || body.afiliado_ref || "")
      : "";

    const domainTypeRaw =
      body.domainType ||
      body.domain_type ||
      conteudo.domain_type ||
      body.tipo_dominio ||
      conteudo.tipo_dominio ||
      inferTipoDominioFromFqdn(String(site.dominio || ""));

    if (bodyImp !== undefined && bodyImp !== null && String(bodyImp).trim() !== "") {
      const domainGuess = parseAffiliateDomainType(
        body.domainType ||
          body.domain_type ||
          conteudo.domain_type ||
          body.tipo_dominio ||
          conteudo.tipo_dominio,
      );
      const impCheck = validateOfferImp(bodyImp, domainGuess);
      if (!impCheck.ok) {
        return NextResponse.json(
          { error: impCheck.error || "Implantação inválida." },
          { status: 400 },
        );
      }
    }

    const { safeAffiliateRefForBuyer } = await import(
      "@/lib/saas/afiliados-server"
    );
    if (afiliadoRef) {
      afiliadoRef = await safeAffiliateRefForBuyer({
        codigo: afiliadoRef,
        userId: authUser.id,
        email: authUser.email || body.emailCliente || conteudo.owner_email,
        documento: String(
          (conteudo as { lojista_cpf_cnpj?: string }).lojista_cpf_cnpj || "",
        ),
      });
    }

    const setupRaw = afiliadoRef ? conteudo.setup_fee : undefined;

    // Direct lojista (no affiliate): lock official tabela cheia R$300 / R$400.
    // Partner /parceiros path keeps adjustable implant via setupFee.
    const pricing = afiliadoRef
      ? resolveAffiliateCustomPricing({
          domainType: domainTypeRaw,
          setupFee: setupRaw,
        })
      : resolveOfficialDirectPricing({
          domainType: domainTypeRaw,
        });

    const tipoDominio: TipoDominio = parseTipoDominio(
      body.tipo_dominio || pricing.tipoDominio,
    );
    const domainType = parseAffiliateDomainType(
      domainTypeRaw || tipoDominioToDomainType(tipoDominio),
    );
    const finalPricing =
      domainType !== pricing.domainType
        ? afiliadoRef
          ? resolveAffiliateCustomPricing({
              domainType,
              setupFee: pricing.setupFee,
            })
          : resolveOfficialDirectPricing({ domainType })
        : pricing;

    const affiliateMonthlyCentavos = COMISSAO_MENSAL_RECORRENTE_CENTAVOS;
    const affiliateSetupCentavos = affiliateSetupProfitCentavos(
      finalPricing.setupFee,
      finalPricing.domainType,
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
    const emailCliente = String(
      body.emailCliente || authUser.email || "",
    )
      .trim()
      .toLowerCase();

    const nextConteudo = withContentDefaults(
      {
        ...conteudo,
        tipo_dominio: finalPricing.tipoDominio,
        domain_type: finalPricing.domainType,
        setup_fee: finalPricing.setupFee,
        custom_monthly_price: finalPricing.customMonthlyPrice,
        first_month_price: finalPricing.firstMonthPrice,
        affiliate_setup_profit: finalPricing.affiliateSetupProfit,
        ...(afiliadoRef
          ? {
              afiliado_ref: afiliadoRef,
              comissao_afiliado_centavos: affiliateSetupCentavos,
              comissao_status:
                conteudo.comissao_status === "pago" ||
                conteudo.comissao_status === "solicitado" ||
                conteudo.comissao_status === "liberado"
                  ? conteudo.comissao_status
                  : "pendente",
            }
          : {}),
        // Keep is_previa true until paid activation (webhook / painel verify).
        owner_id: authUser.id,
        owner_email: emailCliente || String(authUser.email || "").toLowerCase(),
      },
      {},
    );

    const patch: Record<string, unknown> = {
      conteudo_json: nextConteudo,
      dominio,
      domain_type: finalPricing.domainType,
      setup_fee: finalPricing.setupFee,
      custom_monthly_price: finalPricing.customMonthlyPrice,
      first_month_price: finalPricing.firstMonthPrice,
      owner_id: authUser.id,
    };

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
          msg.includes("setup_fee") ||
          msg.includes("custom_monthly_price") ||
          msg.includes("first_month_price") ||
          msg.includes("column")
        ) {
          await supabase
            .from("sites")
            .update({
              conteudo_json: nextConteudo,
              dominio,
              owner_id: authUser.id,
            })
            .eq("id", siteId);
        } else {
          throw upErr;
        }
      }
    }

    const stripe = getStripe();
    const base = appBaseUrl(request);
    const stripePriceId = String(process.env.STRIPE_PRICE_ID || "").trim();

    const metadata: Record<string, string> = {
      siteId,
      dominio,
      nomeEmpresa,
      tipo_dominio: finalPricing.tipoDominio,
      domain_type: finalPricing.domainType,
      setup_fee: String(finalPricing.setupFee),
      custom_monthly_price: String(finalPricing.customMonthlyPrice),
      first_month_price: String(finalPricing.firstMonthPrice),
      affiliate_monthly_profit: String(finalPricing.affiliateMonthlyProfit),
      affiliate_setup_profit: String(finalPricing.affiliateSetupProfit),
      user_id: authUser.id,
      owner_id: authUser.id,
      owner_email: emailCliente || String(authUser.email || "").toLowerCase(),
    };
    if (afiliadoRef) {
      metadata.ref_code = afiliadoRef;
      metadata.afiliado_ref = afiliadoRef;
      // Implant / setup profit credited on activation (paid: setup − R$50).
      // Recurring R$20 is credited later on invoice.paid subscription_cycle.
      metadata.comissao_afiliado = String(affiliateSetupCentavos);
      metadata.comissao = String(
        Math.round(affiliateSetupCentavos / 100),
      );
      metadata.comissao_mensal_afiliado = String(affiliateMonthlyCentavos);
    }

    const monthlyLineItem = stripePriceId
      ? {
          quantity: 1,
          price: stripePriceId,
        }
      : {
          quantity: 1,
          price_data: {
            currency: "brl" as const,
            unit_amount: PRECO_MENSAL_CENTAVOS,
            recurring: { interval: "month" as const },
            product_data: {
              name: `Manutenção mensal do site (R$ 70,00/mês)`,
              description: `Hospedagem e painel — ${nomeEmpresa} · ${
                finalPricing.domainType === "free"
                  ? "subdomínio grátis"
                  : "domínio .com.br"
              }`,
            },
          },
        };

    // One-time setup line only when setup > 0 (paid min 50 via resolve).
    const line_items =
      finalPricing.setupFee > 0
        ? [
            {
              quantity: 1,
              price_data: {
                currency: "brl" as const,
                unit_amount: finalPricing.setupFeeCentavos,
                product_data: {
                  name:
                    finalPricing.domainType === "paid"
                      ? `Taxa de implantação / domínio — ${dominio}`
                      : `Taxa de implantação — ${nomeEmpresa}`,
                  description: `Setup único R$ ${finalPricing.setupFee.toFixed(0)} · ${nomeEmpresa}`,
                },
              },
            },
            monthlyLineItem,
          ]
        : [monthlyLineItem];

    const setupLabel = finalPricing.setupFee.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
    const firstChargeLabel =
      finalPricing.setupFee > 0
        ? `Hoje você paga só a criação do site (${setupLabel} de implantação). A mensalidade R$ 70,00 começa após ${TRIAL_PERIOD_DAYS} dias e inclui hospedagem, manutenção, suporte, TODAS as atualizações futuras e sua loja aparecendo nas buscas do Google da sua cidade (Grátis). 0% de comissão.`
        : `Hoje você paga só a criação do site (R$ 0,00${
            finalPricing.domainType === "free"
              ? " no endereço gratuito da sua loja"
              : ""
          }). A mensalidade R$ 70,00 começa após ${TRIAL_PERIOD_DAYS} dias e inclui hospedagem, manutenção, suporte, TODAS as atualizações futuras e sua loja aparecendo nas buscas do Google da sua cidade (Grátis). 0% de comissão.`;

    const storeSlug =
      storefrontSlugFromDominio(dominio) ||
      sanitizeDomainSlug(nomeEmpresa) ||
      sanitizeDomainSlug(String(conteudo.previa_slug || "")) ||
      siteId;
    const painelSuccess = `${base}/painel?ativado=1&slug=${encodeURIComponent(storeSlug)}&session_id={CHECKOUT_SESSION_ID}`;

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      locale: "pt-BR",
      allowed_payment_method_types: ["card"],
      ...(emailCliente ? { customer_email: emailCliente } : {}),
      client_reference_id: siteId,
      metadata,
      subscription_data: {
        trial_period_days: TRIAL_PERIOD_DAYS,
        metadata: {
          siteId,
          dominio,
          tipo_dominio: finalPricing.tipoDominio,
          domain_type: finalPricing.domainType,
          setup_fee: String(finalPricing.setupFee),
          custom_monthly_price: "70",
          trial_period_days: String(TRIAL_PERIOD_DAYS),
          affiliate_monthly_profit: String(finalPricing.affiliateMonthlyProfit),
          affiliate_setup_profit: String(finalPricing.affiliateSetupProfit),
          user_id: authUser.id,
          owner_id: authUser.id,
          owner_email:
            emailCliente || String(authUser.email || "").toLowerCase(),
          ...(afiliadoRef
            ? {
                ref_code: afiliadoRef,
                afiliado_ref: afiliadoRef,
                comissao_afiliado: String(affiliateSetupCentavos),
                comissao_mensal_afiliado: String(affiliateMonthlyCentavos),
                affiliate_setup_profit: String(
                  finalPricing.affiliateSetupProfit,
                ),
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
      success_url: painelSuccess,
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
      setup_fee: finalPricing.setupFee,
      custom_monthly_price: finalPricing.customMonthlyPrice,
      first_month_price: finalPricing.firstMonthPrice,
      affiliate_monthly_profit: finalPricing.affiliateMonthlyProfit,
      affiliate_setup_profit: finalPricing.affiliateSetupProfit,
      ativacaoCentavos: finalPricing.setupFeeCentavos,
      comissaoCentavos: affiliateMonthlyCentavos,
      setupProfitCentavos: affiliateSetupCentavos,
      mensalCentavos: PRECO_MENSAL_CENTAVOS,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao criar checkout Stripe.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
