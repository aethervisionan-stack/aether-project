import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import { inserirLojasGlobais, parseListaRadar } from "@/lib/saas/radar-abastecer";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await assertAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = (await request.json().catch(() => ({}))) as {
    texto?: string;
    nicho?: string;
    cidade?: string;
  };
  const texto = String(body.texto || "");
  if (texto.trim().length < 4) {
    return NextResponse.json(
      { error: "Cole ao menos uma URL ou uma linha Nome | URL | Cidade | Nicho." },
      { status: 400 },
    );
  }
  const parsed = parseListaRadar(texto, {
    nicho: String(body.nicho || "").trim(),
    cidade: String(body.cidade || "").trim(),
  });
  if (parsed.lojas.length === 0) {
    return NextResponse.json(
      { error: "Nenhuma URL válida nessa lista." },
      { status: 400 },
    );
  }
  try {
    const result = await inserirLojasGlobais(parsed.lojas.slice(0, 200));
    return NextResponse.json({ ok: true, ...result, invalidas: parsed.invalidas });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao publicar.";
    console.error("[Radar Admin Error]", message.slice(0, 240));
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
