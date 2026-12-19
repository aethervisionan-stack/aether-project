import { NextResponse } from "next/server";
import {
  formatAffiliatePricingWhatsApp,
  resolveAffiliateCustomPricing,
} from "@/lib/saas/afiliados";
import {
  absolutePreviaUrl,
  buildFilaTurboMessage,
  buildWaMeLink,
  FILA_TURBO_MAX,
  resolveFilaTurboOrigin,
  type FilaTurboItem,
  type FilaTurboLeadInput,
  waDigitsFila,
} from "@/lib/saas/fila-turbo";
import {
  NICHOS_PREVIA,
  parseNichoPreviaId,
} from "@/lib/saas/previas";
import { createPreviaRapida } from "@/lib/saas/previas-server";
import { PALETAS_ALTA_CONVERSAO } from "@/lib/saas/personalization";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Batch-generate niche template sites for Fila Turbo (max 15).
 * No external scraping/cloning — HD/4K niche templates only.
 */
export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      leads?: FilaTurboLeadInput[];
      refCode?: string;
      cidadePadrao?: string;
      nichoPadrao?: string;
      domainType?: string;
      domain_type?: string;
      setupFee?: number | string;
      setup_fee?: number | string;
      customMonthlyPrice?: number | string;
      custom_monthly_price?: number | string;
    };

    const leadsRaw = Array.isArray(body.leads) ? body.leads : [];
    if (leadsRaw.length === 0) {
      return NextResponse.json(
        { error: "Selecione ao menos 1 lead.", ok: false },
        { status: 400 },
      );
    }
    if (leadsRaw.length > FILA_TURBO_MAX) {
      return NextResponse.json(
        {
          error: `Máximo de ${FILA_TURBO_MAX} leads por fila.`,
          ok: false,
        },
        { status: 400 },
      );
    }

    const origin = resolveFilaTurboOrigin();
    const cidadePadrao = String(body.cidadePadrao || "").trim();
    const nichoPadrao = String(body.nichoPadrao || "").trim();
    const { ensureAfiliadoForUser } = await import("@/lib/saas/afiliados-server");
    const { afiliado } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
    });
    const refCode = afiliado.codigo;
    const { validateOfferImp } = await import("@/lib/security/partnerGuard");
    const setupRaw = body.setupFee ?? body.setup_fee;
    const domainType =
      String(body.domainType || body.domain_type || "free") === "paid"
        ? "paid"
        : "free";
    if (setupRaw !== undefined && setupRaw !== null && String(setupRaw) !== "") {
      const impCheck = validateOfferImp(setupRaw, domainType);
      if (!impCheck.ok) {
        return NextResponse.json(
          { error: impCheck.error || "Implantação inválida.", ok: false },
          { status: 400 },
        );
      }
    }
    const pricing = resolveAffiliateCustomPricing({
      domainType,
      setupFee: setupRaw,
    });
    const precoLabel = formatAffiliatePricingWhatsApp(pricing);

    const items: FilaTurboItem[] = [];

    for (let i = 0; i < leadsRaw.length; i++) {
      const raw = leadsRaw[i]!;
      const key = String(raw.key || `lead-${i}`).trim() || `lead-${i}`;
      const source =
        raw.source === "concorrencia" ? "concorrencia" : "hunter";
      const nome = String(raw.nome || "").trim() || `Lead ${i + 1}`;
      const cidade =
        String(raw.cidade || "").trim() || cidadePadrao || undefined;
      const telefone = String(raw.telefone || "").trim();
      const nicho = String(raw.nicho || "").trim() || nichoPadrao;
      try {
        let previewUrl = "";
        let previaSlug = "";
        let nomeEmpresa = nome;
        let phoneOut = telefone;

        const previa = await createHunterPrevia({
          userId: user.id,
          email: user.email || "",
          nome,
          cidade,
          telefone,
          nicho,
          domainType: pricing.domainType,
          setupFee: pricing.setupFee,
        });
        previewUrl = absolutePreviaUrl(previa.link_previa, origin);
        previaSlug = previa.slug;
        nomeEmpresa = previa.nome_empresa;
        phoneOut = telefone || previa.whatsapp || "";

        if (!previewUrl.startsWith("http")) {
          previewUrl = absolutePreviaUrl(previewUrl, origin);
        }
        if (refCode && previewUrl) {
          try {
            const u = new URL(previewUrl);
            if (!u.searchParams.get("ref")) {
              u.searchParams.set("ref", refCode);
              previewUrl = u.toString();
            }
          } catch {
            /* keep as-is */
          }
        }

        const message = buildFilaTurboMessage({
          nome: nomeEmpresa,
          cidade,
          link: previewUrl,
          variantIndex: i,
          precoLabel,
        });
        const whatsappLink = buildWaMeLink(phoneOut, message);

        items.push({
          key,
          source,
          nome: nomeEmpresa,
          telefone: waDigitsFila(phoneOut),
          previewUrl,
          message,
          whatsappLink,
          previaSlug,
          variantIndex: i,
          ok: true,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Falha ao gerar prévia.";
        items.push({
          key,
          source,
          nome,
          telefone: waDigitsFila(telefone),
          previewUrl: "",
          message: "",
          whatsappLink: "",
          variantIndex: i,
          ok: false,
          error: message,
        });
      }
    }

    const okCount = items.filter((x) => x.ok).length;
    return NextResponse.json({
      ok: okCount > 0,
      origin,
      count: okCount,
      total: items.length,
      items,
      tip: "Envie 15–30 mensagens por dia, preferencialmente entre 14h e 17h.",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha na Fila Turbo.";
    return NextResponse.json({ error: message, ok: false }, { status: 500 });
  }
}

async function createHunterPrevia(opts: {
  userId: string;
  email: string;
  nome: string;
  cidade?: string;
  telefone?: string;
  nicho?: string;
  domainType?: string;
  setupFee?: number;
}) {
  const nichoId = parseNichoPreviaId(opts.nicho);
  const nicheMeta = NICHOS_PREVIA.find((n) => n.id === nichoId);
  const palette =
    PALETAS_ALTA_CONVERSAO.find((p) => p.id === nicheMeta?.paletaPreset) ||
    PALETAS_ALTA_CONVERSAO[0]!;

  const { previa } = await createPreviaRapida({
    userId: opts.userId,
    email: opts.email,
    nomeEmpresa: opts.nome,
    nichoId,
    paletaPreset: palette.id,
    corPrimaria: palette.primary,
    corSecundaria: palette.secondary,
    whatsapp: opts.telefone || undefined,
    cidade: opts.cidade,
    domainType: opts.domainType,
    setupFee: opts.setupFee,
  });
  return previa;
}
