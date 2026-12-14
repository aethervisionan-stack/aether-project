import { NextResponse } from "next/server";
import { lerRascunho, MENSALIDADE } from "@/lib/saas/estudio-loja";
import { appBaseUrl, getStripe, hasStripeSecretKey } from "@/lib/saas/stripe";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const runtime = "nodejs";

const FEE_PERCENT = 71.43;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    whatsapp?: string;
    chavePix?: string;
    tipoDominio?: string;
    endereco?: string;
  };
  const rascunho = await lerRascunho(String(body.id || ""));
  if (!rascunho) {
    return NextResponse.json({ error: "Proposta não encontrada." }, { status: 404 });
  }
  if (rascunho.status === "ativa") {
    return NextResponse.json({ error: "Esta loja já foi publicada." }, { status: 400 });
  }
  if (rascunho.status !== "pronta_para_cliente") {
    return NextResponse.json(
      { error: "O parceiro ainda está finalizando esta loja." },
      { status: 400 },
    );
  }
  const whatsapp = String(body.whatsapp || "").replace(/\D/g, "");
  const chavePix = String(body.chavePix || "").trim();
  const tipo = body.tipoDominio === "proprio" ? "proprio" : "subdominio";
  const endereco = String(body.endereco || "").trim().toLowerCase();
  if (whatsapp.length < 10) {
    return NextResponse.json({ error: "Informe o WhatsApp com DDD." }, { status: 400 });
  }
  if (chavePix.length < 5) {
    return NextResponse.json({ error: "Informe a chave Pix." }, { status: 400 });
  }
  if (endereco.length < 3) {
    return NextResponse.json({ error: "Escolha o endereço da loja." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: afiliado } = await supabase
    .from("afiliados")
    .select("stripe_account_id")
    .eq("id", rascunho.afiliado_id)
    .maybeSingle();
  const destination = String(
    (afiliado as { stripe_account_id?: string } | null)?.stripe_account_id || "",
  ).trim();
  if (!destination) {
    return NextResponse.json(
      {
        error:
          "O parceiro ainda não conectou o recebimento no Stripe. Peça para ele concluir isso na área do parceiro.",
      },
      { status: 400 },
    );
  }

  await supabase
    .from("lojas_rascunho")
    .update({
      whatsapp_loja: whatsapp,
      chave_pix: chavePix.slice(0, 120),
      tipo_dominio: tipo,
      subdominio: tipo === "subdominio" ? endereco : rascunho.subdominio,
      dominio_proprio: tipo === "proprio" ? endereco : rascunho.dominio_proprio,
      updated_at: new Date().toISOString(),
    })
    .eq("id", rascunho.id);

  if (!hasStripeSecretKey()) {
    return NextResponse.json(
      { error: "Pagamento indisponível no momento." },
      { status: 500 },
    );
  }

  const base = appBaseUrl(request);
  const implantacaoCents = Math.round(Number(rascunho.valor_implantacao) * 100);
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    allowed_payment_method_types: ["card"],
    success_url: `${base}/ativar-loja/${rascunho.id}?pago=1`,
    cancel_url: `${base}/ativar-loja/${rascunho.id}?cancelado=1`,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: MENSALIDADE * 100,
          recurring: { interval: "month" },
          product_data: { name: "Mensalidade M Y N" },
        },
      },
      {
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: implantacaoCents,
          product_data: { name: "Implantação da loja" },
        },
      },
    ],
    subscription_data: {
      trial_period_days: 30,
      transfer_data: { destination },
      application_fee_percent: FEE_PERCENT,
      metadata: {
        tipo: "ativar_loja_afiliado",
        rascunho_id: rascunho.id,
      },
    },
    metadata: {
      tipo: "ativar_loja_afiliado",
      rascunho_id: rascunho.id,
      afiliado_id: rascunho.afiliado_id,
    },
  });

  return NextResponse.json({ ok: true, url: session.url });
}
