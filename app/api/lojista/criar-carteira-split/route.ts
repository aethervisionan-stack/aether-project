import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Legacy Asaas wallet endpoint — replaced by Stripe Connect Express.
 * Use POST /api/lojista/connect-stripe instead.
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "Asaas foi substituído por Stripe Connect. Use POST /api/lojista/connect-stripe e o botão \"Conectar Conta Bancária (Stripe Connect)\".",
      migratedTo: "/api/lojista/connect-stripe",
    },
    { status: 410 },
  );
}
