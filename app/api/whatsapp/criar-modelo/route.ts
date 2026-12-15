import { NextResponse } from "next/server";
import {
  GRAPH_VERSION,
  loadCredencialParaTeste,
  resolveOwnerSiteId,
} from "@/lib/saas/whatsapp-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Modelo = {
  id: string;
  name: string;
  status: string;
  language: string;
};

function nomeModelo(value: unknown): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 512);
}

function lerModelos(json: { data?: Array<Record<string, unknown>> }): Modelo[] {
  return (json.data || []).slice(0, 10).map((item) => ({
    id: String(item.id || ""),
    name: String(item.name || ""),
    status: String(item.status || ""),
    language: String(item.language || ""),
  }));
}

async function credencialDaLoja(siteId: string) {
  const owner = await resolveOwnerSiteId(siteId);
  if ("error" in owner) return owner;
  const credencial = await loadCredencialParaTeste(owner.siteId);
  if ("error" in credencial) return credencial;
  if (!credencial.wabaId) {
    return { error: "A conta WhatsApp da loja ainda não tem WABA.", status: 400 };
  }
  return credencial;
}

export async function GET(request: Request) {
  const siteId = new URL(request.url).searchParams.get("siteId") || "";
  const credencial = await credencialDaLoja(siteId);
  if ("error" in credencial) {
    return NextResponse.json({ error: credencial.error }, { status: credencial.status });
  }
  const response = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${credencial.wabaId}/message_templates?limit=10`,
    { headers: { Authorization: `Bearer ${credencial.token}` }, cache: "no-store" },
  );
  const json = (await response.json().catch(() => ({}))) as {
    data?: Array<Record<string, unknown>>;
    error?: { message?: string };
  };
  if (!response.ok) {
    return NextResponse.json(
      { error: json.error?.message || "Não foi possível listar os modelos." },
      { status: 400 },
    );
  }
  return NextResponse.json({ modelos: lerModelos(json) });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      site_id?: string;
      name?: string;
      nome?: string;
      text?: string;
      texto?: string;
    };
    const credencial = await credencialDaLoja(body.siteId || body.site_id || "");
    if ("error" in credencial) {
      return NextResponse.json({ error: credencial.error }, { status: credencial.status });
    }
    const name = nomeModelo(body.name || body.nome);
    const text = String(body.text || body.texto || "").trim().slice(0, 1024);
    if (!/^[a-z][a-z0-9_]{0,511}$/.test(name)) {
      return NextResponse.json(
        { error: "O nome do modelo precisa começar com letra e usar só minúsculas e underline." },
        { status: 400 },
      );
    }
    if (!text) {
      return NextResponse.json({ error: "Escreva o texto do modelo." }, { status: 400 });
    }

    const response = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${credencial.wabaId}/message_templates`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${credencial.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          category: "UTILITY",
          language: "pt_BR",
          components: [{ type: "BODY", text }],
        }),
      },
    );
    const json = (await response.json().catch(() => ({}))) as {
      id?: string;
      status?: string;
      error?: { message?: string };
    };
    if (!response.ok) {
      return NextResponse.json(
        { error: json.error?.message || "A Meta não criou o modelo." },
        { status: 400 },
      );
    }
    return NextResponse.json({
      ok: true,
      id: String(json.id || ""),
      status: String(json.status || "PENDING"),
      name,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível criar o modelo.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
