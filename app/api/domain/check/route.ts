import { NextResponse } from "next/server";
import {
  checkComBrDomain,
  parseTipoDominio,
  toComBrDomain,
  toVitrineappSubdomain,
} from "@/lib/saas/domain";
import { isStorefrontSlugAvailable } from "@/lib/saas/store-seo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleCheck(
  raw: string,
  tipoRaw?: string | null,
  excludeSiteId?: string | null,
) {
  const desired = String(raw || "").trim();
  if (!desired) {
    return NextResponse.json(
      {
        error: "Informe o domínio desejado.",
        disponivel: false,
        dominio: "",
        slug: "",
      },
      { status: 400 },
    );
  }

  const tipo = parseTipoDominio(tipoRaw || "dominio_proprio");

  if (tipo === "subdominio_gratis") {
    const result = await isStorefrontSlugAvailable(desired, {
      excludeSiteId: String(excludeSiteId || "").trim() || undefined,
    });
    if (!result.slug) {
      return NextResponse.json(
        {
          error: result.mensagem || "Endereço inválido.",
          disponivel: false,
          dominio: "",
          slug: "",
        },
        { status: 400 },
      );
    }
    return NextResponse.json({
      disponivel: result.disponivel,
      dominio: result.dominio || toVitrineappSubdomain(result.slug),
      slug: result.slug,
      alternativas: [],
      mensagem: result.mensagem,
    });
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
    searchParams.get("slug") ||
    searchParams.get("nome") ||
    searchParams.get("q") ||
    "";
  return handleCheck(
    raw,
    searchParams.get("tipo") || searchParams.get("tipo_dominio"),
    searchParams.get("excludeSiteId") || searchParams.get("siteId"),
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      dominio?: string;
      slug?: string;
      nome?: string;
      tipo?: string;
      tipo_dominio?: string;
      excludeSiteId?: string;
      siteId?: string;
    };
    const raw = body.dominio || body.slug || body.nome || "";
    return handleCheck(
      raw,
      body.tipo || body.tipo_dominio,
      body.excludeSiteId || body.siteId,
    );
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
