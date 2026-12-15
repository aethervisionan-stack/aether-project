import { NextResponse } from "next/server";
import {
  GRAPH_VERSION,
  digits,
  loadCredencialParaTeste,
  resolveOwnerSiteId,
} from "@/lib/saas/whatsapp-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function destinoComDdi(value: unknown): string {
  let numero = digits(value).replace(/^0+/, "");
  if ((numero.length === 10 || numero.length === 11) && !numero.startsWith("55")) {
    numero = `55${numero}`;
  }
  return numero;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      site_id?: string;
      to?: string;
      numero?: string;
      body?: string;
      mensagem?: string;
    };
    const owner = await resolveOwnerSiteId(body.siteId || body.site_id);
    if ("error" in owner) {
      return NextResponse.json({ error: owner.error }, { status: owner.status });
    }
    const credencial = await loadCredencialParaTeste(owner.siteId);
    if ("error" in credencial) {
      return NextResponse.json({ error: credencial.error }, { status: credencial.status });
    }
    if (!credencial.phoneNumberId) {
      return NextResponse.json(
        { error: "O número oficial da loja ainda não está ligado." },
        { status: 400 },
      );
    }
    const to = destinoComDdi(body.to || body.numero);
    const text = String(body.body || body.mensagem || "").trim().slice(0, 4000);
    if (to.length < 12 || to.length > 15) {
      return NextResponse.json(
        { error: "Informe o número com DDI 55, como 5514998062317." },
        { status: 400 },
      );
    }
    if (!text) {
      return NextResponse.json({ error: "Escreva a mensagem antes de enviar." }, { status: 400 });
    }

    const response = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${credencial.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${credencial.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: text },
        }),
      },
    );
    const json = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!response.ok) {
      return NextResponse.json(
        { error: json.error?.message || "A Meta não enviou a mensagem." },
        { status: 400 },
      );
    }
    const id = String(json.messages?.[0]?.id || "");
    return NextResponse.json({ ok: true, status: "sent", id });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível enviar a mensagem.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
