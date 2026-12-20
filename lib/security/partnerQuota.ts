import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const HUNTER_DAILY_LIMIT = 500;
const META_KEY = "hunter_quota_myn";

type QuotaState = { day: string; count: number };
type QuotaOpts = { unlimited?: boolean };

const memory = new Map<string, QuotaState>();

function todayKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function readState(raw: unknown, day: string): QuotaState {
  const row = (raw || {}) as Record<string, unknown>;
  const storedDay = String(row.day || "");
  const count = Math.max(0, Math.floor(Number(row.count) || 0));
  if (storedDay !== day) return { day, count: 0 };
  return { day, count };
}

function adminEmails(): string[] {
  return `${process.env.ADMIN_EMAILS || ""} ${process.env.HUNTER_ADMIN_EMAILS || ""}`
    .split(/[,;\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function hunterUnlimitedEnvAtivo(): boolean {
  return String(process.env.HUNTER_UNLIMITED ?? "").trim().toLowerCase() !== "false";
}

export async function hunterBuscaIlimitada(
  request: Request,
  email?: string | null,
  adminJaConfirmado = false,
): Promise<boolean> {
  if (hunterUnlimitedEnvAtivo()) return true;
  if (adminJaConfirmado) return true;
  const listed = adminEmails();
  if (email && listed.includes(email.trim().toLowerCase())) return true;
  const admin = await assertAdminRequest(request);
  return admin.ok;
}

export function resetHunterQuotaForTests() {
  memory.clear();
}

export function peekHunterQuotaMemory(userId: string): QuotaState {
  const day = todayKey();
  return readState(memory.get(userId), day);
}

async function readPersisted(userId: string, day: string): Promise<QuotaState> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.auth.admin.getUserById(userId);
    if (error || !data.user) return readState(memory.get(userId), day);
    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    return readState(meta[META_KEY], day);
  } catch {
    return readState(memory.get(userId), day);
  }
}

async function writePersisted(userId: string, state: QuotaState) {
  memory.set(userId, state);
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.auth.admin.getUserById(userId);
    if (error || !data.user) return;
    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    await supabase.auth.admin.updateUserById(userId, {
      user_metadata: { ...meta, [META_KEY]: state },
    });
  } catch {
    /* memory quota still applies in this process */
  }
}

export async function consumeHunterSearchQuota(
  userId: string,
  opts?: QuotaOpts,
): Promise<{
  ok: boolean;
  remaining: number;
  used: number;
  limit: number;
}> {
  const id = String(userId || "").trim();
  const day = todayKey();
  const unlimited = Boolean(opts?.unlimited) || hunterUnlimitedEnvAtivo();
  if (unlimited) {
    return {
      ok: true,
      remaining: Number.POSITIVE_INFINITY,
      used: 0,
      limit: Number.POSITIVE_INFINITY,
    };
  }
  if (!id) {
    return { ok: false, remaining: 0, used: HUNTER_DAILY_LIMIT, limit: HUNTER_DAILY_LIMIT };
  }
  const current = await readPersisted(id, day);
  if (current.count >= HUNTER_DAILY_LIMIT) {
    memory.set(id, current);
    return {
      ok: false,
      remaining: 0,
      used: current.count,
      limit: HUNTER_DAILY_LIMIT,
    };
  }
  const next = { day, count: current.count + 1 };
  await writePersisted(id, next);
  return {
    ok: true,
    remaining: Math.max(0, HUNTER_DAILY_LIMIT - next.count),
    used: next.count,
    limit: HUNTER_DAILY_LIMIT,
  };
}

export async function enforceHunterDailyQuota(
  userId: string,
  opts?: QuotaOpts,
): Promise<NextResponse | null> {
  const quota = await consumeHunterSearchQuota(userId, opts);
  if (quota.ok) return null;
  return NextResponse.json(
    {
      error: `Limite diário do Hunter atingido (${HUNTER_DAILY_LIMIT} buscas por parceiro). Tente novamente amanhã.`,
      code: "HUNTER_QUOTA",
      remaining: 0,
      limit: HUNTER_DAILY_LIMIT,
    },
    { status: 429 },
  );
}
