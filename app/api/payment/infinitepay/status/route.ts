import { NextResponse } from "next/server";
import {
  iqAiUpsellAmountCentavos,
  iqAmountCentavosForItemType,
  iqUnlockAmountCentavos,
  iqUnlockAmountLabel,
  type IqUnlockItemType,
} from "@/lib/iq-payment/config";
import { redactSecrets } from "@/lib/iq-payment/stripe-checkout";
import {
  getIqUnlockSession,
  isIqSessionAiUnlocked,
  isIqSessionUnlocked,
} from "@/lib/iq-payment/sessionUnlock";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function canonicalAmount(itemType: string | null | undefined): {
  amountCentavos: number;
  amountLabel: string;
} {
  const item: IqUnlockItemType =
    itemType === "ai_upsell" || itemType === "combo" ? itemType : "result";
  const amountCentavos = iqAmountCentavosForItemType(item);
  return {
    amountCentavos,
    amountLabel: iqUnlockAmountLabel(amountCentavos),
  };
}

/**
 * Server source of truth for unlock. Client localStorage/query alone cannot unlock.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const sessionId = (url.searchParams.get("sessionId") ?? "").trim();
  if (!sessionId || !/^iq_[a-zA-Z0-9_-]+$/.test(sessionId)) {
    return NextResponse.json(
      {
        unlocked: false,
        error: "sessionId inválido",
        code: "BAD_SESSION",
      },
      { status: 400 },
    );
  }

  const unlocked = await isIqSessionUnlocked(sessionId);
  const aiUnlocked = await isIqSessionAiUnlocked(sessionId);
  const rec = await getIqUnlockSession(sessionId);
  return NextResponse.json({
    unlocked,
    resultUnlocked: unlocked,
    aiUnlocked,
    sessionId,
    status: rec?.status ?? (unlocked || aiUnlocked ? "paid" : "unknown"),
    order_nsu: rec?.order_nsu ?? null,
    ...canonicalAmount(rec?.itemType),
    resultAmountCentavos: iqUnlockAmountCentavos(),
    resultAmountLabel: iqUnlockAmountLabel(iqUnlockAmountCentavos()),
    aiAmountCentavos: iqAiUpsellAmountCentavos(),
    aiAmountLabel: iqUnlockAmountLabel(iqAiUpsellAmountCentavos()),
    paidAt: rec?.paidAt ?? null,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      sessionId?: unknown;
    };
    const sessionId =
      typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    if (!sessionId || !/^iq_[a-zA-Z0-9_-]+$/.test(sessionId)) {
      return NextResponse.json(
        {
          unlocked: false,
          error: "sessionId inválido",
          code: "BAD_SESSION",
        },
        { status: 400 },
      );
    }
    const unlocked = await isIqSessionUnlocked(sessionId);
    const aiUnlocked = await isIqSessionAiUnlocked(sessionId);
    const rec = await getIqUnlockSession(sessionId);
    return NextResponse.json({
      unlocked,
      resultUnlocked: unlocked,
      aiUnlocked,
      sessionId,
      status: rec?.status ?? (unlocked || aiUnlocked ? "paid" : "unknown"),
      order_nsu: rec?.order_nsu ?? null,
      ...canonicalAmount(rec?.itemType),
      resultAmountCentavos: iqUnlockAmountCentavos(),
      resultAmountLabel: iqUnlockAmountLabel(iqUnlockAmountCentavos()),
      aiAmountCentavos: iqAiUpsellAmountCentavos(),
      aiAmountLabel: iqUnlockAmountLabel(iqAiUpsellAmountCentavos()),
      paidAt: rec?.paidAt ?? null,
    });
  } catch (err) {
    console.error(
      "[iq-infinitepay-status]",
      redactSecrets(err instanceof Error ? err.message : "status_error"),
    );
    return NextResponse.json(
      {
        unlocked: false,
        resultUnlocked: false,
        aiUnlocked: false,
        error: "Não foi possível consultar o pagamento.",
        code: "SERVER_ERROR",
      },
      { status: 500 },
    );
  }
}
