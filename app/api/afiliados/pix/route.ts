import { NextResponse } from "next/server";
import { parsePixTipo } from "@/lib/saas/afiliados";
import {
  ensureAfiliadoForUser,
  updateAfiliadoPix,
} from "@/lib/saas/afiliados-server";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json()) as {
      pix_tipo?: string;
      pix_chave?: string;
      pix_titular?: string;
      pix_documento?: string;
      user_id?: string;
    };
    const { foreignPartnerResponse } = await import(
      "@/lib/security/partnerGuard"
    );
    const foreign = foreignPartnerResponse(
      request,
      { userId: user.id },
      body as Record<string, unknown>,
    );
    if (foreign) return foreign;
    const pixTipo = parsePixTipo(body.pix_tipo);
    const pixChave = String(body.pix_chave || "").trim();

    if (!pixTipo) {
      return NextResponse.json(
        {
          error:
            "Informe o tipo da chave Pix: CPF, E-mail, Telefone ou Aleatória.",
        },
        { status: 400 },
      );
    }
    if (pixChave.length < 3) {
      return NextResponse.json(
        { error: "Informe a chave Pix completa." },
        { status: 400 },
      );
    }

    await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
    });

    const afiliado = await updateAfiliadoPix({
      userId: user.id,
      pixTipo,
      pixChave,
      pixTitular: body.pix_titular,
      pixDocumento: body.pix_documento,
    });

    return NextResponse.json({ ok: true, afiliado });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao salvar chave Pix.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
