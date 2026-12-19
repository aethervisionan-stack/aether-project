import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  BONUS_INDICACAO_CENTAVOS,
  BONUS_INDICACAO_PCT,
  CDC_ART_49_EXPLICACAO_SAQUE,
  CDC_ART_49_PARAGRAFO_UNICO,
  CDC_ART_49_TEXTO,
  COMISSAO_AFILIADO_CENTAVOS,
  COMISSAO_GARANTIA_DIAS,
  COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
  buildVipProgresso,
  CONVITE_PARCEIRO_KEY,
  displayNomeAfiliado,
  formatBRLFromCentavos,
  normalizeAfiliadoCodigo,
  partnerCommissionDuplicatesSiteSetup,
  parsePixTipo,
  PODIO_PREMIOS,
  RANKING_EMPTY_STATE_PT,
  RANKING_PREMIACAO_BADGE,
  RANKING_PREMIACAO_COPY,
  VIP_NIVEIS,
} from "@/lib/saas/afiliados";
import {
  buildRankingTrimestral,
  ensureAfiliadoForUser,
  listClientesDoAfiliado,
  listConvidadosDoAfiliado,
  listComissoesRecorrentesDisponiveis,
  listComissoesRecorrentesEmLiberacao,
  listHistoricoComissoesRecorrentes,
  listSaquesDoAfiliado,
  loadAfiliadoPixIdentity,
  loadVipResgates,
  sumSubAffiliateBonusCentavos,
  updateAfiliadoPerfil,
} from "@/lib/saas/afiliados-server";
import { listPreviasDoAfiliado } from "@/lib/saas/previas-server";
import {
  ensureSiteImagesBucket,
  buildOwnerStoragePath,
  resolveImageUrl,
} from "@/lib/saas/site-images";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

function splitMetaNome(raw: string): { nome: string; sobrenome: string } {
  const parts = String(raw || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return { nome: "", sobrenome: "" };
  if (parts.length === 1) return { nome: parts[0], sobrenome: "" };
  return {
    nome: parts[0],
    sobrenome: parts.slice(1).join(" "),
  };
}

function parseDataUrl(dataUrl: string): { buffer: Buffer; contentType: string } | null {
  const m = /^data:([^;]+);base64,(.+)$/i.exec(String(dataUrl || "").trim());
  if (!m) return null;
  try {
    const contentType = m[1].trim() || "image/jpeg";
    const buffer = Buffer.from(m[2], "base64");
    if (!buffer.length || buffer.length > 6 * 1024 * 1024) return null;
    return { buffer, contentType };
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const { foreignPartnerResponse } = await import(
      "@/lib/security/partnerGuard"
    );
    const foreignEarly = foreignPartnerResponse(req, { userId: user.id });
    if (foreignEarly) return foreignEarly;

    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    const metaNome = String(meta.nome || meta.full_name || meta.name || "").trim();
    const metaWhatsapp = String(meta.whatsapp || meta.phone || "").trim();
    const metaSplit = splitMetaNome(metaNome);

    const url = new URL(req.url);
    const cookieStore = await cookies();
    const conviteCodigo = normalizeAfiliadoCodigo(
      url.searchParams.get("convite") ||
        cookieStore.get(CONVITE_PARCEIRO_KEY)?.value ||
        "",
    );

    const { afiliado: rawAfiliado, tableReady, warning } =
      await ensureAfiliadoForUser({
        userId: user.id,
        email: user.email || "",
        nome: metaNome,
        whatsapp: metaWhatsapp,
        conviteCodigo,
      });

    let afiliado = rawAfiliado;
    const identity = await loadAfiliadoPixIdentity(afiliado);
    afiliado = {
      ...afiliado,
      pix_titular: identity.titular,
      pix_documento: identity.documento,
    };
    const foreignOwned = foreignPartnerResponse(
      req,
      {
        userId: user.id,
        codigo: afiliado.codigo,
        afiliadoId: afiliado.id,
      },
    );
    if (foreignOwned) return foreignOwned;

    // Soft-fill profile from auth metadata when columns exist but are empty.
    if (
      tableReady &&
      (!afiliado.nome || !afiliado.whatsapp) &&
      (metaSplit.nome || metaWhatsapp)
    ) {
      try {
        const filled = await updateAfiliadoPerfil({
          userId: user.id,
          patch: {
            ...(afiliado.nome ? {} : { nome: metaSplit.nome }),
            ...(afiliado.sobrenome ? {} : { sobrenome: metaSplit.sobrenome }),
            ...(afiliado.whatsapp ? {} : { whatsapp: metaWhatsapp }),
          },
        });
        afiliado = { ...afiliado, ...filled };
      } catch {
        /* migration may be pending */
      }
    }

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
    const comissaoAtual = COMISSAO_AFILIADO_CENTAVOS;
    const legacyGanhosRedeCentavos =
      rede.ganhosRedeCentavos || afiliado.ganhos_rede || 0;
    const subAffiliateBonusCentavos = tableReady
      ? await sumSubAffiliateBonusCentavos(afiliado.codigo)
      : 0;
    // UI counter: legacy fixed bonuses + 10%-of-net rows (partner_commissions).
    const ganhosRedeCentavos =
      legacyGanhosRedeCentavos + subAffiliateBonusCentavos;

    const saldoComissoes = vendasAtivadas
      .filter((c) => c.comissao_status === "liberado")
      .reduce((sum, c) => sum + (c.comissao_centavos || 0), 0);
    const siteEmLiberacaoCentavos = vendasAtivadas
      .filter(
        (c) =>
          c.comissao_status === "em_liberacao" ||
          c.comissao_status === "pendente" ||
          c.comissao_status === "pendente_garantia",
      )
      .reduce((sum, c) => sum + (c.comissao_centavos || 0), 0);
    const partnerDisponiveis = tableReady
      ? await listComissoesRecorrentesDisponiveis(afiliado.codigo)
      : [];
    const partnerEmLiberacao = tableReady
      ? await listComissoesRecorrentesEmLiberacao(afiliado.codigo)
      : [];
    const notDuplicate = (row: { site_id?: string; valor_centavos?: number }) =>
      !partnerCommissionDuplicatesSiteSetup(row, vendasAtivadas);
    const comissoesRecorrentesCentavos = partnerDisponiveis
      .filter(notDuplicate)
      .reduce((sum, row) => sum + (row.valor_centavos || 0), 0);
    const comissoesEmLiberacaoCentavos =
      siteEmLiberacaoCentavos +
      partnerEmLiberacao
        .filter(notDuplicate)
        .reduce((sum, row) => sum + (row.valor_centavos || 0), 0);
    const historicoBase = tableReady
      ? await listHistoricoComissoesRecorrentes(afiliado.codigo)
      : [];
    const historicoComissoes = historicoBase.map((item) => {
      const site = vendasAtivadas.find((row) => row.id === item.site_id);
      if (
        !site?.comissao_bruta_centavos ||
        !partnerCommissionDuplicatesSiteSetup(item, vendasAtivadas)
      ) {
        return item;
      }
      return {
        ...item,
        valor_bruto_centavos: site.comissao_bruta_centavos,
        taxa_stripe_centavos: site.comissao_taxa_stripe_centavos,
      };
    });
    // Withdrawable: site commissions + available partner_commissions (incl.
    // sub_affiliate_bonus past hold) + legacy ganhos_rede only (no double count).
    const saldoDisponivelCentavos =
      saldoComissoes + comissoesRecorrentesCentavos + legacyGanhosRedeCentavos;
    const saldoCentavos = saldoDisponivelCentavos;
    const solicitadoCentavos = vendasAtivadas
      .filter((c) => c.comissao_status === "solicitado")
      .reduce((sum, c) => sum + (c.comissao_centavos || comissaoAtual), 0);

    const vendasFaturamentoCentavos = vendasAtivadas.reduce(
      (sum, c) => sum + (c.comissao_centavos || comissaoAtual),
      0,
    );
    const vipBonusCentavos = 0;
    const redeHistoricoCentavos = (afiliado.extrato_rede || [])
      .filter((e) => e.tipo === "bonus_indicacao" && e.valor_centavos > 0)
      .reduce((sum, e) => sum + e.valor_centavos, 0);
    const redeFaturamentoCentavos = Math.max(
      ganhosRedeCentavos,
      redeHistoricoCentavos,
    );
    const faturamentoTotalCentavos =
      vendasFaturamentoCentavos + vipBonusCentavos + redeFaturamentoCentavos;

    const displayName = displayNomeAfiliado(
      afiliado,
      metaNome || (user.email || "").split("@")[0] || "Você",
    );

    const ranking = await buildRankingTrimestral({
      youCodigo: afiliado.codigo,
      youVendas: vendasAtivadas.length,
      youNome: displayName,
    });

    return NextResponse.json({
      afiliado,
      tableReady,
      warning: warning || null,
      stats: {
        sitesCriados: clientes.length,
        emNegociacao: emNegociacao.length,
        vendasAtivadas: vendasAtivadas.length,
        previasGeradas: previas.length,
        sitesGerados: clientes.length + previas.length,
        parceirosConvidados: rede.convidados.length,
        faturamentoTotalCentavos,
        faturamentoTotalLabel: formatBRLFromCentavos(faturamentoTotalCentavos),
        vendasFaturamentoCentavos,
        vipBonusCentavos,
        redeFaturamentoCentavos,
        saldoCentavos,
        saldoLabel: formatBRLFromCentavos(saldoCentavos),
        saldoDisponivelCentavos,
        saldoDisponivelLabel: formatBRLFromCentavos(saldoDisponivelCentavos),
        saldoEmLiberacaoCentavos: comissoesEmLiberacaoCentavos,
        saldoEmLiberacaoLabel: formatBRLFromCentavos(
          comissoesEmLiberacaoCentavos,
        ),
        garantiaDias: COMISSAO_GARANTIA_DIAS,
        cdcArt49Texto: CDC_ART_49_TEXTO,
        cdcArt49ParagrafoUnico: CDC_ART_49_PARAGRAFO_UNICO,
        cdcArt49Explicacao: CDC_ART_49_EXPLICACAO_SAQUE,
        solicitadoCentavos,
        solicitadoLabel: formatBRLFromCentavos(solicitadoCentavos),
        comissaoPorVendaCentavos: comissaoAtual,
        comissaoPorVendaLabel: formatBRLFromCentavos(comissaoAtual),
        comissaoMensalRecorrenteCentavos: COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
        comissaoMensalRecorrenteLabel: formatBRLFromCentavos(
          COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
        ),
        comissoesRecorrentesCentavos,
        comissoesRecorrentesLabel: formatBRLFromCentavos(
          comissoesRecorrentesCentavos,
        ),
        comissoesEmLiberacaoCentavos,
        comissoesEmLiberacaoLabel: formatBRLFromCentavos(
          comissoesEmLiberacaoCentavos,
        ),
        ganhosRedeCentavos,
        ganhosRedeLabel: formatBRLFromCentavos(ganhosRedeCentavos),
      },
      historicoComissoes,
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
        subAffiliateBonusCentavos,
        subAffiliateBonusLabel: formatBRLFromCentavos(
          subAffiliateBonusCentavos,
        ),
      },
      vip: {
        ...vip,
        niveis: VIP_NIVEIS,
        resgates: vipResgates,
        resgatesPersisted: vipResgatesPersisted,
      },
      ranking: {
        periodoLabel: ranking.periodoLabel,
        mesLabel: ranking.periodoLabel,
        source: ranking.source,
        badge: RANKING_PREMIACAO_BADGE,
        copy: RANKING_PREMIACAO_COPY,
        emptyState: RANKING_EMPTY_STATE_PT,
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

/** PATCH — update executive profile (+ optional Pix + avatar upload). */
export async function PATCH(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      nome?: string;
      sobrenome?: string;
      bio_curta?: string;
      cidade_estado?: string;
      cidade?: string;
      whatsapp?: string;
      avatar_url?: string;
      foto_url?: string;
      avatar_data_url?: string;
      pix_tipo?: string;
      pix_chave?: string;
      pix_titular?: string;
      pix_documento?: string;
      user_id?: string;
      afiliado_id?: string;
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

    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    const metaNome = String(meta.nome || meta.full_name || meta.name || "").trim();
    const metaWhatsapp = String(meta.whatsapp || meta.phone || "").trim();

    const { tableReady, warning } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
      nome: metaNome,
      whatsapp: metaWhatsapp,
    });

    if (!tableReady) {
      return NextResponse.json(
        {
          error:
            warning ||
            "Cadastro de afiliado indisponível. Aplique as migrations no Supabase.",
        },
        { status: 503 },
      );
    }

    let avatar_url =
      typeof body.avatar_url === "string"
        ? body.avatar_url.trim()
        : typeof body.foto_url === "string"
          ? body.foto_url.trim()
          : undefined;
    const cidadeEstado =
      body.cidade_estado !== undefined
        ? String(body.cidade_estado || "").trim()
        : body.cidade !== undefined
          ? String(body.cidade || "").trim()
          : undefined;

    const dataUrl =
      typeof body.avatar_data_url === "string"
        ? body.avatar_data_url.trim()
        : "";
    if (dataUrl.startsWith("data:image/")) {
      const parsed = parseDataUrl(dataUrl);
      if (!parsed) {
        return NextResponse.json(
          { error: "Avatar inválido ou grande demais (máx. 6 MB)." },
          { status: 400 },
        );
      }
      const supabase = getSupabaseAdmin();
      const bucket = await ensureSiteImagesBucket(supabase);
      const path = buildOwnerStoragePath({
        ownerId: user.id,
        kind: "afiliados",
        filename: `avatar-${Date.now()}.jpg`,
      });
      const resolved = await resolveImageUrl({
        supabase,
        buffer: parsed.buffer,
        contentType: parsed.contentType.startsWith("image/")
          ? parsed.contentType
          : "image/jpeg",
        path,
        storageEnabled: bucket.ok,
      });
      avatar_url = resolved.url;
    }

    const pixTipo =
      body.pix_tipo !== undefined ? parsePixTipo(body.pix_tipo) : undefined;
    const pixChave =
      body.pix_chave !== undefined
        ? String(body.pix_chave || "").trim()
        : undefined;

    if (pixChave !== undefined && pixChave.length > 0 && pixChave.length < 3) {
      return NextResponse.json(
        { error: "Informe a chave Pix completa." },
        { status: 400 },
      );
    }
    if (pixChave && pixChave.length >= 3 && pixTipo === undefined && body.pix_tipo !== undefined) {
      return NextResponse.json(
        {
          error:
            "Informe o tipo da chave Pix: CPF, E-mail, Telefone ou Aleatória.",
        },
        { status: 400 },
      );
    }

    const afiliado = await updateAfiliadoPerfil({
      userId: user.id,
      patch: {
        ...(body.nome !== undefined
          ? { nome: String(body.nome || "").trim() }
          : {}),
        ...(body.sobrenome !== undefined
          ? { sobrenome: String(body.sobrenome || "").trim() }
          : {}),
        ...(body.bio_curta !== undefined
          ? { bio_curta: String(body.bio_curta || "").trim() }
          : {}),
        ...(cidadeEstado !== undefined ? { cidade_estado: cidadeEstado } : {}),
        ...(body.whatsapp !== undefined
          ? { whatsapp: String(body.whatsapp || "").trim() }
          : {}),
        ...(avatar_url !== undefined ? { avatar_url } : {}),
        ...(pixTipo !== undefined || body.pix_tipo !== undefined
          ? { pix_tipo: pixTipo || "" }
          : {}),
        ...(pixChave !== undefined ? { pix_chave: pixChave } : {}),
        ...(body.pix_titular !== undefined
          ? { pix_titular: String(body.pix_titular || "").trim() }
          : {}),
        ...(body.pix_documento !== undefined
          ? { pix_documento: String(body.pix_documento || "").trim() }
          : {}),
      },
    });

    // Best-effort: mirror nome/whatsapp into auth metadata for other surfaces.
    try {
      const supabase = getSupabaseAdmin();
      const fresh = await supabase.auth.admin.getUserById(user.id);
      const nextMeta: Record<string, unknown> = {
        ...((fresh.data.user?.user_metadata || meta) as Record<string, unknown>),
      };
      const full = displayNomeAfiliado(afiliado, metaNome);
      if (full) nextMeta.nome = full;
      if (afiliado.whatsapp) nextMeta.whatsapp = afiliado.whatsapp;
      await supabase.auth.admin.updateUserById(user.id, {
        user_metadata: nextMeta,
      });
    } catch {
      /* ignore metadata mirror failures */
    }

    return NextResponse.json({ ok: true, afiliado });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao salvar perfil.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
