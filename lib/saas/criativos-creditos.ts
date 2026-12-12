import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const CRIATIVOS_GRATIS_TOTAL = 3;

export const PACOTES_CRIATIVOS = {
  5: 1000,
  10: 2000,
} as const;

export type PacoteCriativos = keyof typeof PACOTES_CRIATIVOS;

export type CriativosWallet = {
  gratisUsados: number;
  creditosPagos: number;
  sessoes: string[];
  gratisRestantes: number;
  podeGerar: boolean;
};

type StoredWallet = {
  gratisUsados: number;
  creditosPagos: number;
  sessoes: string[];
};

const META_KEY = "criativos_myn";

function missingColumn(err: { message?: string; code?: string } | null) {
  if (!err) return false;
  const msg = String(err.message || "").toLowerCase();
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    msg.includes("schema cache") ||
    (msg.includes("criativos_") &&
      (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

function clampInt(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function parseSessoes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item || "").trim()).filter(Boolean).slice(-40);
}

function present(stored: StoredWallet): CriativosWallet {
  const gratisUsados = Math.min(CRIATIVOS_GRATIS_TOTAL, stored.gratisUsados);
  const gratisRestantes = Math.max(0, CRIATIVOS_GRATIS_TOTAL - gratisUsados);
  return {
    gratisUsados,
    creditosPagos: stored.creditosPagos,
    sessoes: stored.sessoes,
    gratisRestantes,
    podeGerar: gratisRestantes > 0 || stored.creditosPagos > 0,
  };
}

let columnsReady: boolean | null = null;

async function columnsExist() {
  if (columnsReady != null) return columnsReady;
  const supabase = getSupabaseAdmin();
  const probe = await supabase
    .from("afiliados")
    .select("criativos_gratis_usados")
    .limit(1);
  columnsReady = !probe.error || !missingColumn(probe.error);
  return columnsReady;
}

async function readMetadata(userId: string): Promise<StoredWallet> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error) throw new Error(error.message || "Não foi possível ler a cota.");
  const meta = (data.user?.user_metadata || {}) as Record<string, unknown>;
  const raw = (meta[META_KEY] || {}) as Record<string, unknown>;
  return {
    gratisUsados: clampInt(raw.gratisUsados),
    creditosPagos: clampInt(raw.creditosPagos),
    sessoes: parseSessoes(raw.sessoes),
  };
}

async function writeMetadata(userId: string, stored: StoredWallet) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data.user) {
    throw new Error(error?.message || "Não foi possível gravar a cota.");
  }
  const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
  const saved = await supabase.auth.admin.updateUserById(userId, {
    user_metadata: {
      ...meta,
      [META_KEY]: stored,
    },
  });
  if (saved.error) {
    throw new Error(saved.error.message || "Não foi possível gravar a cota.");
  }
}

async function readColumns(afiliadoId: string): Promise<StoredWallet | null> {
  if (afiliadoId.startsWith("__afiliado_profile__")) return null;
  if (!(await columnsExist())) return null;
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("afiliados")
    .select(
      "criativos_gratis_usados, criativos_creditos_pagos, criativos_sessoes",
    )
    .eq("id", afiliadoId)
    .maybeSingle();
  if (error) {
    if (missingColumn(error)) {
      columnsReady = false;
      return null;
    }
    throw new Error(error.message || "Não foi possível ler a cota.");
  }
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    gratisUsados: clampInt(row.criativos_gratis_usados),
    creditosPagos: clampInt(row.criativos_creditos_pagos),
    sessoes: parseSessoes(row.criativos_sessoes),
  };
}

async function writeColumns(afiliadoId: string, stored: StoredWallet) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("afiliados")
    .update({
      criativos_gratis_usados: stored.gratisUsados,
      criativos_creditos_pagos: stored.creditosPagos,
      criativos_sessoes: stored.sessoes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", afiliadoId);
  if (error) {
    if (missingColumn(error)) {
      columnsReady = false;
      return false;
    }
    throw new Error(error.message || "Não foi possível gravar a cota.");
  }
  return true;
}

export async function readCriativosWallet(
  userId: string,
  afiliadoId: string,
): Promise<CriativosWallet> {
  const columns = await readColumns(afiliadoId);
  const meta = await readMetadata(userId);
  if (!columns) return present(meta);
  const columnsEmpty =
    columns.gratisUsados === 0 &&
    columns.creditosPagos === 0 &&
    columns.sessoes.length === 0;
  const metaHas =
    meta.gratisUsados > 0 || meta.creditosPagos > 0 || meta.sessoes.length > 0;
  if (columnsEmpty && metaHas) {
    await writeColumns(afiliadoId, meta);
    return present(meta);
  }
  return present(columns);
}

async function saveWallet(
  userId: string,
  afiliadoId: string,
  stored: StoredWallet,
) {
  const wrote = await writeColumns(afiliadoId, stored);
  if (!wrote) await writeMetadata(userId, stored);
}

export async function debitCriativo(
  userId: string,
  afiliadoId: string,
): Promise<CriativosWallet> {
  const current = await readCriativosWallet(userId, afiliadoId);
  if (!current.podeGerar) {
    throw new Error("NO_QUOTA");
  }
  const next: StoredWallet = {
    gratisUsados: current.gratisUsados,
    creditosPagos: current.creditosPagos,
    sessoes: current.sessoes,
  };
  if (current.gratisRestantes > 0) next.gratisUsados += 1;
  else next.creditosPagos -= 1;
  await saveWallet(userId, afiliadoId, next);
  return present(next);
}

export function pacoteFromCreditos(raw: unknown): PacoteCriativos | null {
  const n = Number(raw);
  if (n === 5 || n === 10) return n;
  return null;
}

export async function creditCriativosSession(input: {
  userId: string;
  afiliadoId: string;
  sessionId: string;
  creditos: number;
}): Promise<CriativosWallet & { credited: boolean }> {
  const current = await readCriativosWallet(input.userId, input.afiliadoId);
  if (current.sessoes.includes(input.sessionId)) {
    return { ...current, credited: false };
  }
  const next: StoredWallet = {
    gratisUsados: current.gratisUsados,
    creditosPagos: current.creditosPagos + input.creditos,
    sessoes: [...current.sessoes, input.sessionId].slice(-40),
  };
  await saveWallet(input.userId, input.afiliadoId, next);
  return { ...present(next), credited: true };
}
