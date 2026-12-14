import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import {
  GEMINI_KEY_EMPTY,
  GEMINI_KEY_FORMAT,
  GEMINI_KEY_SUCCESS,
  affiliateGeminiKeyStatus,
  clearAffiliateGeminiKey,
  geminiKeyTestFailure,
  looksLikeGeminiKey,
  saveAffiliateGeminiKey,
  testGeminiKey,
} from "@/lib/saas/gemini-affiliate-key";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

function adminEmails(): string[] {
  return String(process.env.HUNTER_ADMIN_EMAILS || "")
    .split(/[,;\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

async function isHunterAdmin(request: Request, email: string | undefined): Promise<boolean> {
  const listed = adminEmails();
  if (email && listed.includes(email.trim().toLowerCase())) return true;
  const admin = await assertAdminRequest(request);
  return admin.ok;
}

export async function GET(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  try {
    const status = await affiliateGeminiKeyStatus(user.id);
    const admin = await isHunterAdmin(request, user.email);
    return NextResponse.json({ ...status, admin });
  } catch {
    return NextResponse.json(
      { ativa: false, mascara: null, admin: false },
      { status: 200 },
    );
  }
}

export async function POST(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { apiKey?: string };
  const apiKey = String(body.apiKey || "")
    .replace(/[\r\n\t]/g, "")
    .trim();
  if (!apiKey) {
    return NextResponse.json({ error: GEMINI_KEY_EMPTY }, { status: 400 });
  }
  if (!looksLikeGeminiKey(apiKey)) {
    return NextResponse.json({ error: GEMINI_KEY_FORMAT }, { status: 400 });
  }
  try {
    await testGeminiKey(apiKey);
  } catch (err) {
    const failure = geminiKeyTestFailure(err);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
  try {
    await saveAffiliateGeminiKey(user.id, apiKey);
  } catch {
    return NextResponse.json(
      {
        error:
          "A chave funcionou, mas o perfil ainda não tem a coluna segura. Aplique supabase/migrations/20261214_lojas_globais_byok.sql.",
      },
      { status: 500 },
    );
  }
  const status = await affiliateGeminiKeyStatus(user.id);
  return NextResponse.json({ ok: true, message: GEMINI_KEY_SUCCESS, ...status });
}

export async function DELETE() {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  try {
    await clearAffiliateGeminiKey(user.id);
  } catch {
    return NextResponse.json(
      { error: "Não foi possível remover a chave agora." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true, ativa: false, mascara: null });
}
