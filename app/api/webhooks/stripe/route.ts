import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  activateSiteAfterPayment,
  cancelSiteSubscription,
} from "@/lib/saas/activate-site";
import { getStripe } from "@/lib/saas/stripe";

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
        const siteId = metaSiteId(session);
        if (!siteId) break;
        const afiliado_ref = String(
          session.metadata?.afiliado_ref || "",
        ).trim();
        const comissao_centavos = Number(
          session.metadata?.comissao_afiliado ||
            (session.metadata?.comissao
              ? Number(session.metadata.comissao) * 100
              : 0),
        );
        const result = await activateSiteAfterPayment({
          siteId,
          dominio: metaDominio(session),
          afiliado_ref,
          comissao_centavos: Number.isFinite(comissao_centavos)
            ? comissao_centavos
            : undefined,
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
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const subDetails = invoice.parent?.subscription_details;
        let fromSub = String(
          subDetails?.metadata?.siteId || invoice.metadata?.siteId || "",
        ).trim();
        const subRef = subDetails?.subscription;
        const subId = typeof subRef === "string" ? subRef : subRef?.id;
        if (!fromSub && subId) {
          const stripe = getStripe();
          const sub = await stripe.subscriptions.retrieve(subId);
          fromSub = metaSiteId(sub);
        }
        if (!fromSub) {
          return NextResponse.json({ received: true, ignored: "no siteId" });
        }
        const result = await activateSiteAfterPayment({ siteId: fromSub });
        return NextResponse.json({
          received: true,
          type: event.type,
          siteId: fromSub,
          status_pagamento: result.site.status_pagamento,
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
