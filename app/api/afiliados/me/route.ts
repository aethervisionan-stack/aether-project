import { NextResponse } from "next/server";
import {
  COMISSAO_AFILIADO_CENTAVOS,
  formatBRLFromCentavos,
} from "@/lib/saas/afiliados";
import {
  ensureAfiliadoForUser,
  listClientesDoAfiliado,
  listSaquesDoAfiliado,
} from "@/lib/saas/afiliados-server";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { afiliado, tableReady, warning } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
    });

    const clientes = await listClientesDoAfiliado(afiliado.codigo);
    const saques = tableReady
      ? await listSaquesDoAfiliado(user.id)
      : [];

    const emNegociacao = clientes.filter(
      (c) => c.status_pagamento !== "ativo",
    );
    const vendasAtivadas = clientes.filter(
      (c) => c.status_pagamento === "ativo",
    );
    const saldoCentavos = vendasAtivadas
      .filter(
        (c) =>
          c.comissao_status === "liberado" || c.comissao_status === "pendente",
      )
      .reduce(
        (sum, c) => sum + (c.comissao_centavos || COMISSAO_AFILIADO_CENTAVOS),
        0,
      );
    const solicitadoCentavos = vendasAtivadas
      .filter((c) => c.comissao_status === "solicitado")
      .reduce(
        (sum, c) => sum + (c.comissao_centavos || COMISSAO_AFILIADO_CENTAVOS),
        0,
      );

    return NextResponse.json({
      afiliado,
      tableReady,
      warning: warning || null,
      stats: {
        sitesCriados: clientes.length,
        emNegociacao: emNegociacao.length,
        vendasAtivadas: vendasAtivadas.length,
        saldoCentavos,
        saldoLabel: formatBRLFromCentavos(saldoCentavos),
        solicitadoCentavos,
        solicitadoLabel: formatBRLFromCentavos(solicitadoCentavos),
        comissaoPorVendaCentavos: COMISSAO_AFILIADO_CENTAVOS,
        comissaoPorVendaLabel: formatBRLFromCentavos(COMISSAO_AFILIADO_CENTAVOS),
      },
      clientes,
      saques,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao carregar painel de afiliado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
