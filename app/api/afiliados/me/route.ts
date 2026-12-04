import { NextResponse } from "next/server";
import {
  buildVipProgresso,
  formatBRLFromCentavos,
  PODIO_PREMIOS,
  VIP_NIVEIS,
} from "@/lib/saas/afiliados";
import {
  buildRankingMensal,
  ensureAfiliadoForUser,
  listClientesDoAfiliado,
  listSaquesDoAfiliado,
  loadVipResgates,
} from "@/lib/saas/afiliados-server";
import { listPreviasDoAfiliado } from "@/lib/saas/previas-server";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    const metaNome = String(meta.nome || meta.full_name || meta.name || "").trim();
    const metaWhatsapp = String(meta.whatsapp || meta.phone || "").trim();

    const { afiliado, tableReady, warning } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
      nome: metaNome,
      whatsapp: metaWhatsapp,
    });

    const clientes = await listClientesDoAfiliado(afiliado.codigo);
    const previas = await listPreviasDoAfiliado(afiliado.codigo, afiliado.id);
    const saques = tableReady ? await listSaquesDoAfiliado(user.id) : [];

    const emNegociacao = clientes.filter(
      (c) => c.status_pagamento !== "ativo",
    );
    const vendasAtivadas = clientes.filter(
      (c) => c.status_pagamento === "ativo",
    );

    const { resgates: vipResgates, persisted: vipResgatesPersisted } =
      tableReady
        ? await loadVipResgates(user.id)
        : { resgates: [], persisted: false };

    const vip = buildVipProgresso(vendasAtivadas.length, vipResgates);
    const comissaoAtual = vip.nivel.comissaoCentavos;

    const saldoCentavos = vendasAtivadas
      .filter(
        (c) =>
          c.comissao_status === "liberado" || c.comissao_status === "pendente",
      )
      .reduce((sum, c) => sum + (c.comissao_centavos || comissaoAtual), 0);
    const solicitadoCentavos = vendasAtivadas
      .filter((c) => c.comissao_status === "solicitado")
      .reduce((sum, c) => sum + (c.comissao_centavos || comissaoAtual), 0);

    const ranking = await buildRankingMensal({
      youCodigo: afiliado.codigo,
      youVendas: vendasAtivadas.length,
      youNome:
        metaNome ||
        (user.email || "").split("@")[0] ||
        "Você",
    });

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
        comissaoPorVendaCentavos: comissaoAtual,
        comissaoPorVendaLabel: formatBRLFromCentavos(comissaoAtual),
      },
      vip: {
        ...vip,
        niveis: VIP_NIVEIS,
        resgates: vipResgates,
        resgatesPersisted: vipResgatesPersisted,
      },
      ranking: {
        mesLabel: ranking.mesLabel,
        source: ranking.source,
        rows: ranking.rows,
        podio: PODIO_PREMIOS.map((p) => ({
          ...p,
          premioLabel: formatBRLFromCentavos(p.premioCentavos),
        })),
      },
      clientes,
      previas,
      saques,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Falha ao carregar painel de afiliado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
