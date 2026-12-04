import {
  VIP_BONUS_CENTAVOS,
  VIP_NIVEIS,
  formatBRLFromCentavos,
  normalizeAfiliadoCodigo,
  parsePixTipo,
  parseVipResgates,
  type PixTipo,
  type VipNivelId,
  type VipResgateRecord,
} from "@/lib/saas/afiliados";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export type AdminPendenteItem = {
  id: string;
  tipo: "saque" | "vip";
  afiliado_id: string;
  user_id: string;
  codigo: string;
  nome: string;
  email: string;
  valor_centavos: number;
  valor_label: string;
  pix_tipo: PixTipo | "";
  pix_chave: string;
  status: "solicitado";
  created_at: string | null;
  vip_nivel?: VipNivelId;
  vip_label?: string;
  vip_recompensa?: string;
};

export type AdminAfiliadoRow = {
  id: string;
  user_id: string;
  codigo: string;
  nome: string;
  email: string;
  pix_tipo: PixTipo | "";
  pix_chave: string;
  saques_solicitados: number;
  saques_pagos_centavos: number;
  saques_pagos_label: string;
  vip_pendentes: number;
  vip_pagos: number;
  created_at: string | null;
};

function isMissingRelation(err: { message?: string; code?: string } | null) {
  if (!err) return false;
  const msg = String(err.message || "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache")
  );
}

function isMissingColumn(
  err: { message?: string; code?: string } | null,
  column: string,
) {
  if (!err) return false;
  const msg = String(err.message || "").toLowerCase();
  const col = column.toLowerCase();
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    (msg.includes(col) &&
      (msg.includes("does not exist") ||
        msg.includes("could not find") ||
        msg.includes("schema cache")))
  );
}

function nomeFromEmail(email: string): string {
  const local = String(email || "")
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .trim();
  if (!local) return "—";
  return local.replace(/\b\w/g, (c) => c.toUpperCase());
}

async function resolveNomes(
  userIds: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = [...new Set(userIds.filter(Boolean))];
  if (unique.length === 0) return map;

  const supabase = getSupabaseAdmin();
  // Best-effort Auth Admin API (needs service role). Fail soft.
  for (const id of unique.slice(0, 80)) {
    try {
      const { data, error } = await supabase.auth.admin.getUserById(id);
      if (error || !data?.user) continue;
      const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
      const nome = String(
        meta.nome || meta.name || meta.full_name || "",
      ).trim();
      if (nome) map.set(id, nome);
    } catch {
      /* ignore — anon key / no admin API */
    }
  }
  return map;
}

function vipValorCentavos(nivel: VipNivelId): number {
  return VIP_BONUS_CENTAVOS[nivel] ?? 0;
}

function vipMeta(nivel: VipNivelId) {
  return VIP_NIVEIS.find((v) => v.id === nivel);
}

export async function listAdminPendentes(): Promise<AdminPendenteItem[]> {
  const supabase = getSupabaseAdmin();
  const items: AdminPendenteItem[] = [];

  const { data: saques, error: saquesErr } = await supabase
    .from("afiliado_saques")
    .select(
      "id, afiliado_id, user_id, codigo, valor_centavos, pix_tipo, pix_chave, status, created_at",
    )
    .eq("status", "solicitado")
    .order("created_at", { ascending: true })
    .limit(200);

  if (saquesErr && !isMissingRelation(saquesErr)) {
    throw new Error(saquesErr.message || "Falha ao listar saques.");
  }

  for (const row of saques || []) {
    const valor = Number(row.valor_centavos) || 0;
    items.push({
      id: String(row.id),
      tipo: "saque",
      afiliado_id: String(row.afiliado_id || ""),
      user_id: String(row.user_id || ""),
      codigo: normalizeAfiliadoCodigo(row.codigo),
      nome: "",
      email: "",
      valor_centavos: valor,
      valor_label: formatBRLFromCentavos(valor),
      pix_tipo: parsePixTipo(row.pix_tipo),
      pix_chave: String(row.pix_chave || "").trim(),
      status: "solicitado",
      created_at: row.created_at ? String(row.created_at) : null,
    });
  }

  const { data: afiliados, error: afErr } = await supabase
    .from("afiliados")
    .select(
      "id, user_id, codigo, email, pix_tipo, pix_chave, vip_resgates, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (afErr && !isMissingRelation(afErr) && !isMissingColumn(afErr, "vip_resgates")) {
    throw new Error(afErr.message || "Falha ao listar afiliados.");
  }

  let afiliadoRows = afiliados || [];
  if (afErr && isMissingColumn(afErr, "vip_resgates")) {
    const fallback = await supabase
      .from("afiliados")
      .select("id, user_id, codigo, email, pix_tipo, pix_chave, created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (fallback.error && !isMissingRelation(fallback.error)) {
      throw new Error(fallback.error.message || "Falha ao listar afiliados.");
    }
    afiliadoRows = (fallback.data || []).map((r) => ({
      ...r,
      vip_resgates: [],
    }));
  }

  const emailByUser = new Map<string, string>();
  const emailByAfiliado = new Map<string, string>();
  const pixByAfiliado = new Map<
    string,
    { pix_tipo: PixTipo | ""; pix_chave: string }
  >();

  for (const a of afiliadoRows) {
    const id = String(a.id);
    const userId = String(a.user_id || "");
    const email = String(a.email || "").trim().toLowerCase();
    emailByAfiliado.set(id, email);
    if (userId) emailByUser.set(userId, email);
    pixByAfiliado.set(id, {
      pix_tipo: parsePixTipo(a.pix_tipo),
      pix_chave: String(a.pix_chave || "").trim(),
    });

    const resgates = parseVipResgates(a.vip_resgates);
    for (const r of resgates) {
      if (r.status !== "solicitado") continue;
      const valor = vipValorCentavos(r.nivel);
      const meta = vipMeta(r.nivel);
      const pix = pixByAfiliado.get(id);
      items.push({
        id: `vip:${id}:${r.nivel}`,
        tipo: "vip",
        afiliado_id: id,
        user_id: userId,
        codigo: normalizeAfiliadoCodigo(a.codigo),
        nome: "",
        email,
        valor_centavos: valor,
        valor_label:
          valor > 0
            ? formatBRLFromCentavos(valor)
            : meta?.recompensa || `VIP ${r.nivel}`,
        pix_tipo: pix?.pix_tipo || "",
        pix_chave: pix?.pix_chave || "",
        status: "solicitado",
        created_at: r.resgatado_em || null,
        vip_nivel: r.nivel,
        vip_label: meta?.nome || `VIP ${r.nivel}`,
        vip_recompensa: meta?.recompensa,
      });
    }
  }

  // Enrich saques with email/pix from afiliados when missing.
  for (const item of items) {
    if (item.tipo === "saque") {
      const email =
        emailByAfiliado.get(item.afiliado_id) ||
        emailByUser.get(item.user_id) ||
        "";
      item.email = email;
      if (!item.pix_chave) {
        const pix = pixByAfiliado.get(item.afiliado_id);
        if (pix) {
          item.pix_tipo = pix.pix_tipo;
          item.pix_chave = pix.pix_chave;
        }
      }
    }
  }

  const nomes = await resolveNomes(items.map((i) => i.user_id));
  for (const item of items) {
    item.nome =
      nomes.get(item.user_id) || nomeFromEmail(item.email) || item.codigo;
  }

  items.sort((a, b) => {
    const ta = a.created_at ? Date.parse(a.created_at) : 0;
    const tb = b.created_at ? Date.parse(b.created_at) : 0;
    return ta - tb;
  });

  return items;
}

export async function listAdminAfiliados(): Promise<AdminAfiliadoRow[]> {
  const supabase = getSupabaseAdmin();

  const { data: afiliados, error: afErr } = await supabase
    .from("afiliados")
    .select(
      "id, user_id, codigo, email, pix_tipo, pix_chave, vip_resgates, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  let rows = afiliados || [];
  if (afErr) {
    if (isMissingRelation(afErr)) return [];
    if (isMissingColumn(afErr, "vip_resgates")) {
      const fallback = await supabase
        .from("afiliados")
        .select("id, user_id, codigo, email, pix_tipo, pix_chave, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (fallback.error) {
        if (isMissingRelation(fallback.error)) return [];
        throw new Error(fallback.error.message || "Falha ao listar afiliados.");
      }
      rows = (fallback.data || []).map((r) => ({ ...r, vip_resgates: [] }));
    } else {
      throw new Error(afErr.message || "Falha ao listar afiliados.");
    }
  }

  const { data: saques, error: saquesErr } = await supabase
    .from("afiliado_saques")
    .select("afiliado_id, valor_centavos, status")
    .limit(2000);

  if (saquesErr && !isMissingRelation(saquesErr)) {
    throw new Error(saquesErr.message || "Falha ao agregar saques.");
  }

  const saqueAgg = new Map<
    string,
    { solicitado: number; pagosCentavos: number }
  >();
  for (const s of saques || []) {
    const id = String(s.afiliado_id || "");
    if (!id) continue;
    const prev = saqueAgg.get(id) || { solicitado: 0, pagosCentavos: 0 };
    const status = String(s.status || "");
    if (status === "solicitado") prev.solicitado += 1;
    if (status === "pago") prev.pagosCentavos += Number(s.valor_centavos) || 0;
    saqueAgg.set(id, prev);
  }

  const nomes = await resolveNomes(rows.map((r) => String(r.user_id || "")));

  return rows.map((a) => {
    const id = String(a.id);
    const email = String(a.email || "").trim().toLowerCase();
    const userId = String(a.user_id || "");
    const resgates = parseVipResgates(a.vip_resgates);
    const agg = saqueAgg.get(id) || { solicitado: 0, pagosCentavos: 0 };
    return {
      id,
      user_id: userId,
      codigo: normalizeAfiliadoCodigo(a.codigo),
      nome: nomes.get(userId) || nomeFromEmail(email) || normalizeAfiliadoCodigo(a.codigo),
      email,
      pix_tipo: parsePixTipo(a.pix_tipo),
      pix_chave: String(a.pix_chave || "").trim(),
      saques_solicitados: agg.solicitado,
      saques_pagos_centavos: agg.pagosCentavos,
      saques_pagos_label: formatBRLFromCentavos(agg.pagosCentavos),
      vip_pendentes: resgates.filter((r) => r.status === "solicitado").length,
      vip_pagos: resgates.filter((r) => r.status === "pago").length,
      created_at: a.created_at ? String(a.created_at) : null,
    };
  });
}

/** Mark saque as pago + flip related sites comissao_status solicitado→pago (saldo_sacado equivalente). */
export async function marcarSaquePago(saqueId: string): Promise<{
  saque_id: string;
  sites_atualizados: number;
}> {
  const supabase = getSupabaseAdmin();
  const { data: saque, error } = await supabase
    .from("afiliado_saques")
    .select(
      "id, afiliado_id, user_id, codigo, valor_centavos, status, pix_chave",
    )
    .eq("id", saqueId)
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error)) {
      throw new Error("Tabela afiliado_saques ausente.");
    }
    throw new Error(error.message || "Falha ao ler saque.");
  }
  if (!saque) throw new Error("Saque não encontrado.");
  if (String(saque.status) === "pago") {
    return { saque_id: String(saque.id), sites_atualizados: 0 };
  }
  if (String(saque.status) !== "solicitado") {
    throw new Error(`Saque com status "${saque.status}" não pode ser pago.`);
  }

  const { error: upErr } = await supabase
    .from("afiliado_saques")
    .update({ status: "pago" })
    .eq("id", saqueId);

  if (upErr) {
    throw new Error(upErr.message || "Falha ao marcar saque como pago.");
  }

  const codigo = normalizeAfiliadoCodigo(saque.codigo);
  let sites_atualizados = 0;

  if (codigo) {
    const { data: sites } = await supabase
      .from("sites")
      .select("id, cidade, estilo, conteudo_json")
      .filter("conteudo_json->>afiliado_ref", "eq", codigo)
      .limit(200);

    for (const site of sites || []) {
      const prev = withContentDefaults(
        site.conteudo_json as Partial<ConteudoSite>,
        { cidade: site.cidade, estilo: site.estilo },
      );
      if (prev.comissao_status !== "solicitado") continue;
      const next = withContentDefaults(
        { ...prev, comissao_status: "pago" },
        { cidade: site.cidade, estilo: site.estilo },
      );
      const { error: siteErr } = await supabase
        .from("sites")
        .update({ conteudo_json: next })
        .eq("id", site.id);
      if (!siteErr) sites_atualizados += 1;
    }
  }

  return { saque_id: String(saque.id), sites_atualizados };
}

/** Mark VIP resgate as pago inside afiliados.vip_resgates jsonb. */
export async function marcarVipResgatePago(opts: {
  afiliadoId: string;
  nivel: VipNivelId;
}): Promise<{ afiliado_id: string; nivel: VipNivelId; resgates: VipResgateRecord[] }> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("afiliados")
    .select("id, vip_resgates")
    .eq("id", opts.afiliadoId)
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error) || isMissingColumn(error, "vip_resgates")) {
      throw new Error(
        "Coluna vip_resgates ausente. Aplique supabase/migrations/20260323_afiliados_vip_resgates.sql.",
      );
    }
    throw new Error(error.message || "Falha ao ler afiliado.");
  }
  if (!data) throw new Error("Afiliado não encontrado.");

  const atuais = parseVipResgates(data.vip_resgates);
  const idx = atuais.findIndex((r) => r.nivel === opts.nivel);
  if (idx < 0) {
    throw new Error(`Resgate VIP ${opts.nivel} não encontrado.`);
  }
  if (atuais[idx].status === "pago") {
    return {
      afiliado_id: String(data.id),
      nivel: opts.nivel,
      resgates: atuais,
    };
  }

  const next = atuais.map((r, i) =>
    i === idx ? { ...r, status: "pago" as const } : r,
  );

  const { error: upErr } = await supabase
    .from("afiliados")
    .update({
      vip_resgates: next,
      updated_at: new Date().toISOString(),
    })
    .eq("id", opts.afiliadoId);

  if (upErr) {
    throw new Error(upErr.message || "Falha ao marcar resgate VIP como pago.");
  }

  return {
    afiliado_id: String(data.id),
    nivel: opts.nivel,
    resgates: next,
  };
}
