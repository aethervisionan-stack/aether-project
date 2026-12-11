import { NextResponse } from "next/server";
import { activateSiteAfterPayment } from "@/lib/saas/activate-site";
import { getStripe } from "@/lib/saas/stripe";

export const runtime = "nodejs";

/**
 * Client-side success return: retrieve Checkout Session and activate if paid.
 * Complements the webhook for local/dev when webhooks are delayed or missing.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      session_id?: string;
      sessionId?: string;
    };
    const sessionId = String(body.session_id || body.sessionId || "").trim();
    if (!sessionId) {
      return NextResponse.json(
        { error: "session_id é obrigatório." },
        { status: 400 },
      );
    }

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    const siteId = String(
      session.metadata?.siteId ||
        session.metadata?.site_id ||
        session.client_reference_id ||
        "",
    ).trim();
    const dominio = String(session.metadata?.dominio || "").trim();

    if (!siteId) {
      return NextResponse.json(
        { error: "Sessão sem siteId nos metadados." },
        { status: 400 },
      );
    }

    const paid =
      session.payment_status === "paid" ||
      session.payment_status === "no_payment_required" ||
      session.status === "complete";

    if (!paid) {
      return NextResponse.json({
        ok: false,
        paid: false,
        payment_status: session.payment_status,
        status: session.status,
        siteId,
        message: "Pagamento ainda não confirmado nesta sessão.",
      });
    }

    const afiliado_ref = String(session.metadata?.afiliado_ref || "").trim();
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
    const tipo_dominio = String(session.metadata?.tipo_dominio || "").trim() as
      | "subdominio_gratis"
      | "dominio_proprio"
      | "";
    const comissao_centavos = Number(
      session.metadata?.comissao_afiliado ||
        (session.metadata?.comissao
          ? Number(session.metadata.comissao) * 100
          : 0),
    );

    const result = await activateSiteAfterPayment({
      siteId,
      dominio,
      afiliado_ref,
      comissao_centavos: Number.isFinite(comissao_centavos)
        ? comissao_centavos
        : undefined,
      ...(tipo_dominio === "subdominio_gratis" ||
      tipo_dominio === "dominio_proprio"
        ? { tipo_dominio }
        : {}),
      ...(owner_id ? { owner_id, owner_email } : {}),
    });

    const activatedContent = result.site.conteudo_json as
      | { is_previa?: boolean }
      | null
      | undefined;

    return NextResponse.json({
      ok: true,
      paid: true,
      payment_status: session.payment_status,
      siteId: result.site.id,
      dominio: result.dominio,
      status_pagamento: result.site.status_pagamento,
      is_previa: Boolean(activatedContent?.is_previa),
      codigo_acesso: result.codigo_acesso,
      mensagem: result.mensagem,
      afiliado_ref: afiliado_ref || undefined,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao verificar sessão Stripe.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
