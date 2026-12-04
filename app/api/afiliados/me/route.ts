import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  BONUS_INDICACAO_CENTAVOS,
  BONUS_INDICACAO_PCT,
  buildVipProgresso,
  CONVITE_PARCEIRO_KEY,
  formatBRLFromCentavos,
  normalizeAfiliadoCodigo,
  PODIO_PREMIOS,
  VIP_NIVEIS,
} from "@/lib/saas/afiliados";
import {
  buildRankingMensal,
  ensureAfiliadoForUser,
  listClientesDoAfiliado,
  listConvidadosDoAfiliado,
  listSaquesDoAfiliado,
  loadVipResgates,
} from "@/lib/saas/afiliados-server";
import { listPreviasDoAfiliado } from "@/lib/saas/previas-server";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    const metaNome = String(meta.nome || meta.full_name || meta.name || "").trim();
    const metaWhatsapp = String(meta.whatsapp || meta.phone || "").trim();

    const url = new URL(req.url);
    const cookieStore = await cookies();
    const conviteCodigo = normalizeAfiliadoCodigo(
      url.searchParams.get("convite") ||
        cookieStore.get(CONVITE_PARCEIRO_KEY)?.value ||
        "",
    );

    const { afiliado, tableReady, warning } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
      nome: metaNome,
      whatsapp: metaWhatsapp,
      conviteCodigo,
    });

    const clientes = await listClientesDoAfiliado(afiliado.codigo);
    const previas = await listPreviasDoAfiliado(afiliado.codigo, afiliado.id);
    const saques = tableReady ? await listSaquesDoAfiliado(user.id) : [];
    const rede = tableReady
      ? await listConvidadosDoAfiliado({
          userId: user.id,
          codigo: afiliado.codigo,
        })
      : {
          convidados: [],
          ganhosRedeCentavos: 0,
          vendasRede: 0,
          extrato: [],
        };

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
    const ganhosRedeCentavos =
      rede.ganhosRedeCentavos || afiliado.ganhos_rede || 0;

    const saldoComissoes = vendasAtivadas
      .filter(
        (c) =>
          c.comissao_status === "liberado" || c.comissao_status === "pendente",
      )
      .reduce((sum, c) => sum + (c.comissao_centavos || comissaoAtual), 0);
    const saldoCentavos = saldoComissoes + ganhosRedeCentavos;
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
        ganhosRedeCentavos,
        ganhosRedeLabel: formatBRLFromCentavos(ganhosRedeCentavos),
      },
      rede: {
        convidados: rede.convidados,
        parceirosConvidados: rede.convidados.length,
        vendasRede: rede.vendasRede,
        ganhosRedeCentavos,
        ganhosRedeLabel: formatBRLFromCentavos(ganhosRedeCentavos),
        extrato: rede.extrato.slice(0, 30),
        bonusPorVendaCentavos: BONUS_INDICACAO_CENTAVOS,
        bonusPorVendaLabel: formatBRLFromCentavos(BONUS_INDICACAO_CENTAVOS),
        bonusPct: BONUS_INDICACAO_PCT,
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
