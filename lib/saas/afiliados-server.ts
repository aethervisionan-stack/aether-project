import {
  BONUS_INDICACAO_CENTAVOS,
  BONUS_INDICACAO_PCT,
  COMISSAO_AFILIADO_CENTAVOS,
  COMISSAO_GARANTIA_DIAS,
  COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
  COMMISSION_TYPE_AFFILIATE,
  COMMISSION_TYPE_SUB_AFFILIATE_BONUS,
  MIN_SAQUE_CENTAVOS,
  availableAtFromCreatedAt,
  buildVipProgresso,
  comissaoCentavosParaVendas,
  formatBRLFromCentavos,
  formatGarantiaCountdown,
  gerarCodigoAfiliado,
  comissaoEstaEmLiberacao,
  isComissaoDisponivelParaSaque,
  labelTrimestreAtual,
  mascararParceiroLabel,
  normalizeAfiliadoCodigo,
  startOfCurrentQuarter,
  parseComissaoStatus,
  parseExtratoRede,
  parsePartnerCommissionStatus,
  parsePartnerCommissionType,
  parsePixTipo,
  parseVipResgates,
  resolveVipNivel,
  subAffiliateBonusCents,
  subAffiliateBonusInvoiceId,
  type AfiliadoClienteRow,
  type AfiliadoConvidadoRow,
  type AfiliadoRecord,
  type AfiliadoSaqueRecord,
  type ExtratoRedeEntry,
  type PartnerCommissionHistoryItem,
  type PartnerCommissionStatus,
  type PartnerCommissionType,
  type PixTipo,
  type RankingAfiliadoRow,
  type VipNivelId,
  type VipProgresso,
  type VipResgateRecord,
} from "@/lib/saas/afiliados";
import {
  isRankingDemoCodigo,
  isRankingDemoEmail,
  isRankingDemoNome,
} from "@/lib/saas/afiliados-ranking-guard";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { isStatusPrevia } from "@/lib/saas/previas";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

const AFILIADO_SELECT_BASE_LEGACY =
  "id, user_id, codigo, email, pix_tipo, pix_chave, created_at, updated_at";
const AFILIADO_SELECT_BASE =
  `${AFILIADO_SELECT_BASE_LEGACY}, pix_titular, pix_documento`;
const AFILIADO_SELECT_PERFIL =
  "nome, sobrenome, avatar_url, bio_curta, cidade_estado, whatsapp";
const AFILIADO_SELECT_REDE = `${AFILIADO_SELECT_BASE}, ${AFILIADO_SELECT_PERFIL}, indicado_por_codigo, indicado_por_user_id, referred_by, ganhos_rede, extrato_rede`;
const AFILIADO_SELECT_FULL = `${AFILIADO_SELECT_BASE}, ${AFILIADO_SELECT_PERFIL}`;
const AFILIADO_SELECT_SAFE = `${AFILIADO_SELECT_BASE_LEGACY}, ${AFILIADO_SELECT_PERFIL}`;

type SiteRow = {
  id: string;
  nome_empresa: string;
  dominio: string;
  status_pagamento: string;
  conteudo_json: Partial<ConteudoSite> | null;
  created_at?: string;
};

function isMissingRelation(err: { message?: string; code?: string } | null) {
  if (!err) return false;
  const msg = String(err.message || "").toLowerCase();
  if (msg.includes("column") && msg.includes("does not exist")) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("could not find the table") ||
    (msg.includes("relation") && msg.includes("does not exist"))
  );
}

function isMissingColumn(
  err: { message?: string; code?: string } | null,
  column: string,
) {
  if (!err) return false;
  const msg = String(err.message || "").toLowerCase();
  const col = column.toLowerCase();
  if (!msg.includes(col)) return false;
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    msg.includes("does not exist") ||
    msg.includes("could not find") ||
    msg.includes("schema cache")
  );
}

function mapAfiliadoRow(
  row: Record<string, unknown>,
  emailFallback = "",
): AfiliadoRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    codigo: normalizeAfiliadoCodigo(row.codigo),
    email: String(row.email || emailFallback),
    pix_tipo: parsePixTipo(row.pix_tipo),
    pix_chave: String(row.pix_chave || "").trim(),
    pix_titular: String(row.pix_titular || "").trim(),
    pix_documento: String(row.pix_documento || "").replace(/\D+/g, ""),
    nome: String(row.nome || "").trim(),
    sobrenome: String(row.sobrenome || "").trim(),
    avatar_url: String(row.avatar_url || "").trim(),
    bio_curta: String(row.bio_curta || "").trim(),
    cidade_estado: String(row.cidade_estado || "").trim(),
    whatsapp: String(row.whatsapp || "").trim(),
    indicado_por_codigo: row.indicado_por_codigo
      ? normalizeAfiliadoCodigo(row.indicado_por_codigo)
      : undefined,
    indicado_por_user_id: row.indicado_por_user_id
      ? String(row.indicado_por_user_id)
      : undefined,
    referred_by: normalizeAfiliadoCodigo(
      row.referred_by || row.indicado_por_codigo || "",
    ) || undefined,
    ganhos_rede: Math.max(0, Math.round(Number(row.ganhos_rede) || 0)),
    extrato_rede: parseExtratoRede(row.extrato_rede),
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function isProfileOrRedeColumnMissing(
  err: { message?: string; code?: string } | null,
) {
  return (
    isMissingColumn(err, "nome") ||
    isMissingColumn(err, "sobrenome") ||
    isMissingColumn(err, "avatar_url") ||
    isMissingColumn(err, "bio_curta") ||
    isMissingColumn(err, "cidade_estado") ||
    isMissingColumn(err, "whatsapp") ||
    isMissingColumn(err, "indicado_por_codigo") ||
    isMissingColumn(err, "referred_by") ||
    isMissingColumn(err, "ganhos_rede") ||
    isMissingColumn(err, "extrato_rede") ||
    isMissingColumn(err, "pix_titular") ||
    isMissingColumn(err, "pix_documento")
  );
}

function isPixIdentityColumnMissing(
  err: { message?: string; code?: string } | null,
) {
  return (
    isMissingColumn(err, "pix_titular") || isMissingColumn(err, "pix_documento")
  );
}

async function selectAfiliadoByUserId(userId: string) {
  const supabase = getSupabaseAdmin();
  const withRede = await supabase
    .from("afiliados")
    .select(AFILIADO_SELECT_REDE)
    .eq("user_id", userId)
    .maybeSingle();

  if (withRede.error && isProfileOrRedeColumnMissing(withRede.error)) {
    const withPerfil = await supabase
      .from("afiliados")
      .select(AFILIADO_SELECT_FULL)
      .eq("user_id", userId)
      .maybeSingle();
    if (
      withPerfil.error &&
      (isMissingColumn(withPerfil.error, "nome") ||
        isMissingColumn(withPerfil.error, "avatar_url") ||
        isMissingColumn(withPerfil.error, "whatsapp"))
    ) {
      const legacy = await supabase
        .from("afiliados")
        .select(AFILIADO_SELECT_BASE_LEGACY)
        .eq("user_id", userId)
        .maybeSingle();
      return legacy;
    }
    if (
      withPerfil.error &&
      isMissingColumn(withPerfil.error, "indicado_por_codigo")
    ) {
      return supabase
        .from("afiliados")
        .select(AFILIADO_SELECT_BASE_LEGACY)
        .eq("user_id", userId)
        .maybeSingle();
    }
    if (withPerfil.error && isPixIdentityColumnMissing(withPerfil.error)) {
      return supabase
        .from("afiliados")
        .select(`${AFILIADO_SELECT_BASE_LEGACY}, ${AFILIADO_SELECT_PERFIL}`)
        .eq("user_id", userId)
        .maybeSingle();
    }
    return withPerfil;
  }
  if (withRede.error && isPixIdentityColumnMissing(withRede.error)) {
    const withoutPix = await supabase
      .from("afiliados")
      .select(
        `${AFILIADO_SELECT_BASE_LEGACY}, ${AFILIADO_SELECT_PERFIL}, indicado_por_codigo, indicado_por_user_id, referred_by, ganhos_rede, extrato_rede`,
      )
      .eq("user_id", userId)
      .maybeSingle();
    if (!withoutPix.error) return withoutPix;
    return supabase
      .from("afiliados")
      .select(`${AFILIADO_SELECT_BASE_LEGACY}, ${AFILIADO_SELECT_PERFIL}`)
      .eq("user_id", userId)
      .maybeSingle();
  }
  return withRede;
}

async function selectAfiliadoByCodigo(codigo: string) {
  const ref = normalizeAfiliadoCodigo(codigo);
  if (!ref) {
    return { data: null, error: null as { message?: string; code?: string } | null };
  }
  const supabase = getSupabaseAdmin();
  const withRede = await supabase
    .from("afiliados")
    .select(AFILIADO_SELECT_REDE)
    .eq("codigo", ref)
    .maybeSingle();

  if (withRede.error && isProfileOrRedeColumnMissing(withRede.error)) {
    const withPerfil = await supabase
      .from("afiliados")
      .select(AFILIADO_SELECT_FULL)
      .eq("codigo", ref)
      .maybeSingle();
    if (
      withPerfil.error &&
      (isMissingColumn(withPerfil.error, "nome") ||
        isMissingColumn(withPerfil.error, "avatar_url") ||
        isMissingColumn(withPerfil.error, "whatsapp") ||
        isMissingColumn(withPerfil.error, "indicado_por_codigo"))
    ) {
      return supabase
        .from("afiliados")
        .select(AFILIADO_SELECT_BASE_LEGACY)
        .eq("codigo", ref)
        .maybeSingle();
    }
    if (withPerfil.error && isPixIdentityColumnMissing(withPerfil.error)) {
      return supabase
        .from("afiliados")
        .select(`${AFILIADO_SELECT_BASE_LEGACY}, ${AFILIADO_SELECT_PERFIL}`)
        .eq("codigo", ref)
        .maybeSingle();
    }
    return withPerfil;
  }
  if (withRede.error && isPixIdentityColumnMissing(withRede.error)) {
    const withoutPix = await supabase
      .from("afiliados")
      .select(
        `${AFILIADO_SELECT_BASE_LEGACY}, ${AFILIADO_SELECT_PERFIL}, indicado_por_codigo, indicado_por_user_id, referred_by, ganhos_rede, extrato_rede`,
      )
      .eq("codigo", ref)
      .maybeSingle();
    if (!withoutPix.error) return withoutPix;
    return supabase
      .from("afiliados")
      .select(`${AFILIADO_SELECT_BASE_LEGACY}, ${AFILIADO_SELECT_PERFIL}`)
      .eq("codigo", ref)
      .maybeSingle();
  }
  return withRede;
}

/** Fallback profile key when migration not applied yet. */
const PROFILE_STORE_PREFIX = "__afiliado_profile__:";

/** Deterministic soft code from user id so it stays stable across sessions. */
function softCodigoFromUserId(userId: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  let suffix = "";
  let n = hash || 1;
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length) || hash + i + 1;
  }
  return `PARCEIRO-${suffix}`;
}

export async function resolveIndicadorPorCodigo(codigo: string): Promise<{
  user_id: string;
  codigo: string;
  id: string;
  email: string;
  documento: string;
} | null> {
  const ref = normalizeAfiliadoCodigo(codigo);
  if (!ref) return null;
  const { data, error } = await selectAfiliadoByCodigo(ref);
  if (error || !data) return null;
  const mapped = mapAfiliadoRow(data as Record<string, unknown>);
  const pixDoc =
    mapped.pix_documento ||
    (mapped.pix_tipo === "cpf" ||
    String(mapped.pix_chave || "").replace(/\D+/g, "").length === 14
      ? String(mapped.pix_chave || "").replace(/\D+/g, "")
      : "");
  return {
    id: mapped.id,
    user_id: mapped.user_id,
    codigo: mapped.codigo,
    email: String(mapped.email || "").trim().toLowerCase(),
    documento: pixDoc,
  };
}

export async function isSelfReferralAttribution(opts: {
  codigo: string;
  userId?: string | null;
  email?: string | null;
  documento?: string | null;
}): Promise<boolean> {
  const { identitiesMatch } = await import("@/lib/security/partnerGuard");
  const indicador = await resolveIndicadorPorCodigo(opts.codigo);
  if (!indicador) return false;
  return identitiesMatch(
    {
      userId: indicador.user_id,
      email: indicador.email,
      documento: indicador.documento,
    },
    {
      userId: opts.userId,
      email: opts.email,
      documento: opts.documento,
    },
  );
}

export async function safeAffiliateRefForBuyer(opts: {
  codigo: string;
  userId?: string | null;
  email?: string | null;
  documento?: string | null;
}): Promise<string> {
  const codigo = normalizeAfiliadoCodigo(opts.codigo);
  if (!codigo) return "";
  if (await isSelfReferralAttribution({ ...opts, codigo })) return "";
  return codigo;
}

/**
 * Link indicado_por_* once (never overwrite). Blocks self-referral.
 * Safe when migration columns are missing (no-op + warning).
 */
export async function vincularIndicacaoParceiro(opts: {
  userId: string;
  codigoProprio: string;
  conviteCodigo: string;
}): Promise<{ linked: boolean; warning?: string }> {
  const convite = normalizeAfiliadoCodigo(opts.conviteCodigo);
  const proprio = normalizeAfiliadoCodigo(opts.codigoProprio);
  if (!convite) return { linked: false };
  if (convite === proprio) {
    return { linked: false, warning: "Auto-indicação bloqueada." };
  }

  const indicador = await resolveIndicadorPorCodigo(convite);
  if (!indicador) {
    return { linked: false, warning: "Código de convite inválido." };
  }
  if (indicador.user_id === opts.userId) {
    return { linked: false, warning: "Auto-indicação bloqueada." };
  }

  const supabase = getSupabaseAdmin();
  const { data: current, error: readErr } = await selectAfiliadoByUserId(
    opts.userId,
  );
  if (!readErr && current) {
    const mappedSelf = mapAfiliadoRow(current as Record<string, unknown>);
    const { identitiesMatch } = await import("@/lib/security/partnerGuard");
    if (
      identitiesMatch(
        {
          userId: indicador.user_id,
          email: indicador.email,
          documento: indicador.documento,
        },
        {
          userId: opts.userId,
          email: mappedSelf.email,
          documento:
            mappedSelf.pix_documento ||
            (mappedSelf.pix_tipo === "cpf" ||
            String(mappedSelf.pix_chave || "").replace(/\D+/g, "").length === 14
              ? mappedSelf.pix_chave
              : ""),
        },
      )
    ) {
      return { linked: false, warning: "Auto-indicação bloqueada." };
    }
  }
  if (readErr || !current) {
    if (readErr && isMissingRelation(readErr)) {
      return {
        linked: false,
        warning:
          "Aplique supabase/migrations/20260322_afiliados.sql e 20260325_indicacao_parceiros.sql.",
      };
    }
    return { linked: false };
  }

  const currentMapped = mapAfiliadoRow(current as Record<string, unknown>);
  const jaTem =
    currentMapped.referred_by ||
    currentMapped.indicado_por_codigo ||
    currentMapped.indicado_por_user_id ||
    "";
  if (jaTem) return { linked: false };

  const patch: Record<string, unknown> = {
    indicado_por_codigo: indicador.codigo,
    indicado_por_user_id: indicador.user_id,
    referred_by: indicador.codigo,
    updated_at: new Date().toISOString(),
  };

  let { error: upErr } = await supabase
    .from("afiliados")
    .update(patch)
    .eq("user_id", opts.userId);

  if (upErr && isMissingColumn(upErr, "referred_by")) {
    delete patch.referred_by;
    const retry = await supabase
      .from("afiliados")
      .update(patch)
      .eq("user_id", opts.userId);
    upErr = retry.error;
  }

  if (upErr) {
    if (
      isMissingColumn(upErr, "indicado_por_codigo") ||
      isMissingColumn(upErr, "indicado_por_user_id")
    ) {
      return {
        linked: false,
        warning:
          "Aplique supabase/migrations/20260325_indicacao_parceiros.sql e 20260409_sub_affiliate_referral_10pct.sql para vincular convites.",
      };
    }
    return { linked: false, warning: upErr.message };
  }
  return { linked: true };
}

export async function ensureAfiliadoForUser(opts: {
  userId: string;
  email?: string;
  nome?: string;
  whatsapp?: string;
  /** Partner invite code from cookie/localStorage convite_parceiro */
  conviteCodigo?: string;
}): Promise<{
  afiliado: AfiliadoRecord;
  tableReady: boolean;
  warning?: string;
  indicacaoLinked?: boolean;
}> {
  const supabase = getSupabaseAdmin();
  const email = String(opts.email || "")
    .trim()
    .toLowerCase();
  const nome = String(opts.nome || "").trim();
  const whatsapp = String(opts.whatsapp || "").trim();
  const conviteCodigo = normalizeAfiliadoCodigo(opts.conviteCodigo || "");

  const { data: existing, error } = await selectAfiliadoByUserId(opts.userId);

  if (!error && existing) {
    // Best-effort: keep email fresh; nome/whatsapp live in auth user_metadata.
    if (email && String(existing.email || "").toLowerCase() !== email) {
      void supabase
        .from("afiliados")
        .update({ email, updated_at: new Date().toISOString() })
        .eq("user_id", opts.userId);
    }

    let afiliado = mapAfiliadoRow(
      existing as Record<string, unknown>,
      email,
    );
    let warning: string | undefined;
    let indicacaoLinked = false;

    if (conviteCodigo && !afiliado.indicado_por_codigo) {
      const link = await vincularIndicacaoParceiro({
        userId: opts.userId,
        codigoProprio: afiliado.codigo,
        conviteCodigo,
      });
      indicacaoLinked = link.linked;
      warning = link.warning;
      if (link.linked) {
        const refreshed = await selectAfiliadoByUserId(opts.userId);
        if (refreshed.data) {
          afiliado = mapAfiliadoRow(
            refreshed.data as Record<string, unknown>,
            email,
          );
        }
      }
    }

    return {
      afiliado,
      tableReady: true,
      warning,
      indicacaoLinked,
    };
  }

  if (error && isMissingRelation(error)) {
    void nome;
    void whatsapp;
    const soft: AfiliadoRecord = {
      id: `${PROFILE_STORE_PREFIX}${opts.userId}`,
      user_id: opts.userId,
      codigo: softCodigoFromUserId(opts.userId),
      email,
      pix_tipo: "",
      pix_chave: "",
    };
    return {
      afiliado: soft,
      tableReady: false,
      warning:
        "Tabela public.afiliados ainda não existe. Aplique supabase/migrations/20260322_afiliados.sql. Código soft estável gerado — sites com ?ref= rastreiam via conteudo_json.",
    };
  }

  if (error && !isMissingRelation(error)) {
    throw new Error(error.message || "Falha ao ler afiliado.");
  }

  let indicador: { user_id: string; codigo: string } | null = null;
  if (conviteCodigo) {
    const found = await resolveIndicadorPorCodigo(conviteCodigo);
    if (found && found.user_id !== opts.userId) {
      const { identitiesMatch } = await import("@/lib/security/partnerGuard");
      const self = identitiesMatch(
        {
          userId: found.user_id,
          email: found.email,
          documento: found.documento,
        },
        { userId: opts.userId, email, documento: "" },
      );
      if (!self) indicador = found;
    }
  }

  // Create with unique code (retry on collision).
  for (let attempt = 0; attempt < 6; attempt++) {
    const codigo = gerarCodigoAfiliado();
    if (indicador && indicador.codigo === codigo) continue;

    const insertPayload: Record<string, unknown> = {
      user_id: opts.userId,
      codigo,
      email,
      pix_tipo: "",
      pix_chave: "",
    };
    if (indicador) {
      insertPayload.indicado_por_codigo = indicador.codigo;
      insertPayload.indicado_por_user_id = indicador.user_id;
      insertPayload.referred_by = indicador.codigo;
    }

    let created: Record<string, unknown> | null = null;
    let insertErr: { message?: string; code?: string } | null = null;

    {
      const res = await supabase
        .from("afiliados")
        .insert(insertPayload)
        .select(AFILIADO_SELECT_SAFE)
        .single();
      created = (res.data as Record<string, unknown> | null) || null;
      insertErr = res.error;
      if (insertErr) {
        const existing = await selectAfiliadoByUserId(opts.userId);
        if (existing.data) {
          created = existing.data as Record<string, unknown>;
          insertErr = null;
        }
      }
    }

    if (insertErr && isMissingColumn(insertErr, "referred_by") && indicador) {
      const withoutReferred = { ...insertPayload };
      delete withoutReferred.referred_by;
      const res = await supabase
        .from("afiliados")
        .insert(withoutReferred)
        .select(AFILIADO_SELECT_SAFE)
        .single();
      created = (res.data as Record<string, unknown> | null) || null;
      insertErr = res.error;
    }

    if (
      insertErr &&
      (isMissingColumn(insertErr, "indicado_por_codigo") ||
        isMissingColumn(insertErr, "ganhos_rede") ||
        isMissingColumn(insertErr, "extrato_rede") ||
        isMissingColumn(insertErr, "referred_by"))
    ) {
      const basePayload = {
        user_id: opts.userId,
        codigo,
        email,
        pix_tipo: "",
        pix_chave: "",
      };
      const res = await supabase
        .from("afiliados")
        .insert(basePayload)
        .select(AFILIADO_SELECT_SAFE)
        .single();
      created = (res.data as Record<string, unknown> | null) || null;
      insertErr = res.error;
      if (insertErr) {
        const existing = await selectAfiliadoByUserId(opts.userId);
        if (existing.data) {
          created = existing.data as Record<string, unknown>;
          insertErr = null;
        }
      }
    }

    if (!insertErr && created) {
      return {
        afiliado: mapAfiliadoRow(created, email),
        tableReady: true,
        indicacaoLinked: Boolean(indicador),
        warning:
          conviteCodigo && !indicador
            ? "Convite ignorado (código inválido ou auto-indicação)."
            : undefined,
      };
    }

    if (insertErr && isMissingRelation(insertErr)) {
      return {
        afiliado: {
          id: `${PROFILE_STORE_PREFIX}${opts.userId}`,
          user_id: opts.userId,
          codigo: softCodigoFromUserId(opts.userId),
          email,
          pix_tipo: "",
          pix_chave: "",
        },
        tableReady: false,
        warning:
          "Tabela public.afiliados ainda não existe. Aplique supabase/migrations/20260322_afiliados.sql.",
      };
    }

    const msg = String(insertErr?.message || "").toLowerCase();
    if (msg.includes("duplicate") || msg.includes("unique")) continue;
    throw new Error(insertErr?.message || "Falha ao criar afiliado.");
  }

  throw new Error("Não foi possível gerar um código exclusivo. Tente de novo.");
}

const PIX_IDENTITY_META = "pix_saque_identidade";

type PixWalletMeta = {
  titular: string;
  documento: string;
  tipo: PixTipo | "";
  chave: string;
};

async function readPixWalletMeta(userId: string): Promise<PixWalletMeta> {
  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase.auth.admin.getUserById(userId);
    const meta = (data.user?.user_metadata || {}) as Record<string, unknown>;
    const raw = (meta[PIX_IDENTITY_META] || {}) as Record<string, unknown>;
    return {
      titular: String(raw.titular || meta.pix_titular || "").trim(),
      documento: String(raw.documento || meta.pix_documento || "").replace(
        /\D+/g,
        "",
      ),
      tipo: parsePixTipo(raw.tipo || raw.pix_tipo || meta.pix_tipo),
      chave: String(raw.chave || raw.pix_chave || meta.pix_chave || "").trim(),
    };
  } catch {
    return { titular: "", documento: "", tipo: "", chave: "" };
  }
}

async function writePixWalletMeta(
  userId: string,
  patch: Partial<PixWalletMeta>,
) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data.user) return;
  const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
  const prev = await readPixWalletMeta(userId);
  const next: PixWalletMeta = {
    titular:
      patch.titular !== undefined
        ? String(patch.titular || "").trim()
        : prev.titular,
    documento:
      patch.documento !== undefined
        ? String(patch.documento || "").replace(/\D+/g, "")
        : prev.documento,
    tipo: patch.tipo !== undefined ? parsePixTipo(patch.tipo) : prev.tipo,
    chave:
      patch.chave !== undefined ? String(patch.chave || "").trim() : prev.chave,
  };
  await supabase.auth.admin.updateUserById(userId, {
    user_metadata: {
      ...meta,
      [PIX_IDENTITY_META]: next,
    },
  });
}

export async function loadAfiliadoPixIdentity(afiliado: AfiliadoRecord): Promise<{
  titular: string;
  documento: string;
}> {
  const wallet = await loadAfiliadoPixWallet(afiliado);
  return { titular: wallet.pix_titular, documento: wallet.pix_documento };
}

export async function loadAfiliadoPixWallet(afiliado: AfiliadoRecord): Promise<{
  pix_tipo: PixTipo | "";
  pix_chave: string;
  pix_titular: string;
  pix_documento: string;
}> {
  const meta = await readPixWalletMeta(afiliado.user_id);
  return {
    pix_tipo: parsePixTipo(afiliado.pix_tipo) || meta.tipo,
    pix_chave: String(afiliado.pix_chave || meta.chave || "").trim(),
    pix_titular: String(
      afiliado.pix_titular || meta.titular || afiliado.nome || "",
    ).trim(),
    pix_documento: String(
      afiliado.pix_documento || meta.documento || "",
    ).replace(/\D+/g, ""),
  };
}

export async function mergeAfiliadoPixWallet(
  afiliado: AfiliadoRecord,
): Promise<AfiliadoRecord> {
  const wallet = await loadAfiliadoPixWallet(afiliado);
  return { ...afiliado, ...wallet };
}

export async function updateAfiliadoPix(opts: {
  userId: string;
  pixTipo: PixTipo;
  pixChave: string;
  pixTitular?: string;
  pixDocumento?: string;
}): Promise<AfiliadoRecord> {
  const supabase = getSupabaseAdmin();
  const titular = String(opts.pixTitular || "").trim();
  const documento = String(opts.pixDocumento || "").replace(/\D+/g, "");
  const patch: Record<string, unknown> = {
    pix_tipo: opts.pixTipo,
    pix_chave: opts.pixChave.trim(),
    updated_at: new Date().toISOString(),
  };
  if (titular) patch.pix_titular = titular;
  if (documento) patch.pix_documento = documento;

  let { data, error } = await supabase
    .from("afiliados")
    .update(patch)
    .eq("user_id", opts.userId)
    .select(AFILIADO_SELECT_BASE)
    .single();

  if (error && isPixIdentityColumnMissing(error)) {
    const retry = await supabase
      .from("afiliados")
      .update({
        pix_tipo: opts.pixTipo,
        pix_chave: opts.pixChave.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", opts.userId)
      .select(AFILIADO_SELECT_BASE_LEGACY)
      .single();
    data = retry.data as typeof data;
    error = retry.error;
  }

  if (error || !data) {
    if (isMissingRelation(error)) {
      throw new Error("Não foi possível salvar a chave Pix agora.");
    }
    throw new Error(error?.message || "Falha ao salvar chave Pix.");
  }

  await writePixWalletMeta(opts.userId, {
    tipo: opts.pixTipo,
    chave: opts.pixChave.trim(),
    ...(titular ? { titular } : {}),
    ...(documento ? { documento } : {}),
  });

  const mapped = mapAfiliadoRow(data as Record<string, unknown>);
  return mergeAfiliadoPixWallet(mapped);
}

export type AfiliadoPerfilUpdate = {
  nome?: string;
  sobrenome?: string;
  avatar_url?: string;
  bio_curta?: string;
  cidade_estado?: string;
  whatsapp?: string;
  pix_tipo?: PixTipo | "";
  pix_chave?: string;
  pix_titular?: string;
  pix_documento?: string;
};

export async function updateAfiliadoPerfil(opts: {
  userId: string;
  patch: AfiliadoPerfilUpdate;
}): Promise<AfiliadoRecord> {
  const supabase = getSupabaseAdmin();
  const patch = opts.patch;
  const update: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.nome !== undefined) {
    update.nome = String(patch.nome || "").trim().slice(0, 80);
  }
  if (patch.sobrenome !== undefined) {
    update.sobrenome = String(patch.sobrenome || "").trim().slice(0, 80);
  }
  if (patch.avatar_url !== undefined) {
    update.avatar_url = String(patch.avatar_url || "").trim().slice(0, 2_000_000);
  }
  if (patch.bio_curta !== undefined) {
    update.bio_curta = String(patch.bio_curta || "").trim().slice(0, 280);
  }
  if (patch.cidade_estado !== undefined) {
    update.cidade_estado = String(patch.cidade_estado || "").trim().slice(0, 120);
  }
  if (patch.whatsapp !== undefined) {
    update.whatsapp = String(patch.whatsapp || "").trim().slice(0, 40);
  }
  if (patch.pix_tipo !== undefined) {
    update.pix_tipo = parsePixTipo(patch.pix_tipo) || "";
  }
  if (patch.pix_chave !== undefined) {
    update.pix_chave = String(patch.pix_chave || "").trim().slice(0, 200);
  }
  if (patch.pix_titular !== undefined) {
    update.pix_titular = String(patch.pix_titular || "").trim().slice(0, 120);
  }
  if (patch.pix_documento !== undefined) {
    update.pix_documento = String(patch.pix_documento || "")
      .replace(/\D+/g, "")
      .slice(0, 14);
  }

  const selects = [
    AFILIADO_SELECT_REDE,
    AFILIADO_SELECT_FULL,
    `${AFILIADO_SELECT_BASE_LEGACY}, ${AFILIADO_SELECT_PERFIL}`,
    AFILIADO_SELECT_BASE_LEGACY,
  ];

  let lastError: { message?: string; code?: string } | null = null;
  for (const select of selects) {
    const attemptUpdate = { ...update };
    if (!select.includes("pix_titular")) {
      delete attemptUpdate.pix_titular;
      delete attemptUpdate.pix_documento;
    }
    const { data, error } = await supabase
      .from("afiliados")
      .update(attemptUpdate)
      .eq("user_id", opts.userId)
      .select(select)
      .single();
    if (!error && data) {
      const mapped = mapAfiliadoRow(data as unknown as Record<string, unknown>);
      if (
        patch.pix_tipo !== undefined ||
        patch.pix_chave !== undefined ||
        patch.pix_titular !== undefined ||
        patch.pix_documento !== undefined
      ) {
        await writePixWalletMeta(opts.userId, {
          ...(patch.pix_tipo !== undefined
            ? { tipo: parsePixTipo(patch.pix_tipo) || mapped.pix_tipo }
            : {}),
          ...(patch.pix_chave !== undefined
            ? { chave: String(patch.pix_chave || mapped.pix_chave || "").trim() }
            : {}),
          ...(patch.pix_titular !== undefined
            ? {
                titular: String(
                  patch.pix_titular || mapped.pix_titular || mapped.nome || "",
                ).trim(),
              }
            : {}),
          ...(patch.pix_documento !== undefined
            ? {
                documento: String(
                  patch.pix_documento || mapped.pix_documento || "",
                ).replace(/\D+/g, ""),
              }
            : {}),
        });
      }
      return mergeAfiliadoPixWallet(mapped);
    }
    lastError = error;
    if (isMissingRelation(error)) {
      throw new Error("Não foi possível salvar o perfil agora.");
    }
  }

  throw new Error(lastError?.message || "Falha ao salvar perfil.");
}

export type ChatPerfilEnrichment = {
  user_id: string;
  codigo: string;
  nome: string;
  sobrenome: string;
  avatar_url: string;
  nivel_vip: number;
  vendas_ativadas: number;
};

/** Batch-enrich chat authors with live profile + activated sales. */
export async function enrichChatAutores(
  userIds: string[],
): Promise<Map<string, ChatPerfilEnrichment>> {
  const out = new Map<string, ChatPerfilEnrichment>();
  const ids = [...new Set(userIds.map((id) => String(id || "").trim()).filter(Boolean))];
  if (ids.length === 0) return out;

  const supabase = getSupabaseAdmin();
  let rows: Record<string, unknown>[] = [];

  const withPerfil = await supabase
    .from("afiliados")
    .select(
      "user_id, codigo, email, nome, sobrenome, avatar_url",
    )
    .in("user_id", ids)
    .limit(100);

  if (
    withPerfil.error &&
    (isMissingColumn(withPerfil.error, "nome") ||
      isMissingColumn(withPerfil.error, "avatar_url"))
  ) {
    const base = await supabase
      .from("afiliados")
      .select("user_id, codigo, email")
      .in("user_id", ids)
      .limit(100);
    rows = (base.data || []) as Record<string, unknown>[];
  } else if (!withPerfil.error && Array.isArray(withPerfil.data)) {
    rows = withPerfil.data as Record<string, unknown>[];
  }

  for (const row of rows) {
    const user_id = String(row.user_id || "");
    const codigo = normalizeAfiliadoCodigo(row.codigo);
    if (!user_id || !codigo) continue;
    let vendas_ativadas = 0;
    try {
      vendas_ativadas = await countVendasAtivadasDoCodigo(codigo);
    } catch {
      vendas_ativadas = 0;
    }
    const vip = resolveVipNivel(vendas_ativadas);
    const nome = String(row.nome || "").trim();
    const sobrenome = String(row.sobrenome || "").trim();
    out.set(user_id, {
      user_id,
      codigo,
      nome,
      sobrenome,
      avatar_url: String(row.avatar_url || "").trim(),
      nivel_vip: vip.id,
      vendas_ativadas,
    });
  }

  return out;
}

/** Credit R$15 network bonus to the seller's indicator (1 level). Idempotent per site. */
export async function creditBonusIndicacaoParceiro(opts: {
  siteId: string;
  vendedorCodigo: string;
}): Promise<{
  credited: boolean;
  valor_centavos?: number;
  indicador_codigo?: string;
  reason?: string;
}> {
  const siteId = String(opts.siteId || "").trim();
  const vendedorCodigo = normalizeAfiliadoCodigo(opts.vendedorCodigo);
  if (!siteId || !vendedorCodigo) {
    return { credited: false, reason: "site_ou_vendedor_ausente" };
  }

  const { data: vendedor, error: vendErr } = await selectAfiliadoByCodigo(
    vendedorCodigo,
  );
  if (vendErr || !vendedor) {
    return { credited: false, reason: "vendedor_nao_encontrado" };
  }

  const vendedorMapped = mapAfiliadoRow(vendedor as Record<string, unknown>);
  const indicadorCodigo = normalizeAfiliadoCodigo(
    vendedorMapped.indicado_por_codigo || "",
  );
  const indicadorUserId = String(vendedorMapped.indicado_por_user_id || "");
  if (!indicadorCodigo && !indicadorUserId) {
    return { credited: false, reason: "vendedor_sem_indicador" };
  }

  // Self-referral guard (should never happen if signup blocked it).
  if (
    indicadorUserId === vendedorMapped.user_id ||
    indicadorCodigo === vendedorMapped.codigo
  ) {
    return { credited: false, reason: "auto_indicacao" };
  }

  let indicadorRow: Record<string, unknown> | null = null;
  if (indicadorUserId) {
    const byUser = await selectAfiliadoByUserId(indicadorUserId);
    indicadorRow = (byUser.data as Record<string, unknown> | null) || null;
  }
  if (!indicadorRow && indicadorCodigo) {
    const byCodigo = await selectAfiliadoByCodigo(indicadorCodigo);
    indicadorRow = (byCodigo.data as Record<string, unknown> | null) || null;
  }
  if (!indicadorRow) {
    return { credited: false, reason: "indicador_nao_encontrado" };
  }

  const indicador = mapAfiliadoRow(indicadorRow);
  const extrato = [...(indicador.extrato_rede || [])];
  if (extrato.some((e) => e.site_id === siteId && e.tipo === "bonus_indicacao")) {
    return {
      credited: false,
      reason: "ja_creditado",
      indicador_codigo: indicador.codigo,
      valor_centavos: BONUS_INDICACAO_CENTAVOS,
    };
  }

  const valor = BONUS_INDICACAO_CENTAVOS;
  const entry: ExtratoRedeEntry = {
    tipo: "bonus_indicacao",
    descricao: `Bônus de Indicação (${BONUS_INDICACAO_PCT}%) — venda de ${vendedorMapped.codigo}`,
    valor_centavos: valor,
    site_id: siteId,
    indicado_codigo: vendedorMapped.codigo,
    indicado_user_id: vendedorMapped.user_id,
    created_at: new Date().toISOString(),
  };
  const nextExtrato = [entry, ...extrato].slice(0, 200);
  const nextGanhos = (indicador.ganhos_rede || 0) + valor;

  const supabase = getSupabaseAdmin();
  const { error: upErr } = await supabase
    .from("afiliados")
    .update({
      ganhos_rede: nextGanhos,
      extrato_rede: nextExtrato,
      updated_at: new Date().toISOString(),
    })
    .eq("id", indicador.id);

  if (upErr) {
    if (
      isMissingColumn(upErr, "ganhos_rede") ||
      isMissingColumn(upErr, "extrato_rede")
    ) {
      return {
        credited: false,
        reason: "migration_pendente",
        indicador_codigo: indicador.codigo,
      };
    }
    return {
      credited: false,
      reason: upErr.message || "falha_update",
      indicador_codigo: indicador.codigo,
    };
  }

  return {
    credited: true,
    valor_centavos: valor,
    indicador_codigo: indicador.codigo,
  };
}

export async function listConvidadosDoAfiliado(opts: {
  userId: string;
  codigo: string;
}): Promise<{
  convidados: AfiliadoConvidadoRow[];
  ganhosRedeCentavos: number;
  vendasRede: number;
  extrato: ExtratoRedeEntry[];
}> {
  const supabase = getSupabaseAdmin();
  const codigo = normalizeAfiliadoCodigo(opts.codigo);
  const empty = {
    convidados: [] as AfiliadoConvidadoRow[],
    ganhosRedeCentavos: 0,
    vendasRede: 0,
    extrato: [] as ExtratoRedeEntry[],
  };

  const self = await selectAfiliadoByUserId(opts.userId);
  if (self.error || !self.data) {
    if (self.error && isMissingRelation(self.error)) return empty;
    if (
      self.error &&
      (isMissingColumn(self.error, "indicado_por_codigo") ||
        isMissingColumn(self.error, "ganhos_rede"))
    ) {
      return empty;
    }
    return empty;
  }

  const selfMapped = mapAfiliadoRow(self.data as Record<string, unknown>);
  const ganhosRedeCentavos = selfMapped.ganhos_rede || 0;
  const extrato = selfMapped.extrato_rede || [];

  let rows: Record<string, unknown>[] = [];
  const selectConvidadosFull =
    "id, user_id, codigo, email, indicado_por_codigo, indicado_por_user_id, referred_by, created_at";
  const selectConvidadosLegacy =
    "id, user_id, codigo, email, indicado_por_codigo, indicado_por_user_id, created_at";
  let selectConvidados = selectConvidadosFull;
  let byUser = await supabase
    .from("afiliados")
    .select(selectConvidados)
    .eq("indicado_por_user_id", opts.userId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (byUser.error && isMissingColumn(byUser.error, "referred_by")) {
    selectConvidados = selectConvidadosLegacy;
    byUser = await supabase
      .from("afiliados")
      .select(selectConvidados)
      .eq("indicado_por_user_id", opts.userId)
      .order("created_at", { ascending: false })
      .limit(100);
  }

  if (
    byUser.error &&
    (isMissingColumn(byUser.error, "indicado_por_user_id") ||
      isMissingRelation(byUser.error))
  ) {
    return { convidados: [], ganhosRedeCentavos, vendasRede: 0, extrato };
  }

  if (!byUser.error && Array.isArray(byUser.data)) {
    rows = byUser.data as unknown as Record<string, unknown>[];
  }

  const mergeRows = (extra: Record<string, unknown>[]) => {
    const seen = new Set(rows.map((r) => String(r.user_id)));
    for (const row of extra) {
      const uid = String(row.user_id);
      if (!seen.has(uid)) {
        seen.add(uid);
        rows.push(row);
      }
    }
  };

  if (codigo) {
    const byCodigo = await supabase
      .from("afiliados")
      .select(selectConvidados)
      .eq("indicado_por_codigo", codigo)
      .order("created_at", { ascending: false })
      .limit(100);
    if (!byCodigo.error && Array.isArray(byCodigo.data)) {
      mergeRows(byCodigo.data as unknown as Record<string, unknown>[]);
    }

    if (selectConvidados === selectConvidadosFull) {
      const byReferred = await supabase
        .from("afiliados")
        .select(selectConvidados)
        .eq("referred_by", codigo)
        .order("created_at", { ascending: false })
        .limit(100);
      if (!byReferred.error && Array.isArray(byReferred.data)) {
        mergeRows(byReferred.data as unknown as Record<string, unknown>[]);
      }
    }
  }

  const convidados: AfiliadoConvidadoRow[] = [];
  let vendasRede = 0;
  for (const row of rows) {
    const cod = normalizeAfiliadoCodigo(row.codigo);
    const clientes = await listClientesDoAfiliado(cod);
    const vendas = clientes.filter((c) => c.status_pagamento === "ativo").length;
    vendasRede += vendas;
    convidados.push({
      codigo: cod,
      label: mascararParceiroLabel(row.email || cod),
      created_label: row.created_at
        ? new Date(String(row.created_at)).toLocaleDateString("pt-BR")
        : "—",
      vendas_ativadas: vendas,
    });
  }

  convidados.sort((a, b) => b.vendas_ativadas - a.vendas_ativadas);

  return { convidados, ganhosRedeCentavos, vendasRede, extrato };
}

export async function listClientesDoAfiliado(
  codigo: string,
): Promise<AfiliadoClienteRow[]> {
  const ref = normalizeAfiliadoCodigo(codigo);
  if (!ref) return [];

  const supabase = getSupabaseAdmin();
  // Prefer filtering in DB when PostgREST JSON operators work; fallback to scan.
  let rows: SiteRow[] = [];

  const filtered = await supabase
    .from("sites")
    .select("id, nome_empresa, dominio, status_pagamento, conteudo_json, created_at")
    .filter("conteudo_json->>afiliado_ref", "eq", ref)
    .order("created_at", { ascending: false })
    .limit(200);

  if (!filtered.error && Array.isArray(filtered.data)) {
    rows = filtered.data as SiteRow[];
  } else {
    const all = await supabase
      .from("sites")
      .select("id, nome_empresa, dominio, status_pagamento, conteudo_json, created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (all.error) {
      throw new Error(all.error.message || "Falha ao listar sites do afiliado.");
    }
    rows = ((all.data || []) as SiteRow[]).filter((row) => {
      const c = withContentDefaults(row.conteudo_json, {});
      return normalizeAfiliadoCodigo(c.afiliado_ref) === ref;
    });
  }

  return rows
    .filter((row) => !isStatusPrevia(row.status_pagamento))
    .map((row) => {
      const c = withContentDefaults(row.conteudo_json, {});
      const status = String(row.status_pagamento || "pendente");
      const storedStatus = parseComissaoStatus(c.comissao_status);
      const createdAt = row.created_at ? new Date(String(row.created_at)) : null;
      const implicitHold =
        createdAt && !Number.isNaN(createdAt.getTime())
          ? availableAtFromCreatedAt(createdAt, COMISSAO_GARANTIA_DIAS).toISOString()
          : "";
      const disponivelEm =
        String(c.comissao_disponivel_em || "").trim() ||
        (storedStatus === "liberado" ||
        storedStatus === "pendente" ||
        storedStatus === "em_liberacao"
          ? implicitHold
          : "");
      const emHold = comissaoEstaEmLiberacao({
        status: storedStatus,
        disponivelEm,
      });
      const comissao_status = emHold ? "em_liberacao" : storedStatus;
      return {
        id: String(row.id),
        nome_empresa: String(row.nome_empresa || "Cliente"),
        dominio: String(row.dominio || ""),
        status_pagamento: status,
        comissao_status,
        comissao_centavos: (() => {
          const raw = Number(c.comissao_afiliado_centavos);
          // Explicit 0 (e.g. paid floor R$50 → setup profit 0) must not
          // fall back to the legacy R$150 VIP implant commission.
          if (Number.isFinite(raw) && raw >= 0) return Math.round(raw);
          return COMISSAO_AFILIADO_CENTAVOS;
        })(),
        comissao_bruta_centavos: c.comissao_bruta_centavos || undefined,
        comissao_taxa_stripe_centavos:
          c.comissao_taxa_stripe_centavos || undefined,
        comissao_disponivel_em: disponivelEm || undefined,
        created_label: row.created_at
          ? new Date(row.created_at).toLocaleDateString("pt-BR")
          : "—",
      };
    });
}

export async function listSaquesDoAfiliado(
  userId: string,
): Promise<AfiliadoSaqueRecord[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("afiliado_saques")
    .select(
      "id, afiliado_id, user_id, codigo, valor_centavos, pix_tipo, pix_chave, status, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    if (isMissingRelation(error)) return [];
    throw new Error(error.message || "Falha ao listar saques.");
  }

  return (data || []).map((row) => ({
    id: String(row.id),
    afiliado_id: String(row.afiliado_id),
    user_id: String(row.user_id),
    codigo: normalizeAfiliadoCodigo(row.codigo),
    valor_centavos: Number(row.valor_centavos) || 0,
    pix_tipo: parsePixTipo(row.pix_tipo),
    pix_chave: String(row.pix_chave || "").trim(),
    status: (String(row.status || "solicitado") as AfiliadoSaqueRecord["status"]),
    created_at: row.created_at ? String(row.created_at) : undefined,
  }));
}

/** In-flight saque locks per user (prevents double-click / concurrent POSTs). */
const saqueInFlight = new Map<string, Promise<{
  saque: AfiliadoSaqueRecord;
  valor_centavos: number;
  sites_marcados: number;
}>>();

function assertPixChaveSaque(pixTipo: string, pixChave: string): void {
  const tipo = String(pixTipo || "").trim().toLowerCase();
  const chave = String(pixChave || "").trim();
  if (!tipo || !chave) {
    throw new Error(
      "Cadastre e salve sua chave Pix antes de solicitar o saque.",
    );
  }
  if (chave.length < 5 || chave.length > 120) {
    throw new Error("Chave Pix inválida. Revise e salve novamente no perfil.");
  }
  if (tipo === "cpf" || tipo === "cnpj" || tipo === "telefone") {
    const digits = chave.replace(/\D+/g, "");
    if (tipo === "cpf" && digits.length !== 11) {
      throw new Error("Chave Pix CPF inválida (11 dígitos).");
    }
    if (tipo === "cnpj" && digits.length !== 14) {
      throw new Error("Chave Pix CNPJ inválida (14 dígitos).");
    }
    if (tipo === "telefone" && digits.length < 10) {
      throw new Error("Chave Pix telefone inválida.");
    }
  }
  if (tipo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chave)) {
    throw new Error("Chave Pix e-mail inválida.");
  }
}

export async function solicitarSaqueAfiliado(opts: {
  userId: string;
}): Promise<{
  saque: AfiliadoSaqueRecord;
  valor_centavos: number;
  sites_marcados: number;
}> {
  const userId = String(opts.userId || "").trim();
  if (!userId) throw new Error("Usuário inválido para saque.");

  const existing = saqueInFlight.get(userId);
  if (existing) {
    throw new Error(
      "Já existe um saque em processamento. Aguarde a confirmação antes de solicitar outro.",
    );
  }

  const run = (async () => {
  const ensured = await ensureAfiliadoForUser({
    userId,
  });
  const afiliado = await mergeAfiliadoPixWallet(ensured.afiliado);
  const tableReady = ensured.tableReady;
  if (!tableReady) {
    throw new Error(
      "Aplique supabase/migrations/20260322_afiliados.sql para solicitar saques.",
    );
  }
  if (String(afiliado.user_id || "") !== userId) {
    throw new Error("Saque permitido apenas para o dono da conta de parceiro.");
  }
  assertPixChaveSaque(String(afiliado.pix_tipo || ""), String(afiliado.pix_chave || ""));

  const supabase = getSupabaseAdmin();

  const lockCutoff = new Date(Date.now() - 2 * 60_000).toISOString();
  const lockClaim = await supabase
    .from("afiliados")
    .update({ saque_lock_at: new Date().toISOString() })
    .eq("user_id", userId)
    .or(`saque_lock_at.is.null,saque_lock_at.lt.${lockCutoff}`)
    .select("id");
  if (!lockClaim.error && Array.isArray(lockClaim.data) && lockClaim.data.length === 0) {
    throw new Error(
      "Já existe um saque em processamento. Aguarde a confirmação antes de solicitar outro.",
    );
  }

  // Atomic guard: reject if there is already an open withdrawal request.
  const { data: openSaques } = await supabase
    .from("afiliado_saques")
    .select("id, status, created_at")
    .eq("afiliado_id", afiliado.id)
    .in("status", ["solicitado", "pendente", "processando"])
    .order("created_at", { ascending: false })
    .limit(1);
  if (Array.isArray(openSaques) && openSaques.length > 0) {
    throw new Error(
      "Você já possui um saque em andamento. Aguarde o pagamento (até 24h) antes de solicitar outro.",
    );
  }

  const pixIdentity = await loadAfiliadoPixIdentity(afiliado);
  const { pixTitularDocumentoReady } = await import("@/lib/security/partnerGuard");
  const pixReady = pixTitularDocumentoReady({
    pixTipo: afiliado.pix_tipo,
    pixChave: afiliado.pix_chave,
    titular: pixIdentity.titular,
    documento: pixIdentity.documento,
    nome: [afiliado.nome, afiliado.sobrenome].filter(Boolean).join(" "),
  });
  if (!pixReady.ok) {
    throw new Error(pixReady.error || "Titular e CPF/CNPJ da chave Pix são obrigatórios.");
  }

  const clientes = await listClientesDoAfiliado(afiliado.codigo);
  const liberados = clientes.filter(
    (c) =>
      c.status_pagamento === "ativo" && c.comissao_status === "liberado",
  );
  // Only commissions past CDC Art. 49 hold (available_at <= now).
  const recorrentes = await listComissoesRecorrentesDisponiveis(afiliado.codigo);
  const ganhosRede = Math.max(0, Math.round(Number(afiliado.ganhos_rede) || 0));
  if (liberados.length === 0 && recorrentes.length === 0 && ganhosRede <= 0) {
    throw new Error(
      "Não há saldo Pix disponível para saque no momento. Valores em liberação (CDC Art. 49 — 7 dias) ainda não entram no saque.",
    );
  }

  const valorComissoes = liberados.reduce(
    (sum, c) => sum + (c.comissao_centavos || COMISSAO_AFILIADO_CENTAVOS),
    0,
  );
  const valorRecorrente = recorrentes.reduce(
    (sum, c) => sum + (c.valor_centavos || COMISSAO_MENSAL_RECORRENTE_CENTAVOS),
    0,
  );
  const valor = valorComissoes + valorRecorrente + ganhosRede;

  if (valor < MIN_SAQUE_CENTAVOS) {
    throw new Error(
      `Saldo mínimo para saque é R$ 150,00. Você tem ${(valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} disponível (valores em liberação não contam).`,
    );
  }

  const { data: saque, error } = await supabase
    .from("afiliado_saques")
    .insert({
      afiliado_id: afiliado.id,
      user_id: userId,
      codigo: afiliado.codigo,
      valor_centavos: valor,
      pix_tipo: afiliado.pix_tipo,
      pix_chave: afiliado.pix_chave,
      status: "solicitado",
    })
    .select(
      "id, afiliado_id, user_id, codigo, valor_centavos, pix_tipo, pix_chave, status, created_at",
    )
    .single();

  if (error || !saque) {
    const msg = String(error?.message || "").toLowerCase();
    if (msg.includes("duplicate") || msg.includes("unique") || error?.code === "23505") {
      throw new Error(
        "Você já possui um saque em andamento. Aguarde o pagamento (até 24h) antes de solicitar outro.",
      );
    }
    throw new Error(error?.message || "Falha ao registrar solicitação de saque.");
  }

  let sites_marcados = 0;
  for (const cliente of liberados) {
    const { data: site } = await supabase
      .from("sites")
      .select("id, cidade, estilo, conteudo_json")
      .eq("id", cliente.id)
      .maybeSingle();
    if (!site) continue;
    const prev = withContentDefaults(
      site.conteudo_json as Partial<ConteudoSite>,
      { cidade: site.cidade, estilo: site.estilo },
    );
    const next = withContentDefaults(
      { ...prev, comissao_status: "solicitado" },
      { cidade: site.cidade, estilo: site.estilo },
    );
    const { error: upErr } = await supabase
      .from("sites")
      .update({ conteudo_json: next })
      .eq("id", cliente.id);
    if (!upErr) sites_marcados += 1;
  }

  if (recorrentes.length > 0) {
    const ids = recorrentes.map((r) => r.id);
    await supabase
      .from("partner_commissions")
      .update({ status: "solicitado", saque_id: saque.id })
      .in("id", ids)
      .in("status", ["liberado", "pendente_garantia"]);
  }

  if (ganhosRede > 0) {
    const extrato = [...(afiliado.extrato_rede || [])];
    extrato.unshift({
      tipo: "saque_rede",
      descricao: `Saque Pix incluindo rede (${formatBRLFromCentavos(ganhosRede)})`,
      valor_centavos: -ganhosRede,
      created_at: new Date().toISOString(),
    });
    void supabase
      .from("afiliados")
      .update({
        ganhos_rede: 0,
        extrato_rede: extrato.slice(0, 200),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId);
  }

  const pixTipoParsed = parsePixTipo(saque.pix_tipo);
  if (!pixTipoParsed) {
    throw new Error("Chave Pix inválida no registro de saque.");
  }

  const result: {
    saque: AfiliadoSaqueRecord;
    valor_centavos: number;
    sites_marcados: number;
  } = {
    saque: {
      id: String(saque.id),
      afiliado_id: String(saque.afiliado_id),
      user_id: String(saque.user_id),
      codigo: normalizeAfiliadoCodigo(saque.codigo),
      valor_centavos: Number(saque.valor_centavos) || valor,
      pix_tipo: pixTipoParsed,
      pix_chave: String(saque.pix_chave || "").trim(),
      status: "solicitado",
      created_at: saque.created_at ? String(saque.created_at) : undefined,
    },
    valor_centavos: valor,
    sites_marcados,
  };
  return result;
  })();

  saqueInFlight.set(userId, run);
  try {
    return await run;
  } finally {
    saqueInFlight.delete(userId);
    try {
      const supabase = getSupabaseAdmin();
      await supabase
        .from("afiliados")
        .update({ saque_lock_at: null })
        .eq("user_id", userId);
    } catch {
      /* lock column may be absent until migration */
    }
  }
}

export type PartnerCommissionRow = {
  id: string;
  invoice_id: string;
  ref_code: string;
  site_id: string;
  valor_centavos: number;
  status: PartnerCommissionStatus;
  commission_type?: PartnerCommissionType;
  net_affiliate_commission_cents?: number;
  source_ref_code?: string;
  created_at?: string;
  available_at?: string;
  valor_bruto_centavos?: number;
  taxa_stripe_centavos?: number;
};

function mapPartnerCommissionRow(
  row: Record<string, unknown>,
): PartnerCommissionRow {
  const created_at = row.created_at ? String(row.created_at) : undefined;
  const availableRaw = row.available_at
    ? String(row.available_at)
    : created_at
      ? availableAtFromCreatedAt(created_at).toISOString()
      : undefined;
  const netRaw = Number(row.net_affiliate_commission_cents);
  const brutoRaw = Number(row.valor_bruto_centavos);
  const taxaRaw = Number(row.taxa_stripe_centavos);
  return {
    id: String(row.id),
    invoice_id: String(row.invoice_id || ""),
    ref_code: normalizeAfiliadoCodigo(row.ref_code),
    site_id: String(row.site_id || ""),
    valor_centavos:
      Number(row.valor_centavos) || COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
    status: parsePartnerCommissionStatus(row.status),
    commission_type: parsePartnerCommissionType(row.commission_type),
    net_affiliate_commission_cents: Number.isFinite(netRaw)
      ? Math.max(0, Math.round(netRaw))
      : undefined,
    source_ref_code: row.source_ref_code
      ? normalizeAfiliadoCodigo(row.source_ref_code)
      : undefined,
    created_at,
    available_at: availableRaw,
    valor_bruto_centavos:
      Number.isFinite(brutoRaw) && brutoRaw > 0 ? Math.round(brutoRaw) : undefined,
    taxa_stripe_centavos:
      Number.isFinite(taxaRaw) && taxaRaw > 0 ? Math.round(taxaRaw) : undefined,
  };
}

function partnerCommissionSelect(includeAvailableAt: boolean): string {
  const base =
    "id, invoice_id, ref_code, site_id, valor_centavos, status, created_at, commission_type, net_affiliate_commission_cents, source_ref_code";
  return includeAvailableAt ? `${base}, available_at` : base;
}

async function queryPartnerCommissions(
  codigo: string,
  statuses: PartnerCommissionStatus[],
): Promise<PartnerCommissionRow[]> {
  const ref = normalizeAfiliadoCodigo(codigo);
  if (!ref) return [];
  const supabase = getSupabaseAdmin();

  const withAt = await supabase
    .from("partner_commissions")
    .select(partnerCommissionSelect(true))
    .eq("ref_code", ref)
    .in("status", statuses)
    .order("created_at", { ascending: false })
    .limit(500);

  if (!withAt.error && Array.isArray(withAt.data)) {
    return (withAt.data as unknown as Record<string, unknown>[]).map(
      mapPartnerCommissionRow,
    );
  }

  if (withAt.error && isMissingRelation(withAt.error)) return [];

  const missingTypeCols =
    withAt.error &&
    (isMissingColumn(withAt.error, "commission_type") ||
      isMissingColumn(withAt.error, "net_affiliate_commission_cents") ||
      isMissingColumn(withAt.error, "source_ref_code"));

  if (
    withAt.error &&
    !missingTypeCols &&
    !isMissingColumn(withAt.error, "available_at")
  ) {
    throw new Error(
      withAt.error.message || "Falha ao listar comissões recorrentes.",
    );
  }

  // Migration pending: fall back without type cols and/or available_at.
  const legacySelect = missingTypeCols
    ? "id, invoice_id, ref_code, site_id, valor_centavos, status, created_at, available_at"
    : partnerCommissionSelect(false);
  const legacy = await supabase
    .from("partner_commissions")
    .select(legacySelect)
    .eq("ref_code", ref)
    .in(
      "status",
      missingTypeCols || !withAt.error
        ? statuses
        : statuses.filter((s) => s !== "pendente_garantia"),
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (legacy.error) {
    if (
      isMissingRelation(legacy.error) ||
      isMissingColumn(legacy.error, "available_at")
    ) {
      const bare = await supabase
        .from("partner_commissions")
        .select(
          "id, invoice_id, ref_code, site_id, valor_centavos, status, created_at",
        )
        .eq("ref_code", ref)
        .in(
          "status",
          statuses.filter((s) => s !== "pendente_garantia"),
        )
        .order("created_at", { ascending: false })
        .limit(500);
      if (bare.error) {
        if (isMissingRelation(bare.error)) return [];
        throw new Error(
          bare.error.message || "Falha ao listar comissões recorrentes.",
        );
      }
      return ((bare.data || []) as unknown as Record<string, unknown>[]).map(
        mapPartnerCommissionRow,
      );
    }
    throw new Error(
      legacy.error.message || "Falha ao listar comissões recorrentes.",
    );
  }

  return ((legacy.data || []) as unknown as Record<string, unknown>[]).map(
    mapPartnerCommissionRow,
  );
}

/** Promote expired pendente_garantia → liberado (best-effort). */
export async function liberarComissoesGarantiaVencidas(
  codigo: string,
): Promise<number> {
  const ref = normalizeAfiliadoCodigo(codigo);
  if (!ref) return 0;
  const supabase = getSupabaseAdmin();
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("partner_commissions")
    .update({ status: "liberado" })
    .eq("ref_code", ref)
    .eq("status", "pendente_garantia")
    .lte("available_at", nowIso)
    .select("id");

  if (error) {
    if (
      isMissingRelation(error) ||
      isMissingColumn(error, "available_at") ||
      String(error.message || "")
        .toLowerCase()
        .includes("pendente_garantia")
    ) {
      return 0;
    }
    throw new Error(error.message || "Falha ao liberar comissões em garantia.");
  }
  return Array.isArray(data) ? data.length : 0;
}

/**
 * Withdrawable recurring commissions: past available_at and still
 * liberado / pendente_garantia (CDC hold elapsed).
 */
export async function listComissoesRecorrentesDisponiveis(
  codigo: string,
): Promise<PartnerCommissionRow[]> {
  await liberarComissoesGarantiaVencidas(codigo).catch(() => 0);
  const rows = await queryPartnerCommissions(codigo, [
    "liberado",
    "pendente_garantia",
  ]);
  const now = new Date();
  return rows.filter((r) => isComissaoDisponivelParaSaque(r.available_at, now));
}

/** Alias kept for call sites — same as disponíveis (withdrawable). */
export async function listComissoesRecorrentesLiberadas(
  codigo: string,
): Promise<PartnerCommissionRow[]> {
  return listComissoesRecorrentesDisponiveis(codigo);
}

/** Sum of withdrawable recurring commissions. */
export async function sumComissoesRecorrentesLiberadas(
  codigo: string,
): Promise<number> {
  const rows = await listComissoesRecorrentesDisponiveis(codigo);
  return rows.reduce(
    (sum, r) => sum + (r.valor_centavos || COMISSAO_MENSAL_RECORRENTE_CENTAVOS),
    0,
  );
}

/** Recurring commissions still inside the 7-day CDC hold. */
export async function listComissoesRecorrentesEmLiberacao(
  codigo: string,
): Promise<PartnerCommissionRow[]> {
  const rows = await queryPartnerCommissions(codigo, [
    "pendente_garantia",
    "liberado",
  ]);
  const now = new Date();
  return rows.filter((r) => !isComissaoDisponivelParaSaque(r.available_at, now));
}

export async function sumComissoesRecorrentesEmLiberacao(
  codigo: string,
): Promise<number> {
  const rows = await listComissoesRecorrentesEmLiberacao(codigo);
  return rows.reduce(
    (sum, r) => sum + (r.valor_centavos || COMISSAO_MENSAL_RECORRENTE_CENTAVOS),
    0,
  );
}

/** History for wallet badges (âmbar countdown / verde disponível). */
export async function listHistoricoComissoesRecorrentes(
  codigo: string,
): Promise<PartnerCommissionHistoryItem[]> {
  await liberarComissoesGarantiaVencidas(codigo).catch(() => 0);
  const rows = await queryPartnerCommissions(codigo, [
    "pendente_garantia",
    "liberado",
    "solicitado",
    "pago",
  ]);
  const now = new Date();
  return rows.map((r) => {
    const disponivel =
      (r.status === "liberado" || r.status === "pendente_garantia") &&
      isComissaoDisponivelParaSaque(r.available_at, now);
    let badge_tone: PartnerCommissionHistoryItem["badge_tone"] = "slate";
    let badge_label = "—";
    if (r.status === "pago") {
      badge_tone = "slate";
      badge_label = "Pago";
    } else if (r.status === "solicitado") {
      badge_tone = "blue";
      badge_label = "Saque solicitado";
    } else if (disponivel) {
      badge_tone = "emerald";
      badge_label = "Disponível";
    } else {
      badge_tone = "amber";
      badge_label = formatGarantiaCountdown(r.available_at, now);
    }
    return {
      ...r,
      commission_type: r.commission_type || COMMISSION_TYPE_AFFILIATE,
      valor_bruto_centavos: r.valor_bruto_centavos,
      taxa_stripe_centavos: r.taxa_stripe_centavos,
      disponivel,
      badge_label,
      badge_tone,
    };
  });
}

/**
 * Credit fixed R$ 20 recurring commission for a paid monthly invoice.
 * Idempotent on Stripe invoice.id via partner_commissions UNIQUE(invoice_id).
 */
export async function creditComissaoMensalRecorrente(opts: {
  invoiceId: string;
  refCode: string;
  siteId?: string;
  stripeSubscriptionId?: string;
  valorCentavos?: number;
  valorBrutoCentavos?: number;
  taxaStripeCentavos?: number;
}): Promise<{
  credited: boolean;
  duplicate: boolean;
  skipped?: string;
  row?: PartnerCommissionRow;
}> {
  const invoiceId = String(opts.invoiceId || "").trim();
  const refCode = normalizeAfiliadoCodigo(opts.refCode);
  const siteId = String(opts.siteId || "").trim();
  const subId = String(opts.stripeSubscriptionId || "").trim();
  const valor =
    Number(opts.valorCentavos) > 0
      ? Math.round(Number(opts.valorCentavos))
      : COMISSAO_MENSAL_RECORRENTE_CENTAVOS;

  if (!invoiceId) {
    return { credited: false, duplicate: false, skipped: "missing_invoice_id" };
  }
  if (!refCode) {
    return { credited: false, duplicate: false, skipped: "missing_ref_code" };
  }

  const supabase = getSupabaseAdmin();
  const createdAt = new Date();
  const availableAt = availableAtFromCreatedAt(
    createdAt,
    COMISSAO_GARANTIA_DIAS,
  );

  const insertWithHold: Record<string, unknown> = {
    invoice_id: invoiceId,
    ref_code: refCode,
    site_id: siteId,
    stripe_subscription_id: subId,
    valor_centavos: valor,
    status: "pendente_garantia" as const,
    available_at: availableAt.toISOString(),
    created_at: createdAt.toISOString(),
    commission_type: COMMISSION_TYPE_AFFILIATE,
    net_affiliate_commission_cents: valor,
    ...(Number(opts.valorBrutoCentavos) > 0
      ? { valor_bruto_centavos: Math.round(Number(opts.valorBrutoCentavos)) }
      : {}),
    ...(Number(opts.taxaStripeCentavos) > 0
      ? { taxa_stripe_centavos: Math.round(Number(opts.taxaStripeCentavos)) }
      : {}),
  };

  let data: Record<string, unknown> | null = null;
  let error: { message?: string; code?: string } | null = null;

  {
    const res = await supabase
      .from("partner_commissions")
      .insert(insertWithHold)
      .select(partnerCommissionSelect(true))
      .maybeSingle();
    data = (res.data as Record<string, unknown> | null) || null;
    error = res.error;
  }

  if (
    error &&
    (isMissingColumn(error, "valor_bruto_centavos") ||
      isMissingColumn(error, "taxa_stripe_centavos"))
  ) {
    delete insertWithHold.valor_bruto_centavos;
    delete insertWithHold.taxa_stripe_centavos;
    const res = await supabase
      .from("partner_commissions")
      .insert(insertWithHold)
      .select(partnerCommissionSelect(true))
      .maybeSingle();
    data = (res.data as Record<string, unknown> | null) || null;
    error = res.error;
  }

  // Migration pending: drop new columns and retry.
  if (
    error &&
    (isMissingColumn(error, "commission_type") ||
      isMissingColumn(error, "net_affiliate_commission_cents") ||
      isMissingColumn(error, "source_ref_code"))
  ) {
    const {
      commission_type: _ct,
      net_affiliate_commission_cents: _net,
      source_ref_code: _src,
      ...withoutType
    } = insertWithHold;
    const res = await supabase
      .from("partner_commissions")
      .insert(withoutType)
      .select(
        "id, invoice_id, ref_code, site_id, valor_centavos, status, created_at, available_at",
      )
      .maybeSingle();
    data = (res.data as Record<string, unknown> | null) || null;
    error = res.error;
  }

  // Migration pending: fall back to legacy liberado insert (no hold columns).
  if (
    error &&
    (isMissingColumn(error, "available_at") ||
      String(error.message || "")
        .toLowerCase()
        .includes("pendente_garantia"))
  ) {
    const legacy = await supabase
      .from("partner_commissions")
      .insert({
        invoice_id: invoiceId,
        ref_code: refCode,
        site_id: siteId,
        stripe_subscription_id: subId,
        valor_centavos: valor,
        status: "liberado",
      })
      .select(
        "id, invoice_id, ref_code, site_id, valor_centavos, status, created_at",
      )
      .maybeSingle();
    data = (legacy.data as Record<string, unknown> | null) || null;
    error = legacy.error;
  }

  if (error) {
    if (isMissingRelation(error)) {
      return {
        credited: false,
        duplicate: false,
        skipped: "missing_partner_commissions_table",
      };
    }
    const msg = String(error.message || "").toLowerCase();
    const code = String(error.code || "");
    if (
      code === "23505" ||
      msg.includes("duplicate") ||
      msg.includes("unique")
    ) {
      return { credited: false, duplicate: true };
    }
    throw new Error(error.message || "Falha ao creditar comissão recorrente.");
  }

  if (!data) {
    return { credited: false, duplicate: true };
  }

  const row = mapPartnerCommissionRow(data);
  return {
    credited: true,
    duplicate: false,
    row: {
      ...row,
      invoice_id: row.invoice_id || invoiceId,
      ref_code: row.ref_code || refCode,
      site_id: row.site_id || siteId,
      valor_centavos: row.valor_centavos || valor,
      commission_type: COMMISSION_TYPE_AFFILIATE,
      net_affiliate_commission_cents: valor,
    },
  };
}

/**
 * Credit 10% of the sub-affiliate's net commission to their referrer.
 * Only of net_affiliate_commission_cents (never of GMV). 7-day CDC hold.
 * Idempotent via invoice_id = `{sourceInvoiceId}__sub_affiliate_bonus`.
 */
export async function creditSubAffiliateBonus(opts: {
  sourceInvoiceId: string;
  /** Affiliate who earned the net commission (sub-affiliate). */
  sourceRefCode: string;
  netAffiliateCommissionCents: number;
  siteId?: string;
  stripeSubscriptionId?: string;
}): Promise<{
  credited: boolean;
  duplicate: boolean;
  skipped?: string;
  valor_centavos?: number;
  referrer_codigo?: string;
  row?: PartnerCommissionRow;
}> {
  const sourceInvoiceId = String(opts.sourceInvoiceId || "").trim();
  const sourceRefCode = normalizeAfiliadoCodigo(opts.sourceRefCode);
  const net = Math.max(
    0,
    Math.round(Number(opts.netAffiliateCommissionCents) || 0),
  );
  const bonus = subAffiliateBonusCents(net);
  const bonusInvoiceId = subAffiliateBonusInvoiceId(sourceInvoiceId);

  if (!sourceInvoiceId || !bonusInvoiceId) {
    return { credited: false, duplicate: false, skipped: "missing_invoice_id" };
  }
  if (!sourceRefCode) {
    return { credited: false, duplicate: false, skipped: "missing_source_ref" };
  }
  if (net <= 0 || bonus <= 0) {
    return { credited: false, duplicate: false, skipped: "no_net_commission" };
  }

  const { data: sellerRow, error: sellerErr } =
    await selectAfiliadoByCodigo(sourceRefCode);
  if (sellerErr || !sellerRow) {
    return {
      credited: false,
      duplicate: false,
      skipped: "source_affiliate_not_found",
    };
  }

  const seller = mapAfiliadoRow(sellerRow as Record<string, unknown>);
  const referrerCodigo = normalizeAfiliadoCodigo(
    seller.referred_by || seller.indicado_por_codigo || "",
  );
  if (!referrerCodigo) {
    return { credited: false, duplicate: false, skipped: "no_referrer" };
  }
  if (
    referrerCodigo === seller.codigo ||
    String(seller.indicado_por_user_id || "") === seller.user_id
  ) {
    return { credited: false, duplicate: false, skipped: "self_referral" };
  }

  const { data: referrerRow, error: refErr } =
    await selectAfiliadoByCodigo(referrerCodigo);
  if (refErr || !referrerRow) {
    return {
      credited: false,
      duplicate: false,
      skipped: "referrer_not_found",
      referrer_codigo: referrerCodigo,
    };
  }
  const referrer = mapAfiliadoRow(referrerRow as Record<string, unknown>);

  const supabase = getSupabaseAdmin();
  const createdAt = new Date();
  const availableAt = availableAtFromCreatedAt(
    createdAt,
    COMISSAO_GARANTIA_DIAS,
  );
  const siteId = String(opts.siteId || "").trim();
  const subId = String(opts.stripeSubscriptionId || "").trim();

  const insertPayload: Record<string, unknown> = {
    invoice_id: bonusInvoiceId,
    ref_code: referrer.codigo,
    site_id: siteId,
    stripe_subscription_id: subId,
    valor_centavos: bonus,
    status: "pendente_garantia",
    available_at: availableAt.toISOString(),
    created_at: createdAt.toISOString(),
    commission_type: COMMISSION_TYPE_SUB_AFFILIATE_BONUS,
    net_affiliate_commission_cents: net,
    source_ref_code: seller.codigo,
  };

  let data: Record<string, unknown> | null = null;
  let error: { message?: string; code?: string } | null = null;

  {
    const res = await supabase
      .from("partner_commissions")
      .insert(insertPayload)
      .select(partnerCommissionSelect(true))
      .maybeSingle();
    data = (res.data as Record<string, unknown> | null) || null;
    error = res.error;
  }

  if (
    error &&
    (isMissingColumn(error, "commission_type") ||
      isMissingColumn(error, "net_affiliate_commission_cents") ||
      isMissingColumn(error, "source_ref_code"))
  ) {
    return {
      credited: false,
      duplicate: false,
      skipped: "migration_pendente",
      referrer_codigo: referrer.codigo,
      valor_centavos: bonus,
    };
  }

  if (
    error &&
    (isMissingColumn(error, "available_at") ||
      String(error.message || "")
        .toLowerCase()
        .includes("pendente_garantia"))
  ) {
    const legacy = await supabase
      .from("partner_commissions")
      .insert({
        invoice_id: bonusInvoiceId,
        ref_code: referrer.codigo,
        site_id: siteId,
        stripe_subscription_id: subId,
        valor_centavos: bonus,
        status: "liberado",
        commission_type: COMMISSION_TYPE_SUB_AFFILIATE_BONUS,
        net_affiliate_commission_cents: net,
        source_ref_code: seller.codigo,
      })
      .select(partnerCommissionSelect(false))
      .maybeSingle();
    data = (legacy.data as Record<string, unknown> | null) || null;
    error = legacy.error;
  }

  if (error) {
    if (isMissingRelation(error)) {
      return {
        credited: false,
        duplicate: false,
        skipped: "missing_partner_commissions_table",
      };
    }
    const msg = String(error.message || "").toLowerCase();
    const code = String(error.code || "");
    if (
      code === "23505" ||
      msg.includes("duplicate") ||
      msg.includes("unique")
    ) {
      return {
        credited: false,
        duplicate: true,
        referrer_codigo: referrer.codigo,
        valor_centavos: bonus,
      };
    }
    throw new Error(
      error.message || "Falha ao creditar bônus de sub-afiliado.",
    );
  }

  if (!data) {
    return {
      credited: false,
      duplicate: true,
      referrer_codigo: referrer.codigo,
      valor_centavos: bonus,
    };
  }

  const row = mapPartnerCommissionRow(data);
  return {
    credited: true,
    duplicate: false,
    valor_centavos: bonus,
    referrer_codigo: referrer.codigo,
    row: {
      ...row,
      invoice_id: row.invoice_id || bonusInvoiceId,
      ref_code: row.ref_code || referrer.codigo,
      site_id: row.site_id || siteId,
      valor_centavos: row.valor_centavos || bonus,
      commission_type: COMMISSION_TYPE_SUB_AFFILIATE_BONUS,
      net_affiliate_commission_cents: net,
      source_ref_code: seller.codigo,
    },
  };
}

/** Total earned from sub-affiliate bonuses (all non-cancelled statuses). */
export async function sumSubAffiliateBonusCentavos(
  codigo: string,
): Promise<number> {
  const rows = await queryPartnerCommissions(codigo, [
    "pendente_garantia",
    "liberado",
    "solicitado",
    "pago",
  ]);
  return rows
    .filter((r) => r.commission_type === COMMISSION_TYPE_SUB_AFFILIATE_BONUS)
    .reduce((sum, r) => sum + (r.valor_centavos || 0), 0);
}

/** Count activated sales for an affiliate code (for dynamic VIP commission). */
export async function countVendasAtivadasDoCodigo(
  codigo: string,
): Promise<number> {
  const clientes = await listClientesDoAfiliado(codigo);
  return clientes.filter((c) => c.status_pagamento === "ativo").length;
}

export async function loadVipResgates(
  userId: string,
): Promise<{ resgates: VipResgateRecord[]; persisted: boolean }> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("afiliados")
    .select("vip_resgates")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error) || isMissingColumn(error, "vip_resgates")) {
      return { resgates: [], persisted: false };
    }
    throw new Error(error.message || "Falha ao ler resgates de bonificação.");
  }

  return {
    resgates: parseVipResgates(data?.vip_resgates),
    persisted: true,
  };
}

export async function resgatarPremioVip(opts: {
  userId: string;
  nivel: VipNivelId;
}): Promise<{
  resgates: VipResgateRecord[];
  progresso: VipProgresso;
  persisted: boolean;
  warning?: string;
}> {
  const { afiliado, tableReady } = await ensureAfiliadoForUser({
    userId: opts.userId,
  });
  const clientes = await listClientesDoAfiliado(afiliado.codigo);
  const vendasAtivadas = clientes.filter(
    (c) => c.status_pagamento === "ativo",
  ).length;
  const { resgates: atuais, persisted: canPersist } = tableReady
    ? await loadVipResgates(opts.userId)
    : { resgates: [], persisted: false };

  const progressoAntes = buildVipProgresso(vendasAtivadas, atuais);
  if (!progressoAntes.niveisDesbloqueados.includes(opts.nivel)) {
    throw new Error(
      `VIP ${opts.nivel} ainda não foi desbloqueado. Ative mais contas.`,
    );
  }
  if (atuais.some((r) => r.nivel === opts.nivel)) {
    throw new Error(`Prêmio VIP ${opts.nivel} já foi resgatado.`);
  }

  const novo: VipResgateRecord = {
    nivel: opts.nivel,
    resgatado_em: new Date().toISOString(),
    status: "solicitado",
  };
  const next = [...atuais, novo].sort((a, b) => a.nivel - b.nivel);

  if (!tableReady || !canPersist) {
    return {
      resgates: next,
      progresso: buildVipProgresso(vendasAtivadas, next),
      persisted: false,
      warning:
        "Resgate registrado nesta sessão. Aplique supabase/migrations/20260323_afiliados_vip_resgates.sql para persistir no banco.",
    };
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("afiliados")
    .update({
      vip_resgates: next,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", opts.userId);

  if (error) {
    if (isMissingColumn(error, "vip_resgates")) {
      return {
        resgates: next,
        progresso: buildVipProgresso(vendasAtivadas, next),
        persisted: false,
        warning:
          "Coluna vip_resgates ausente. Aplique supabase/migrations/20260323_afiliados_vip_resgates.sql. Resgate ficou só nesta resposta.",
      };
    }
    throw new Error(error.message || "Falha ao salvar resgate de bonificação.");
  }

  return {
    resgates: next,
    progresso: buildVipProgresso(vendasAtivadas, next),
    persisted: true,
  };
}

type RankingAgg = {
  codigo: string;
  sitesVendidos: number;
  faturamentoCentavos: number;
  nome: string;
  cidade: string;
};

/**
 * Premiação Trimestral Top 10 — only real affiliates with real paid sales
 * this calendar quarter. Never invents demo people.
 */
export async function buildRankingTrimestral(opts: {
  youCodigo?: string;
  youVendas?: number;
  youNome?: string;
}): Promise<{
  rows: RankingAfiliadoRow[];
  source: "real";
  periodoLabel: string;
  /** @deprecated use periodoLabel — kept for older clients */
  mesLabel: string;
}> {
  const periodoLabel = labelTrimestreAtual();
  const youCodigo = normalizeAfiliadoCodigo(opts.youCodigo || "");
  const empty = {
    rows: [] as RankingAfiliadoRow[],
    source: "real" as const,
    periodoLabel,
    mesLabel: periodoLabel,
  };

  try {
    const supabase = getSupabaseAdmin();
    const start = startOfCurrentQuarter();

    const { data, error } = await supabase
      .from("sites")
      .select("conteudo_json, status_pagamento, created_at, cidade")
      .eq("status_pagamento", "ativo")
      .gte("created_at", start.toISOString())
      .limit(2000);

    if (error || !Array.isArray(data) || data.length === 0) {
      return empty;
    }

    const map = new Map<string, RankingAgg>();
    for (const row of data) {
      const c = withContentDefaults(
        row.conteudo_json as Partial<ConteudoSite>,
        { cidade: String((row as { cidade?: string }).cidade || "") },
      );
      const codigo = normalizeAfiliadoCodigo(c.afiliado_ref);
      if (!codigo || isRankingDemoCodigo(codigo)) continue;
      const prev = map.get(codigo) || {
        codigo,
        sitesVendidos: 0,
        faturamentoCentavos: 0,
        nome: codigo,
        cidade: String(
          (row as { cidade?: string }).cidade || c.enderecoSugestao || "—",
        ),
      };
      prev.sitesVendidos += 1;
      prev.faturamentoCentavos +=
        c.comissao_afiliado_centavos || COMISSAO_AFILIADO_CENTAVOS;
      if ((row as { cidade?: string }).cidade) {
        prev.cidade = String((row as { cidade?: string }).cidade);
      }
      map.set(codigo, prev);
    }

    // Only real afiliados table rows (no invented names / demo codes).
    // Drop denylisted demo seed codes before the DB join.
    for (const codigo of [...map.keys()]) {
      if (isRankingDemoCodigo(codigo)) map.delete(codigo);
    }
    const codigos = [...map.keys()];
    if (codigos.length === 0) return empty;

    type RankingAfiliadoMeta = {
      codigo: string;
      email?: string | null;
      nome?: string | null;
      sobrenome?: string | null;
      cidade_estado?: string | null;
    };

    let afiliados: RankingAfiliadoMeta[] | null = null;
    {
      const full = await supabase
        .from("afiliados")
        .select("codigo, email, nome, sobrenome, cidade_estado")
        .in("codigo", codigos);
      if (full.error && isProfileOrRedeColumnMissing(full.error)) {
        const basic = await supabase
          .from("afiliados")
          .select("codigo, email")
          .in("codigo", codigos);
        if (basic.error || !Array.isArray(basic.data)) return empty;
        afiliados = basic.data as RankingAfiliadoMeta[];
      } else if (full.error || !Array.isArray(full.data)) {
        return empty;
      } else {
        afiliados = full.data as RankingAfiliadoMeta[];
      }
    }

    // Keep only real rows that are not homolog/demo emails or seed names.
    afiliados = afiliados.filter((a) => {
      const codigo = normalizeAfiliadoCodigo(a.codigo);
      if (!codigo || isRankingDemoCodigo(codigo)) return false;
      if (isRankingDemoEmail(String(a.email || ""))) return false;
      const nome = String((a as { nome?: string }).nome || "").trim();
      const sobrenome = String(
        (a as { sobrenome?: string }).sobrenome || "",
      ).trim();
      const full = [nome, sobrenome].filter(Boolean).join(" ");
      if (isRankingDemoNome(full) || isRankingDemoNome(nome)) return false;
      return true;
    });

    const realCodigos = new Set(
      afiliados
        .map((a) => normalizeAfiliadoCodigo(a.codigo))
        .filter(Boolean),
    );

    // Drop sales attributed to codes that are not real afiliados rows.
    for (const codigo of [...map.keys()]) {
      if (!realCodigos.has(codigo)) map.delete(codigo);
    }

    for (const a of afiliados) {
      const codigo = normalizeAfiliadoCodigo(a.codigo);
      const entry = map.get(codigo);
      if (!entry) continue;
      const nome = String((a as { nome?: string }).nome || "").trim();
      const sobrenome = String(
        (a as { sobrenome?: string }).sobrenome || "",
      ).trim();
      const full = [nome, sobrenome].filter(Boolean).join(" ");
      const email = String(a.email || "").trim();
      entry.nome =
        full ||
        (email ? email.split("@")[0].replace(/[._]/g, " ") : codigo);
      const cidadeEstado = String(
        (a as { cidade_estado?: string }).cidade_estado || "",
      ).trim();
      if (cidadeEstado) entry.cidade = cidadeEstado;
    }

    const sorted = [...map.values()]
      .filter((r) => r.sitesVendidos > 0 && !isRankingDemoCodigo(r.codigo))
      .filter((r) => !isRankingDemoNome(r.nome))
      .sort((a, b) => b.sitesVendidos - a.sitesVendidos);

    if (sorted.length === 0) return empty;

    const rows: RankingAfiliadoRow[] = sorted.slice(0, 10).map((r, i) => {
      const vip = resolveVipNivel(r.sitesVendidos);
      return {
        posicao: i + 1,
        codigo: r.codigo,
        nome:
          youCodigo && r.codigo === youCodigo && opts.youNome
            ? opts.youNome
            : r.nome,
        cidade: r.cidade || "—",
        vipNivel: vip.id,
        vipLabel: vip.nome,
        sitesVendidos: r.sitesVendidos,
        faturamentoCentavos: r.faturamentoCentavos,
        faturamentoLabel: formatBRLFromCentavos(r.faturamentoCentavos),
        isYou: Boolean(youCodigo) && r.codigo === youCodigo,
      };
    });

    // Ensure logged-in affiliate appears if they have real sales outside Top 10.
    if (
      youCodigo &&
      !rows.some((r) => r.codigo === youCodigo) &&
      map.has(youCodigo)
    ) {
      const yours = map.get(youCodigo)!;
      const vip = resolveVipNivel(yours.sitesVendidos);
      const pos =
        sorted.findIndex((r) => r.codigo === youCodigo) + 1 || rows.length + 1;
      rows.push({
        posicao: pos,
        codigo: yours.codigo,
        nome: opts.youNome || yours.nome,
        cidade: yours.cidade || "—",
        vipNivel: vip.id,
        vipLabel: vip.nome,
        sitesVendidos: yours.sitesVendidos,
        faturamentoCentavos: yours.faturamentoCentavos,
        faturamentoLabel: formatBRLFromCentavos(yours.faturamentoCentavos),
        isYou: true,
      });
    }

    return { rows, source: "real", periodoLabel, mesLabel: periodoLabel };
  } catch {
    return empty;
  }
}

/** @deprecated use buildRankingTrimestral */
export const buildRankingMensal = buildRankingTrimestral;

export async function resolveComissaoDinamicaParaRef(
  ref: string,
): Promise<number> {
  const codigo = normalizeAfiliadoCodigo(ref);
  if (!codigo) return 0;
  try {
    const vendas = await countVendasAtivadasDoCodigo(codigo);
    return comissaoCentavosParaVendas(vendas);
  } catch {
    return COMISSAO_AFILIADO_CENTAVOS;
  }
}
