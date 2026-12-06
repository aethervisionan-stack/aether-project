import { NextResponse } from "next/server";
import {
  formatAffiliatePricingWhatsApp,
  resolveAffiliateCustomPricing,
} from "@/lib/saas/afiliados";
import { clonarConcorrente } from "@/lib/saas/clonar-concorrente";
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
 * Batch-generate prévias / clones for Fila Turbo (max 15).
 * Unique WhatsApp variants per store (27% savings / R$ 70). No WA Business API.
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
    const refCode = String(body.refCode || "").trim() || undefined;
    const pricing = resolveAffiliateCustomPricing({
      domainType: body.domainType || body.domain_type || "free",
      customMonthlyPrice:
        body.customMonthlyPrice ?? body.custom_monthly_price ?? 100,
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
      const concorrenteUrl = String(raw.concorrenteUrl || "").trim();

      try {
        let previewUrl = "";
        let previaSlug = "";
        let nomeEmpresa = nome;
        let phoneOut = telefone;

        if (source === "concorrencia" && concorrenteUrl) {
          try {
            const cloned = await clonarConcorrente({
              userId: user.id,
              email: user.email || "",
              concorrenteUrl,
              nome,
              cidade,
              telefoneWhatsapp: telefone || undefined,
              nicho: nicho || undefined,
              refCode,
            });
            previewUrl = cloned.previewUrl;
            previaSlug = cloned.previaSlug;
            nomeEmpresa = cloned.nomeEmpresa || nome;
          } catch (cloneErr) {
            console.warn(
              "[fila-turbo] clone soft-fail → prévia rápida:",
              cloneErr instanceof Error ? cloneErr.message : cloneErr,
            );
            const previa = await createHunterPrevia({
              userId: user.id,
              email: user.email || "",
              nome,
              cidade,
              telefone,
              nicho,
              domainType: pricing.domainType,
              customMonthlyPrice: pricing.customMonthlyPrice,
            });
            previewUrl = absolutePreviaUrl(previa.link_previa, origin);
            previaSlug = previa.slug;
            nomeEmpresa = previa.nome_empresa;
            phoneOut = telefone || previa.whatsapp || "";
          }
        } else {
          const previa = await createHunterPrevia({
            userId: user.id,
            email: user.email || "",
            nome,
            cidade,
            telefone,
            nicho,
            domainType: pricing.domainType,
            customMonthlyPrice: pricing.customMonthlyPrice,
          });
          previewUrl = absolutePreviaUrl(previa.link_previa, origin);
          previaSlug = previa.slug;
          nomeEmpresa = previa.nome_empresa;
          phoneOut = telefone || previa.whatsapp || "";
        }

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
  customMonthlyPrice?: number;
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
    customMonthlyPrice: opts.customMonthlyPrice,
  });
  return previa;
}
