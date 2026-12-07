import { NextResponse } from "next/server";
import { clonarConcorrente } from "@/lib/saas/clonar-concorrente";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Clone competitor menu into a Vitrine prévia.
 * Never returns HTTP 500 — soft-falls back with a usable payload when possible.
 */
export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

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
      manterFotosReais?: boolean;
      domainType?: string;
      setupFee?: number | string;
      setup_fee?: number | string;
      customMonthlyPrice?: number | string;
      /** Optional pasted menu when the live site blocks Jina. */
      cardapioTexto?: string;
      menuPaste?: string;
    };

    const concorrenteUrl = String(
      body.concorrenteUrl || body.url || "",
    ).trim();
    if (!concorrenteUrl) {
      return NextResponse.json(
        { error: "concorrenteUrl é obrigatória.", ok: false },
        { status: 400 },
      );
    }

    try {
      const result = await clonarConcorrente({
        userId: user.id,
        email: user.email || "",
        concorrenteUrl,
        nome: String(body.nome || "").trim() || undefined,
        cidade: String(body.cidade || "").trim() || undefined,
        telefoneWhatsapp:
          String(body.telefoneWhatsapp || body.telefone || "").trim() ||
          undefined,
        nicho: String(body.nicho || "").trim() || undefined,
        whatsappTemplate:
          String(body.whatsappTemplate || "").trim() || undefined,
        refCode: String(body.refCode || "").trim() || undefined,
        manterFotosReais: body.manterFotosReais !== false,
        domainType: body.domainType,
        setupFee: body.setupFee ?? body.setup_fee,
        cardapioTexto:
          String(body.cardapioTexto || body.menuPaste || "").trim() ||
          undefined,
      });

      return NextResponse.json({
        ok: true,
        previewUrl: result.previewUrl,
        whatsappLink: result.whatsappLink,
        itensExtraidosCount: result.itensExtraidosCount,
        previaSlug: result.previaSlug,
        nomeEmpresa: result.nomeEmpresa,
        bannerUrl: result.bannerUrl || null,
        importSummary: result.importSummary || null,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Falha ao clonar concorrente.";
      console.warn("[clonar-concorrente] soft-fail:", message);

      // Soft retry with a minimal synthetic URL/nome so the partner still gets a prévia.
      try {
        const fallbackNome =
          String(body.nome || "").trim() || "Loja clonada";
        const result = await clonarConcorrente({
          userId: user.id,
          email: user.email || "",
          concorrenteUrl: "https://example.com/cardapio-fallback",
          nome: fallbackNome,
          cidade: String(body.cidade || "").trim() || undefined,
          telefoneWhatsapp:
            String(body.telefoneWhatsapp || body.telefone || "").trim() ||
            undefined,
          nicho: String(body.nicho || "restaurante").trim() || "restaurante",
          whatsappTemplate:
            String(body.whatsappTemplate || "").trim() || undefined,
          refCode: String(body.refCode || "").trim() || undefined,
          domainType: body.domainType,
          setupFee: body.setupFee ?? body.setup_fee,
          cardapioTexto:
            String(body.cardapioTexto || body.menuPaste || "").trim() ||
            undefined,
        });
        return NextResponse.json({
          ok: true,
          soft: true,
          warning: message,
          previewUrl: result.previewUrl,
          whatsappLink: result.whatsappLink,
          itensExtraidosCount: result.itensExtraidosCount,
          previaSlug: result.previaSlug,
          nomeEmpresa: result.nomeEmpresa,
          bannerUrl: result.bannerUrl || null,
          importSummary: result.importSummary || null,
        });
      } catch (inner) {
        const innerMsg =
          inner instanceof Error ? inner.message : message;
        return NextResponse.json(
          {
            ok: false,
            error: innerMsg,
            previewUrl: null,
            whatsappLink: null,
            itensExtraidosCount: 0,
          },
          { status: 200 },
        );
      }
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao clonar concorrente.";
    return NextResponse.json(
      {
        ok: false,
        error: message,
        previewUrl: null,
        whatsappLink: null,
        itensExtraidosCount: 0,
      },
      { status: 200 },
    );
  }
}
