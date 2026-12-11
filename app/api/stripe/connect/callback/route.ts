import { NextResponse } from "next/server";
import { appBaseUrl } from "@/lib/saas/stripe";
import { syncStripeConnectStatus } from "@/lib/saas/stripe-connect-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe Connect Account Link return.
 * Verifies charges_enabled + details_submitted, then sends the merchant to
 * /painel?stripe_connected=1 so the green badge can replace the amber alert.
 */
export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const siteId = String(incoming.searchParams.get("siteId") || "").trim();

  if (siteId) {
    try {
      await syncStripeConnectStatus(siteId);
    } catch {
      /* The painel load rechecks /api/stripe/connect/status. */
    }
  }

  const dest = new URL("/painel", appBaseUrl(request));
  dest.searchParams.set("stripe_connected", "1");
  if (siteId) dest.searchParams.set("siteId", siteId);
  return NextResponse.redirect(dest);
}
