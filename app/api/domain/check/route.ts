import { NextResponse } from "next/server";
import { checkComBrDomain, toComBrDomain } from "@/lib/saas/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleCheck(raw: string) {
  const desired = String(raw || "").trim();
  if (!desired) {
    return NextResponse.json(
      {
        error: "Informe o domínio desejado.",
        disponivel: false,
        dominio: "",
      },
      { status: 400 },
    );
  }

  const result = await checkComBrDomain(desired);
  if (!result.dominio) {
    return NextResponse.json(
      {
        error: result.mensagem || "Domínio inválido.",
        disponivel: false,
        dominio: "",
      },
      { status: 400 },
    );
  }

  return NextResponse.json({
    disponivel: result.disponivel,
    dominio: result.dominio,
    alternativas: result.alternativas || [],
    mensagem: result.mensagem,
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw =
    searchParams.get("dominio") ||
    searchParams.get("nome") ||
    searchParams.get("q") ||
    "";
  return handleCheck(raw);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      dominio?: string;
      nome?: string;
    };
    const raw = body.dominio || body.nome || "";
    return handleCheck(raw);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Não foi possível verificar o domínio.";
    return NextResponse.json(
      {
        error: message,
        disponivel: false,
        dominio: toComBrDomain(""),
      },
      { status: 500 },
    );
  }
}
