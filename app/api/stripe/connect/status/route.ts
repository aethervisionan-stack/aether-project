import { NextResponse } from "next/server";
import { syncStripeConnectStatus } from "@/lib/saas/stripe-connect-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/stripe/connect/status?siteId=…
 * Reads the connected Express account, requests card_payments and transfers
 * when they are missing, and persists stripe_connect_enabled only when
 * charges_enabled and capabilities.transfers are active.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const siteId = String(searchParams.get("siteId") || "").trim();
    const result = await syncStripeConnectStatus(siteId);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "connect_status_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
