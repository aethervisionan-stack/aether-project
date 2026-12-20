import { NextResponse } from "next/server";
import {
  formatAffiliatePricingWhatsApp,
  resolveAffiliateCustomPricing,
} from "@/lib/saas/afiliados";
import { OFFICIAL_APP_URL } from "@/lib/saas/fila-turbo";
import { NICHOS_PREVIA, parseNichoPreviaId } from "@/lib/saas/previas";
import { createPreviaRapida } from "@/lib/saas/previas-server";
import { PALETAS_ALTA_CONVERSAO } from "@/lib/saas/personalization";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

function resolveOrigin(): string {
  const candidates = [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL];
  for (const raw of candidates) {
    const v = String(raw || "")
      .trim()
      .replace(/\/$/, "");
    if (v.startsWith("http") && !/localhost|127\.0\.0\.1/i.test(v)) return v;
  }
  return OFFICIAL_APP_URL;
}

/**
 * Legacy path kept for Fila Turbo / older clients.
 * Scraping (URL / Ctrl+A / Ctrl+U) was removed — creates a niche template site.
 */
export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const { enforceHunterDailyQuota, hunterBuscaIlimitada } = await import(
      "@/lib/security/partnerQuota"
    );
    const unlimited = await hunterBuscaIlimitada(request, user.email);
    const quotaBlocked = await enforceHunterDailyQuota(user.id, { unlimited });
    if (quotaBlocked) return quotaBlocked;

    const body = (await request.json().catch(() => ({}))) as {
      concorrenteUrl?: string;
      url?: string;
      nome?: string;
      cidade?: string;
      telefoneWhatsapp?: string;
      telefone?: string;
      nicho?: string;
      whatsappTemplate?: string;
      refCode?: string;
      domainType?: string;
      setupFee?: number | string;
      setup_fee?: number | string;
      cardapioTexto?: string;
      menuPaste?: string;
      rawMenuText?: string;
      rawHtml?: string;
      htmlPaste?: string;
      htmlSource?: string;
      mode?: string;
    };

    const scrapeAttempt =
      Boolean(String(body.rawMenuText || body.cardapioTexto || body.menuPaste || "").trim()) ||
      Boolean(String(body.rawHtml || body.htmlPaste || body.htmlSource || "").trim()) ||
      Boolean(String(body.concorrenteUrl || body.url || "").trim()) ||
      body.mode === "text" ||
      body.mode === "html" ||
      body.mode === "link" ||
      body.mode === "paste";

    const nome =
      String(body.nome || "").trim() ||
      (scrapeAttempt ? "" : "") ||
      "Loja Modelo";
    if (!String(body.nome || "").trim() && scrapeAttempt) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Clone por URL/texto/HTML foi desativado. Use Criar Site Modelo com o nicho selecionado.",
          needsPaste: false,
          pasteHint: null,
        },
        { status: 400 },
      );
    }

    const nichoId = parseNichoPreviaId(body.nicho);
    const nicheMeta = NICHOS_PREVIA.find((n) => n.id === nichoId);
    const palette =
      PALETAS_ALTA_CONVERSAO.find((p) => p.id === nicheMeta?.paletaPreset) ||
      PALETAS_ALTA_CONVERSAO[0]!;
    const { validateOfferImp } = await import("@/lib/security/partnerGuard");
    const setupRaw = body.setupFee ?? body.setup_fee;
    const domainType =
      String(body.domainType || "free") === "paid" ? "paid" : "free";
    if (setupRaw !== undefined && setupRaw !== null && String(setupRaw) !== "") {
      const impCheck = validateOfferImp(setupRaw, domainType);
      if (!impCheck.ok) {
        return NextResponse.json(
          { error: impCheck.error || "Implantação inválida." },
          { status: 400 },
        );
      }
    }
    const pricing = resolveAffiliateCustomPricing({
      domainType,
      setupFee: setupRaw,
    });

    const { previa } = await createPreviaRapida({
      userId: user.id,
      email: user.email || "",
      nomeEmpresa: String(body.nome || "").trim() || "Loja Modelo",
      nichoId,
      paletaPreset: palette.id,
      corPrimaria: palette.primary,
      corSecundaria: palette.secondary,
      whatsapp:
        String(body.telefoneWhatsapp || body.telefone || "").trim() ||
        undefined,
      cidade: String(body.cidade || "").trim() || undefined,
      domainType: pricing.domainType,
      setupFee: pricing.setupFee,
    });

    const origin = resolveOrigin();
    let previewUrl = String(previa.link_previa || "");
    if (previewUrl && !previewUrl.startsWith("http")) {
      previewUrl = `${origin}${previewUrl.startsWith("/") ? "" : "/"}${previewUrl}`;
    }
    const refCode = String(body.refCode || "").trim();
    if (refCode && previewUrl) {
      try {
        const u = new URL(previewUrl);
        if (!u.searchParams.get("ref")) {
          u.searchParams.set("ref", refCode);
          previewUrl = u.toString();
        }
      } catch {
        /* keep */
      }
    }

    const template =
      String(body.whatsappTemplate || "").trim() ||
      `Oi, {{nome}}! Tudo bem?\n\nMontei um site modelo da {{nome}} em {{cidade}}.\n\n👉 {{link}}\n\nHoje você paga só a criação; R$ 70/mês só após 30 dias (0% por pedido). Quer ver no celular?`;
    const cidade = String(body.cidade || previa.cidade || "sua cidade").trim();
    const msg = template
      .replace(/\{\{nome\}\}/gi, previa.nome_empresa)
      .replace(/\{\{cidade\}\}/gi, cidade)
      .replace(/\{\{link\}\}/gi, previewUrl)
      .replace(
        /\{\{preco\}\}/gi,
        formatAffiliatePricingWhatsApp(pricing),
      );
    const phone = String(previa.whatsapp || body.telefoneWhatsapp || body.telefone || "")
      .replace(/\D/g, "");
    const digits = phone
      ? phone.startsWith("55")
        ? phone
        : `55${phone}`
      : "";
    const whatsappLink = digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;

    const catalogLen = Array.isArray(
      (previa as { conteudo_json?: { catalogo?: unknown[] } }).conteudo_json
        ?.catalogo,
    )
      ? ((previa as { conteudo_json?: { catalogo?: unknown[] } }).conteudo_json
          ?.catalogo?.length ?? 0)
      : nicheMeta?.catalogo?.length || 5;

    return NextResponse.json({
      ok: true,
      previewUrl,
      whatsappLink,
      itensExtraidosCount: catalogLen,
      previaSlug: previa.slug,
      nomeEmpresa: previa.nome_empresa,
      bannerUrl: null,
      importSummary: {
        fonte: "template-nicho",
        comFotoReal: 0,
        comFotoGerada: catalogLen,
        bannerOk: true,
        grounded: false,
      },
      needsPaste: false,
      pasteHint: null,
      mode: "template",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao criar site modelo.";
    return NextResponse.json(
      {
        ok: false,
        error: message,
        previewUrl: null,
        whatsappLink: null,
        itensExtraidosCount: 0,
        needsPaste: false,
        pasteHint: null,
      },
      { status: 200 },
    );
  }
}
