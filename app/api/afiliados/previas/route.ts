import { NextResponse } from "next/server";
import {
  createPreviaRapida,
  deletePreviaDoAfiliado,
  deletePreviasDoAfiliado,
  listPreviasDoAfiliado,
} from "@/lib/saas/previas-server";
import { ensureAfiliadoForUser } from "@/lib/saas/afiliados-server";
import { parseNichoPreviaId } from "@/lib/saas/previas";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
import { enforceIpRateLimit } from "@/lib/rate-limit";
import {
  isReservedSensitiveSlug,
  reservedSlugErrorMessage,
} from "@/lib/slug-guard";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const { foreignPartnerResponse } = await import(
      "@/lib/security/partnerGuard"
    );

    const { afiliado } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
    });
    const foreign = foreignPartnerResponse(request, {
      userId: user.id,
      codigo: afiliado.codigo,
      afiliadoId: afiliado.id,
    });
    if (foreign) return foreign;

    const previas = await listPreviasDoAfiliado(afiliado.codigo, afiliado.id);
    return NextResponse.json({ previas, afiliado });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao listar prévias.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      ids?: string[];
    };
    const ids = Array.isArray(body.ids)
      ? body.ids.map((x) => String(x || "").trim()).filter(Boolean)
      : [];
    const id = String(body.id || "").trim();
    if (!id && ids.length === 0) {
      return NextResponse.json(
        { error: "Informe o id (ou ids) da prévia." },
        { status: 400 },
      );
    }

    const { afiliado } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
    });

    if (ids.length > 0) {
      const result = await deletePreviasDoAfiliado(
        afiliado.codigo,
        ids,
        afiliado.id,
      );
      return NextResponse.json({
        ok: true,
        deleted: result.deleted,
        failed: result.failed,
      });
    }

    await deletePreviaDoAfiliado(afiliado.codigo, id, afiliado.id);
    return NextResponse.json({ ok: true, deleted: 1 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao excluir prévia.";
    const status =
      /não autenticado|não pertence|só é possível|não encontrada|parâmetros/i.test(
        message,
      )
        ? message.toLowerCase().includes("não autenticado")
          ? 401
          : 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const limited = enforceIpRateLimit(request, "afiliados-previas", {
      limit: 15,
      windowMs: 60_000,
    });
    if (limited) return limited;

    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      nomeEmpresa?: string;
      nome?: string;
      nicho?: string;
      nichoId?: string;
      corPrimaria?: string;
      corSecundaria?: string;
      paletaPreset?: string;
      whatsapp?: string;
      cidade?: string;
      domainType?: string;
      domain_type?: string;
      setupFee?: number | string;
      setup_fee?: number | string;
      customMonthlyPrice?: number | string;
      custom_monthly_price?: number | string;
      heroPhotoUrl?: string;
      hero_photo_url?: string;
      bannerUrl?: string;
      banner_url?: string;
      catalogo?: {
        nome?: string;
        preco?: number;
        categoria?: string;
        descricao?: string;
        photoUrl?: string;
        imagemUrl?: string;
        adicionais?: { nome?: string; preco?: number }[];
      }[];
    };

    const nomeEmpresa = String(body.nomeEmpresa || body.nome || "").trim();
    if (!nomeEmpresa) {
      return NextResponse.json(
        { error: "Nome do negócio é obrigatório." },
        { status: 400 },
      );
    }
    if (isReservedSensitiveSlug(nomeEmpresa)) {
      return NextResponse.json(
        { error: reservedSlugErrorMessage(nomeEmpresa) },
        { status: 400 },
      );
    }

    const result = await createPreviaRapida({
      userId: user.id,
      email: user.email || "",
      nomeEmpresa,
      nichoId: parseNichoPreviaId(body.nichoId || body.nicho),
      corPrimaria: body.corPrimaria,
      corSecundaria: body.corSecundaria,
      paletaPreset: body.paletaPreset,
      whatsapp: body.whatsapp,
      cidade: body.cidade,
      domainType: body.domainType || body.domain_type,
      setupFee: body.setupFee ?? body.setup_fee,
      heroPhotoUrl:
        body.heroPhotoUrl ||
        body.hero_photo_url ||
        body.bannerUrl ||
        body.banner_url,
      catalogoOverride: Array.isArray(body.catalogo)
        ? body.catalogo
            .map((item) => ({
              nome: String(item?.nome || "").trim(),
              preco: Number(item?.preco) || 0,
              categoria: String(item?.categoria || "").trim(),
              descricao: String(item?.descricao || "").trim(),
              photoUrl: String(item?.photoUrl || item?.imagemUrl || "").trim(),
              imagemUrl: String(item?.imagemUrl || item?.photoUrl || "").trim(),
              adicionais: Array.isArray(item?.adicionais)
                ? item.adicionais
                    .map((addon) => ({
                      nome: String(addon?.nome || "").trim(),
                      preco: Number(addon?.preco) || 0,
                    }))
                    .filter((addon) => addon.nome)
                    .slice(0, 8)
                : [],
            }))
            .filter((item) => item.nome)
            .slice(0, 80)
        : undefined,
    });

    return NextResponse.json({
      ok: true,
      siteId: result.siteId,
      previa: result.previa,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao criar prévia.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
