import {
  COMISSAO_AFILIADO_CENTAVOS,
  MIN_SAQUE_CENTAVOS,
  gerarCodigoAfiliado,
  normalizeAfiliadoCodigo,
  parseComissaoStatus,
  parsePixTipo,
  type AfiliadoClienteRow,
  type AfiliadoRecord,
  type AfiliadoSaqueRecord,
  type PixTipo,
} from "@/lib/saas/afiliados";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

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
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache")
  );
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

export async function ensureAfiliadoForUser(opts: {
  userId: string;
  email?: string;
}): Promise<{
  afiliado: AfiliadoRecord;
  tableReady: boolean;
  warning?: string;
}> {
  const supabase = getSupabaseAdmin();
  const email = String(opts.email || "")
    .trim()
    .toLowerCase();

  const { data: existing, error } = await supabase
    .from("afiliados")
    .select(
      "id, user_id, codigo, email, pix_tipo, pix_chave, created_at, updated_at",
    )
    .eq("user_id", opts.userId)
    .maybeSingle();

  if (!error && existing) {
    return {
      afiliado: {
        id: String(existing.id),
        user_id: String(existing.user_id),
        codigo: normalizeAfiliadoCodigo(existing.codigo),
        email: String(existing.email || email),
        pix_tipo: parsePixTipo(existing.pix_tipo),
        pix_chave: String(existing.pix_chave || "").trim(),
        created_at: existing.created_at
          ? String(existing.created_at)
          : undefined,
        updated_at: existing.updated_at
          ? String(existing.updated_at)
          : undefined,
      },
      tableReady: true,
    };
  }

  if (error && isMissingRelation(error)) {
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

  // Create with unique code (retry on collision).
  for (let attempt = 0; attempt < 6; attempt++) {
    const codigo = gerarCodigoAfiliado();
    const { data: created, error: insertErr } = await supabase
      .from("afiliados")
      .insert({
        user_id: opts.userId,
        codigo,
        email,
        pix_tipo: "",
        pix_chave: "",
      })
      .select(
        "id, user_id, codigo, email, pix_tipo, pix_chave, created_at, updated_at",
      )
      .single();

    if (!insertErr && created) {
      return {
        afiliado: {
          id: String(created.id),
          user_id: String(created.user_id),
          codigo: normalizeAfiliadoCodigo(created.codigo),
          email: String(created.email || email),
          pix_tipo: parsePixTipo(created.pix_tipo),
          pix_chave: String(created.pix_chave || "").trim(),
          created_at: created.created_at
            ? String(created.created_at)
            : undefined,
          updated_at: created.updated_at
            ? String(created.updated_at)
            : undefined,
        },
        tableReady: true,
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

export async function updateAfiliadoPix(opts: {
  userId: string;
  pixTipo: PixTipo;
  pixChave: string;
}): Promise<AfiliadoRecord> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("afiliados")
    .update({
      pix_tipo: opts.pixTipo,
      pix_chave: opts.pixChave.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", opts.userId)
    .select(
      "id, user_id, codigo, email, pix_tipo, pix_chave, created_at, updated_at",
    )
    .single();

  if (error || !data) {
    if (isMissingRelation(error)) {
      throw new Error(
        "Aplique a migration supabase/migrations/20260322_afiliados.sql para salvar a chave Pix.",
      );
    }
    throw new Error(error?.message || "Falha ao salvar chave Pix.");
  }

  return {
    id: String(data.id),
    user_id: String(data.user_id),
    codigo: normalizeAfiliadoCodigo(data.codigo),
    email: String(data.email || ""),
    pix_tipo: parsePixTipo(data.pix_tipo),
    pix_chave: String(data.pix_chave || "").trim(),
    created_at: data.created_at ? String(data.created_at) : undefined,
    updated_at: data.updated_at ? String(data.updated_at) : undefined,
  };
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

  return rows.map((row) => {
    const c = withContentDefaults(row.conteudo_json, {});
    const status = String(row.status_pagamento || "pendente");
    const comissao_status = parseComissaoStatus(
      status === "ativo" && c.comissao_status === "pendente"
        ? "liberado"
        : c.comissao_status,
    );
    return {
      id: String(row.id),
      nome_empresa: String(row.nome_empresa || "Cliente"),
      dominio: String(row.dominio || ""),
      status_pagamento: status,
      comissao_status,
      comissao_centavos:
        c.comissao_afiliado_centavos || COMISSAO_AFILIADO_CENTAVOS,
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

export async function solicitarSaqueAfiliado(opts: {
  userId: string;
}): Promise<{
  saque: AfiliadoSaqueRecord;
  valor_centavos: number;
  sites_marcados: number;
}> {
  const { afiliado, tableReady } = await ensureAfiliadoForUser({
    userId: opts.userId,
  });
  if (!tableReady) {
    throw new Error(
      "Aplique supabase/migrations/20260322_afiliados.sql para solicitar saques.",
    );
  }
  if (!afiliado.pix_chave || !afiliado.pix_tipo) {
    throw new Error(
      "Cadastre e salve sua chave Pix antes de solicitar o saque.",
    );
  }

  const clientes = await listClientesDoAfiliado(afiliado.codigo);
  const liberados = clientes.filter(
    (c) =>
      c.status_pagamento === "ativo" &&
      (c.comissao_status === "liberado" || c.comissao_status === "pendente"),
  );
  if (liberados.length === 0) {
    throw new Error("Não há saldo Pix disponível para saque no momento.");
  }

  const valor = liberados.reduce(
    (sum, c) => sum + (c.comissao_centavos || COMISSAO_AFILIADO_CENTAVOS),
    0,
  );

  if (valor < MIN_SAQUE_CENTAVOS) {
    throw new Error(
      `Saldo mínimo para saque é R$ 150,00. Você tem ${(valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} disponível.`,
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: saque, error } = await supabase
    .from("afiliado_saques")
    .insert({
      afiliado_id: afiliado.id,
      user_id: opts.userId,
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

  return {
    saque: {
      id: String(saque.id),
      afiliado_id: String(saque.afiliado_id),
      user_id: String(saque.user_id),
      codigo: normalizeAfiliadoCodigo(saque.codigo),
      valor_centavos: Number(saque.valor_centavos) || valor,
      pix_tipo: parsePixTipo(saque.pix_tipo),
      pix_chave: String(saque.pix_chave || "").trim(),
      status: "solicitado",
      created_at: saque.created_at ? String(saque.created_at) : undefined,
    },
    valor_centavos: valor,
    sites_marcados,
  };
}
