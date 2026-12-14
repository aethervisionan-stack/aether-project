import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import { abastecerLoteNacional } from "@/lib/saas/scan-nacional";

export const runtime = "nodejs";
export const maxDuration = 60;

const NICHOS_DIA = [
  "Pizzaria",
  "Hamburgueria",
  "Açaí",
  "Sushi",
  "Marmitaria",
  "Barbearia",
  "Salão & Beleza",
  "Disk Bebidas",
];

function nichoDoDia(): string {
  const dia = Math.floor(Date.now() / 86_400_000);
  return NICHOS_DIA[dia % NICHOS_DIA.length];
}

async function autorizado(request: Request): Promise<boolean> {
  const cron = request.headers.get("x-vercel-cron") === "1";
  const secret = String(process.env.CRON_SECRET || "").trim();
  const bearer = request.headers.get("authorization") || "";
  if (cron && (!secret || bearer === `Bearer ${secret}`)) return true;
  if (secret && bearer === `Bearer ${secret}`) return true;
  const admin = await assertAdminRequest(request);
  return admin.ok;
}

async function executar(nicho: string) {
  const tema = nicho.trim();
  if (tema.length < 2) {
    return NextResponse.json({ error: "Informe o nicho do lote nacional." }, { status: 400 });
  }
  try {
    const lote = await abastecerLoteNacional(tema);
    return NextResponse.json({
      ok: true,
      nicho: tema,
      ...lote,
      resumo: `${lote.cidades.join(", ")} · ${lote.publicadas} lojas novas (${lote.duplicadas} já estavam no banco).`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha no lote nacional.";
    console.error("[Radar Nacional]", message.slice(0, 240));
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  if (!(await autorizado(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { nicho?: string };
  return executar(String(body.nicho || nichoDoDia()));
}

export async function GET(request: Request) {
  if (!(await autorizado(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  return executar(nichoDoDia());
}
