import { NextResponse } from "next/server";
import { clonarConcorrente } from "@/lib/saas/clonar-concorrente";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      concorrenteUrl?: string;
      url?: string;
      nome?: string;
      cidade?: string;
      telefoneWhatsapp?: string;
      telefone?: string;
      nicho?: string;
      whatsappTemplate?: string;
      refCode?: string;
    };

    const concorrenteUrl = String(
      body.concorrenteUrl || body.url || "",
    ).trim();
    if (!concorrenteUrl) {
      return NextResponse.json(
        { error: "concorrenteUrl é obrigatória." },
        { status: 400 },
      );
    }

    const result = await clonarConcorrente({
      userId: user.id,
      email: user.email || "",
      concorrenteUrl,
      nome: String(body.nome || "").trim() || undefined,
      cidade: String(body.cidade || "").trim() || undefined,
      telefoneWhatsapp:
        String(body.telefoneWhatsapp || body.telefone || "").trim() ||
        undefined,
      nicho: String(body.nicho || "").trim() || undefined,
      whatsappTemplate:
        String(body.whatsappTemplate || "").trim() || undefined,
      refCode: String(body.refCode || "").trim() || undefined,
    });

    return NextResponse.json({
      ok: true,
      previewUrl: result.previewUrl,
      whatsappLink: result.whatsappLink,
      itensExtraidosCount: result.itensExtraidosCount,
      previaSlug: result.previaSlug,
      nomeEmpresa: result.nomeEmpresa,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao clonar concorrente.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
