import { NextResponse } from "next/server";
import {
  contarLeadsHunterDb,
  listarLeadsHunterDb,
  marcarLeadHunterDb,
} from "@/lib/hunter/hunterLeadsDb";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

async function autorizar(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return { user: null, response: NextResponse.json({ error: "Não autenticado." }, { status: 401 }) };
  }
  const { foreignPartnerResponse } = await import("@/lib/security/partnerGuard");
  const foreign = foreignPartnerResponse(request, { userId: user.id });
  if (foreign) return { user: null, response: foreign };
  return { user, response: null };
}

export async function GET(request: Request) {
  const auth = await autorizar(request);
  if (auth.response) return auth.response;
  const url = new URL(request.url);
  if (url.searchParams.get("count") === "1") {
    const total = await contarLeadsHunterDb();
    return NextResponse.json({
      ok: true,
      totalSalvas: total.total,
      warning: total.warning || null,
    });
  }
  const abordadaRaw = String(url.searchParams.get("abordada") || "todas");
  const lista = await listarLeadsHunterDb({
    q: url.searchParams.get("q") || "",
    cidade: url.searchParams.get("cidade") || "",
    uf: url.searchParams.get("uf") || "",
    concorrente: url.searchParams.get("concorrente") || "",
    abordada: abordadaRaw === "nao" || abordadaRaw === "sim" ? abordadaRaw : "todas",
    comWhatsapp: url.searchParams.get("whatsapp") === "1",
    limit: Number(url.searchParams.get("limit") || 50),
    offset: Number(url.searchParams.get("offset") || 0),
  });
  return NextResponse.json({
    ok: true,
    ...lista,
    warning: lista.warning || null,
  });
}

export async function PATCH(request: Request) {
  const auth = await autorizar(request);
  if (auth.response) return auth.response;
  const body = (await request.json().catch(() => ({}))) as {
    url?: string;
    abordada?: boolean;
  };
  const result = await marcarLeadHunterDb(String(body.url || ""), body.abordada !== false);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.warning || "Não foi possível marcar a loja." },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true });
}
