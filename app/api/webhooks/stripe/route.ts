import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  activateSiteAfterPayment,
  cancelSiteSubscription,
} from "@/lib/saas/activate-site";
import {
  COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
  COMISSAO_MENSAL_RECORRENTE_REAIS,
  PRECO_MENSAL_CENTAVOS,
  affiliateSetupProfitCentavos,
  aplicarTaxaStripeCentavos,
  normalizeAfiliadoCodigo,
  parseAffiliateDomainType,
} from "@/lib/saas/afiliados";
import {
  creditComissaoMensalRecorrente,
  creditSubAffiliateBonus,
} from "@/lib/saas/afiliados-server";
import {
  connectAccountReadyFlags,
  connectTransfersState,
  getStripe,
  hasStripeSecretKey,
  repairConnectTransferCapability,
} from "@/lib/saas/stripe";
import {
  findSiteOrderByStripeSessionId,
  getSiteOrder,
  markSiteOrderPaid,
  patchSiteOrder,
} from "@/lib/saas/site-orders";
import { creditCheckoutSession } from "@/lib/saas/criativos-stripe";
import { publicarRascunhoPago } from "@/lib/saas/estudio-loja";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults } from "@/lib/saas/types";
import { triggerUberDirectDispatch } from "@/lib/saas/uber-direct-dispatch";
import {
  canOfferUberDirectFreight,
  ensureFreshUberQuote,
  storeFromSiteRow,
} from "@/services/uberDirect";

export const runtime = "nodejs";

function metaSiteId(obj: {
  metadata?: Stripe.Metadata | null;
  client_reference_id?: string | null;
}): string {
  return String(
    obj.metadata?.siteId ||
      obj.metadata?.site_id ||
      obj.client_reference_id ||
      "",
  ).trim();
}

function metaDominio(obj: { metadata?: Stripe.Metadata | null }): string {
  return String(obj.metadata?.dominio || "").trim();
}

/**
 * One-time setup portion of an invoice in centavos.
 * With trial_period_days, day-0 invoices are setup-only (no R$70 yet).
 */
function setupFeePaidCentavos(invoice: Stripe.Invoice): number {
  const lines = invoice.lines?.data || [];
  let oneTimeCentavos = 0;
  let recurringCentavos = 0;
  for (const line of lines) {
    const amount = Number(line.amount) || 0;
    const recurring = Boolean(
      (line as { price?: { recurring?: unknown } | null }).price?.recurring ||
        (line as { plan?: unknown }).plan,
    );
    if (recurring) recurringCentavos += amount;
    else if (amount > 0) oneTimeCentavos += amount;
  }
  if (oneTimeCentavos > 0) return oneTimeCentavos;
  // Legacy fallback: bundled first invoice = paid − 7000
  const paid = Number(invoice.amount_paid) || 0;
  if (recurringCentavos > 0 && paid > PRECO_MENSAL_CENTAVOS) {
    return paid - PRECO_MENSAL_CENTAVOS;
  }
  // Trial day-0: whole paid amount is setup (no recurring yet)
  if (recurringCentavos <= 0 && paid > 0) return paid;
  return 0;
}

async function dispatch99(origin: string, orderId: string): Promise<unknown> {
  try {
    const res = await fetch(`${origin}/api/delivery/99-dispatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    });
    return await res.json();
  } catch (err) {
    console.warn("[stripe webhook] 99-dispatch failed", err);
    return { error: "dispatch_call_failed" };
  }
}

async function handlePedidoLojaPaid(
  request: Request,
  session: Stripe.Checkout.Session,
): Promise<NextResponse> {
  const orderId = String(session.metadata?.orderId || "").trim();
  const sessionId = session.id;

  let order =
    (orderId ? getSiteOrder(orderId) : null) ||
    (sessionId ? findSiteOrderByStripeSessionId(sessionId) : null);

  if (!order) {
    return NextResponse.json(
      {
        received: true,
        tipo: "pedido_loja",
        error: "order_not_found",
        orderId,
        sessionId,
      },
      { status: 404 },
    );
  }

  // Refresh Uber quote before completing payment if expired (Uber option only)
  if (
    order.fulfillment === "delivery" &&
    order.delivery_option !== "own"
  ) {
    try {
      const supabase = getSupabaseAdmin();
      const { data: siteRow } = await supabase
        .from("sites")
        .select("*")
        .eq("id", order.siteId)
        .maybeSingle();
      if (siteRow) {
        const store = storeFromSiteRow(siteRow as Record<string, unknown>);
        if (canOfferUberDirectFreight(store) && order.address) {
          const quote = await ensureFreshUberQuote(store, {
            dropoffAddress: order.address,
            orderProductsBrl: order.valorProdutos,
            quoteId: order.quote_id,
            quoteExpiresAt: order.quote_expires_at,
            uberFeeCents: order.uber_fee_cents,
          });
          if (quote.ok) {
            order =
              patchSiteOrder(order.id, {
                quote_id: quote.quote_id,
                quote_expires_at: quote.quote_expires_at,
                uber_fee_cents: quote.uber_fee_cents,
                customer_fee_cents: quote.customer_fee_cents,
                valorFreteUber: quote.fee,
              }) || order;
          }
        }
      }
    } catch (err) {
      console.warn("[stripe webhook] uber quote refresh failed", err);
    }
  }

  if (order.status !== "paid") {
    order = markSiteOrderPaid(order.id) || order;
  }

  const origin = new URL(request.url).origin;
  const uberDispatch =
    order.delivery_option === "own"
      ? { ok: false, reason: "own_delivery" }
      : await triggerUberDirectDispatch(order.id);
  const ownDelivery =
    order.delivery_option === "own" ||
    (uberDispatch as { reason?: string })?.reason === "own_delivery";
  const dispatch = ownDelivery
    ? {
        skipped: true,
        reason:
          "own_delivery",
        fulfillment_status: "awaiting_own_delivery",
        message:
          "Aguardando envio próprio",
      }
    : (uberDispatch as { ok?: boolean })?.ok
      ? { skipped: true, reason: "uber_direct", uberDispatch }
      : await dispatch99(origin, order.id);

  return NextResponse.json({
    received: true,
    tipo: "pedido_loja",
    orderId: order.id,
    status: order.status,
    uberDispatch,
    dispatch,
  });
}

export async function POST(request: Request) {
  const webhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET não configurado." },
      { status: 500 },
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Assinatura Stripe ausente." },
      { status: 401 },
    );
  }

  const rawBody = await request.text();
  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Assinatura Stripe inválida.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const tipo = String(session.metadata?.tipo || "").trim();

        if (tipo === "ativar_loja_afiliado") {
          const rascunhoId = String(session.metadata?.rascunho_id || "").trim();
          const subscriptionId =
            typeof session.subscription === "string"
              ? session.subscription
              : session.subscription?.id || "";
          const customerId =
            typeof session.customer === "string"
              ? session.customer
              : session.customer?.id || "";
          const published = await publicarRascunhoPago({
            rascunhoId,
            subscriptionId,
            customerId,
          });
          return NextResponse.json({
            received: true,
            tipo: "ativar_loja_afiliado",
            siteId: published.siteId,
            dominio: published.dominio,
          });
        }

        // Loja Destination Charges → mark paid + 99-dispatch
        if (tipo === "pedido_loja") {
          if (
            session.payment_status === "paid" ||
            session.payment_status === "no_payment_required"
          ) {
            return handlePedidoLojaPaid(request, session);
          }
          return NextResponse.json({
            received: true,
            tipo: "pedido_loja",
            ignored: "not_paid_yet",
            payment_status: session.payment_status,
          });
        }

        if (tipo === "creditos_criativos") {
          const credited = await creditCheckoutSession(session);
          if (!credited.ok) {
            return NextResponse.json(
              { received: true, tipo: "creditos_criativos", error: credited.error },
              { status: credited.status },
            );
          }
          return NextResponse.json({
            received: true,
            tipo: "creditos_criativos",
            credited: credited.wallet.credited,
            creditosPagos: credited.wallet.creditosPagos,
          });
        }

        const siteId = metaSiteId(session);
        if (!siteId) break;
        const afiliado_ref = String(
          session.metadata?.afiliado_ref || "",
        ).trim();
        const owner_id = String(
          session.metadata?.user_id || session.metadata?.owner_id || "",
        ).trim();
        const owner_email = String(
          session.metadata?.owner_email ||
            session.customer_details?.email ||
            session.customer_email ||
            "",
        )
          .trim()
          .toLowerCase();
        const comissao_centavos = Number(
          session.metadata?.comissao_afiliado ||
            (session.metadata?.comissao
              ? Number(session.metadata.comissao) * 100
              : 0),
        );
        const tipoRaw = String(session.metadata?.tipo_dominio || "").trim();
        const result = await activateSiteAfterPayment({
          siteId,
          dominio: metaDominio(session),
          afiliado_ref,
          comissao_centavos: Number.isFinite(comissao_centavos)
            ? comissao_centavos
            : undefined,
          ...(tipoRaw === "subdominio_gratis" || tipoRaw === "dominio_proprio"
            ? { tipo_dominio: tipoRaw }
            : {}),
          ...(owner_id ? { owner_id, owner_email } : {}),
        });
        return NextResponse.json({
          received: true,
          type: event.type,
          siteId,
          status_pagamento: result.site.status_pagamento,
          codigo_acesso: result.codigo_acesso,
          afiliado_ref: afiliado_ref || undefined,
        });
      }
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (String(session.metadata?.tipo || "").trim() === "pedido_loja") {
          return handlePedidoLojaPaid(request, session);
        }
        if (String(session.metadata?.tipo || "").trim() === "creditos_criativos") {
          const credited = await creditCheckoutSession(session);
          return NextResponse.json({
            received: true,
            tipo: "creditos_criativos",
            ok: credited.ok,
          });
        }
        return NextResponse.json({ received: true, ignored: event.type });
      }
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const subDetails = invoice.parent?.subscription_details;
        let fromSub = String(
          subDetails?.metadata?.siteId || invoice.metadata?.siteId || "",
        ).trim();
        let refCode = normalizeAfiliadoCodigo(
          subDetails?.metadata?.ref_code ||
            subDetails?.metadata?.afiliado_ref ||
            invoice.metadata?.ref_code ||
            invoice.metadata?.afiliado_ref ||
            "",
        );
        const subRef = subDetails?.subscription;
        const subId = typeof subRef === "string" ? subRef : subRef?.id;
        let subscription: Stripe.Subscription | null = null;
        if (subId) {
          const stripe = getStripe();
          subscription = await stripe.subscriptions.retrieve(subId);
          if (!fromSub) fromSub = metaSiteId(subscription);
          if (!refCode) {
            refCode = normalizeAfiliadoCodigo(
              subscription.metadata?.ref_code ||
                subscription.metadata?.afiliado_ref ||
                "",
            );
          }
        }
        if (!fromSub) {
          return NextResponse.json({ received: true, ignored: "no siteId" });
        }

        const result = await activateSiteAfterPayment({ siteId: fromSub });

        // Day-0 (subscription_create / trial): credit setup profit only.
        // After trial (subscription_cycle): credit R$20 eternal.
        // Idempotent via partner_commissions UNIQUE(invoice_id).
        let commission:
          | Awaited<ReturnType<typeof creditComissaoMensalRecorrente>>
          | { skipped: string }
          | null = null;
        const billingReason = String(invoice.billing_reason || "");
        const amountPaid = Number(invoice.amount_paid) || 0;
        const isSetupInvoice = billingReason === "subscription_create";
        const isRecurringInvoice = billingReason === "subscription_cycle";
        const isSubscriptionInvoice = isSetupInvoice || isRecurringInvoice;

        let setupProfitCentavos = 0;
        let domainTypeMeta = parseAffiliateDomainType(
          subscription?.metadata?.domain_type ||
            subDetails?.metadata?.domain_type ||
            "",
        );
        let setupFeeMeta = Number(
          subscription?.metadata?.setup_fee ||
            subDetails?.metadata?.setup_fee ||
            "",
        );
        let setupProfitMeta = Number(
          subscription?.metadata?.affiliate_setup_profit ||
            subDetails?.metadata?.affiliate_setup_profit ||
            "",
        );

        if (!refCode || !Number.isFinite(setupFeeMeta) || setupFeeMeta < 0) {
          try {
            const supabase = getSupabaseAdmin();
            const { data: siteRow } = await supabase
              .from("sites")
              .select("conteudo_json")
              .eq("id", fromSub)
              .maybeSingle();
            const c = withContentDefaults(
              (siteRow?.conteudo_json as Record<string, unknown>) || {},
              {},
            );
            if (!refCode) {
              refCode = normalizeAfiliadoCodigo(c.afiliado_ref);
            }
            if (!Number.isFinite(setupFeeMeta) || setupFeeMeta < 0) {
              setupFeeMeta = Number(c.setup_fee);
              if (!Number.isFinite(setupFeeMeta)) setupFeeMeta = 0;
            }
            if (!domainTypeMeta || domainTypeMeta === "free") {
              domainTypeMeta = parseAffiliateDomainType(
                c.domain_type || c.tipo_dominio,
              );
            }
            if (!Number.isFinite(setupProfitMeta) || setupProfitMeta < 0) {
              setupProfitMeta = Number(c.affiliate_setup_profit);
            }
          } catch {
            /* ignore lookup errors */
          }
        }

        if (isSetupInvoice) {
          if (Number.isFinite(setupProfitMeta) && setupProfitMeta > 0) {
            setupProfitCentavos = Math.round(setupProfitMeta * 100);
          } else if (Number.isFinite(setupFeeMeta) && setupFeeMeta > 0) {
            setupProfitCentavos = affiliateSetupProfitCentavos(
              setupFeeMeta,
              domainTypeMeta,
            );
          } else {
            const paidSetup = setupFeePaidCentavos(invoice);
            if (paidSetup > 0) {
              setupProfitCentavos = affiliateSetupProfitCentavos(
                paidSetup / 100,
                domainTypeMeta,
              );
            }
          }
        }

        // Setup invoice → setup profit only; recurring after trial → R$20 only.
        const setupFee = isSetupInvoice
          ? aplicarTaxaStripeCentavos(Math.max(0, setupProfitCentavos))
          : { bruto: 0, taxa: 0, liquido: 0 };
        const comissaoCentavos = isRecurringInvoice
          ? COMISSAO_MENSAL_RECORRENTE_CENTAVOS
          : isSetupInvoice
            ? setupFee.liquido
            : 0;

        let subAffiliate:
          | Awaited<ReturnType<typeof creditSubAffiliateBonus>>
          | { skipped: string }
          | null = null;

        if (
          isSubscriptionInvoice &&
          amountPaid > 0 &&
          refCode &&
          result.site.status_pagamento === "ativo" &&
          comissaoCentavos > 0
        ) {
          commission = await creditComissaoMensalRecorrente({
            invoiceId: invoice.id,
            refCode,
            siteId: fromSub,
            stripeSubscriptionId: subId || "",
            valorCentavos: comissaoCentavos,
            ...(isSetupInvoice
              ? {
                  valorBrutoCentavos: setupFee.bruto,
                  taxaStripeCentavos: setupFee.taxa,
                }
              : {}),
          });
          // 10% of net affiliate commission only (never of GMV) + 7d hold.
          if (commission.credited || commission.duplicate) {
            try {
              subAffiliate = await creditSubAffiliateBonus({
                sourceInvoiceId: invoice.id,
                sourceRefCode: refCode,
                netAffiliateCommissionCents: comissaoCentavos,
                siteId: fromSub,
                stripeSubscriptionId: subId || "",
              });
            } catch {
              subAffiliate = { skipped: "sub_affiliate_error" };
            }
          }
        } else if (!refCode) {
          commission = { skipped: "no_ref_code" };
        } else if (!isSubscriptionInvoice || amountPaid <= 0) {
          commission = { skipped: "not_subscription_invoice" };
        } else if (comissaoCentavos <= 0) {
          commission = { skipped: "no_affiliate_surplus" };
        }

        return NextResponse.json({
          received: true,
          type: event.type,
          siteId: fromSub,
          status_pagamento: result.site.status_pagamento,
          ref_code: refCode || undefined,
          affiliate_monthly_profit: isRecurringInvoice
            ? COMISSAO_MENSAL_RECORRENTE_REAIS
            : 0,
          affiliate_setup_profit: isSetupInvoice
            ? setupProfitCentavos / 100
            : 0,
          billing_reason: billingReason,
          commission_centavos: comissaoCentavos,
          net_affiliate_commission_cents: comissaoCentavos,
          commission,
          sub_affiliate_bonus: subAffiliate,
        });
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const siteId = metaSiteId(sub);
        if (!siteId) {
          return NextResponse.json({ received: true, ignored: "no siteId" });
        }
        const data = await cancelSiteSubscription(siteId);
        return NextResponse.json({
          received: true,
          type: event.type,
          siteId,
          status_pagamento: data.status_pagamento,
        });
      }
      case "account.updated": {
        let account = event.data.object as Stripe.Account;
        if (
          account.id &&
          hasStripeSecretKey() &&
          connectTransfersState(account) !== "active" &&
          connectTransfersState(account) !== "pending"
        ) {
          const repaired = await repairConnectTransferCapability(account.id);
          if (repaired) account = repaired;
        }
        const siteId = String(account.metadata?.siteId || "").trim();
        const accountId = String(account.id || "").trim();
        const flags = connectAccountReadyFlags(account);
        if (!siteId) {
          return NextResponse.json({
            received: true,
            type: event.type,
            accountId,
            ignored: "no siteId metadata",
            ...flags,
          });
        }
        const supabase = getSupabaseAdmin();
        const { data: existing, error } = await supabase
          .from("sites")
          .select("id, cidade, estilo, conteudo_json")
          .eq("id", siteId)
          .maybeSingle();
        if (error) throw error;
        if (!existing) {
          return NextResponse.json({
            received: true,
            type: event.type,
            siteId,
            accountId,
            ignored: "site_not_found",
            ...flags,
          });
        }
        const prev = withContentDefaults(
          existing.conteudo_json as Record<string, unknown>,
          {
            cidade: String(existing.cidade || ""),
            estilo: existing.estilo,
          },
        );
        const next = withContentDefaults(
          {
            ...prev,
            stripe_account_id: accountId || prev.stripe_account_id,
            stripe_connect_enabled: flags.stripe_connect_enabled,
          },
          {
            cidade: String(existing.cidade || ""),
            estilo: existing.estilo,
          },
        );
        await supabase
          .from("sites")
          .update({ conteudo_json: next })
          .eq("id", siteId);
        return NextResponse.json({
          received: true,
          type: event.type,
          siteId,
          accountId,
          ...flags,
        });
      }
      default:
        return NextResponse.json({ received: true, ignored: event.type });
    }

    return NextResponse.json({ received: true, type: event.type });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao processar webhook.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
