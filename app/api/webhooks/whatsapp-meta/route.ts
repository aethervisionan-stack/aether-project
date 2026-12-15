import {
  metaWebhookOk,
  pausarContatoHumano,
  responderClienteWhatsapp,
} from "@/lib/saas/whatsapp-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Inbound = {
  from?: string;
  id?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
};

function textOf(message: Inbound): string {
  if (message.type === "text") return String(message.text?.body || "").trim();
  if (message.type === "button") return "Quero saber do pedido.";
  return "";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!metaWebhookOk(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("Forbidden", { status: 403 });
  }

  let body: {
    entry?: Array<{
      changes?: Array<{
        field?: string;
        value?: {
          metadata?: { phone_number_id?: string };
          messages?: Inbound[];
          message_echoes?: Array<{ to?: string; from?: string }>;
          statuses?: unknown[];
        };
      }>;
    }>;
  } = {};
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return Response.json({ ok: true });
  }

  const tasks: Promise<unknown>[] = [];
  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      const phoneNumberId = String(change.value?.metadata?.phone_number_id || "");
      if (!phoneNumberId) continue;
      const echoes = change.value?.message_echoes || [];
      if (change.field === "smb_message_echoes" || (echoes.length > 0 && change.field !== "messages")) {
        for (const echo of echoes) {
          const customer = String(echo.to || echo.from || "");
          if (customer) tasks.push(pausarContatoHumano(phoneNumberId, customer));
        }
        continue;
      }
      if (change.field && change.field !== "messages") continue;
      for (const message of change.value?.messages || []) {
        const from = String(message.from || "");
        const id = String(message.id || "");
        const text =
          textOf(message) ||
          (message.type && message.type !== "text"
            ? "Oi, quero fazer um pedido."
            : "");
        if (!from || !id || !text) continue;
        if (message.type === "reaction" || message.type === "system") continue;
        tasks.push(
          responderClienteWhatsapp({
            phoneNumberId,
            from,
            messageId: id,
            text,
            timestampSec: Number(message.timestamp || 0),
          }).catch((err) => {
            console.error(
              "[whatsapp-meta]",
              err instanceof Error ? err.message : "falha ao responder",
            );
          }),
        );
      }
    }
  }

  await Promise.all(tasks);
  return Response.json({ ok: true });
}
