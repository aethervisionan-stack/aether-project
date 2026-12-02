import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { id?: string };
    const id = body.id?.trim();

    if (!id) {
      return NextResponse.json(
        { error: "Identificador do site ausente. Recarregue a prévia." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .update({ status_pagamento: "ativo" })
      .eq("id", id)
      .select("id, status_pagamento")
      .single();

    if (error || !data) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            "Não encontramos este site para publicar. Gere uma nova prévia.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      id: data.id,
      status_pagamento: data.status_pagamento,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Não foi possível publicar o site. Tente de novo.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
