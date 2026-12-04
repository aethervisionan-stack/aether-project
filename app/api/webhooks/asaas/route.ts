import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Legacy Asaas webhook — lojista receive path migrated to Stripe Connect.
 * Pedidos da loja: POST /api/webhooks/stripe (metadata.tipo === "pedido_loja").
 */
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error:
        "Webhook Asaas desativado. Recebimento do lojista usa Stripe Connect + /api/webhooks/stripe.",
      migratedTo: "/api/webhooks/stripe",
    },
    { status: 410 },
  );
}
