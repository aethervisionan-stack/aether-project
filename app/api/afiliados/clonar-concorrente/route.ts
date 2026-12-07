import { NextResponse } from "next/server";
import { clonarConcorrente } from "@/lib/saas/clonar-concorrente";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Clone competitor menu into a Vitrine prévia.
 * Never returns HTTP 500 — soft-falls back with a usable payload when possible.
 * Accepts URL and/or rawMenuText (Ctrl+A) and/or rawHtml (Ctrl+U).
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
      /** Ctrl+A text paste */
      cardapioTexto?: string;
      menuPaste?: string;
      rawMenuText?: string;
      /** Ctrl+U HTML source paste */
      rawHtml?: string;
      htmlPaste?: string;
      htmlSource?: string;
      mode?: "text" | "html" | "link" | "paste";
    };

    const rawMenuText = String(
      body.rawMenuText || body.cardapioTexto || body.menuPaste || "",
    ).trim();
    const rawHtml = String(
      body.rawHtml || body.htmlPaste || body.htmlSource || "",
    ).trim();
    const concorrenteUrl = String(
      body.concorrenteUrl || body.url || "",
    ).trim();

    if (!concorrenteUrl && rawMenuText.length < 40 && rawHtml.length < 80) {
      return NextResponse.json(
        {
          error:
            "Informe concorrenteUrl, cole o texto (Ctrl+A, mín. 40 chars) ou o HTML (Ctrl+U, mín. 80 chars).",
          ok: false,
          needsPaste: true,
          pasteHint:
            "Seção A: Ctrl+A → Ctrl+C → Gerar Loja Completa · Seção B: Ctrl+U → copiar HTML → Clonar Loja+Fotos Originais.",
        },
        { status: 400 },
      );
    }

    try {
      const result = await clonarConcorrente({
        userId: user.id,
        email: user.email || "",
        concorrenteUrl: concorrenteUrl || undefined,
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
        cardapioTexto: rawMenuText || undefined,
        rawMenuText: rawMenuText || undefined,
        rawHtml: rawHtml || undefined,
        htmlPaste: rawHtml || undefined,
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
        needsPaste: Boolean(result.needsPaste),
        pasteHint: result.pasteHint || null,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Falha ao clonar concorrente.";
      console.warn("[clonar-concorrente] soft-fail:", message);

      try {
        const fallbackNome =
          String(body.nome || "").trim() || "Loja clonada";
        const result = await clonarConcorrente({
          userId: user.id,
          email: user.email || "",
          concorrenteUrl:
            concorrenteUrl || "https://example.com/cardapio-fallback",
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
          cardapioTexto: rawMenuText || undefined,
          rawMenuText: rawMenuText || undefined,
          rawHtml: rawHtml || undefined,
          htmlPaste: rawHtml || undefined,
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
          needsPaste: Boolean(result.needsPaste) || (!rawMenuText && !rawHtml),
          pasteHint:
            result.pasteHint ||
            "Site bloqueou o clone. Use Seção A (texto) ou Seção B (HTML).",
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
            needsPaste: true,
            pasteHint:
              "Seção A: Ctrl+A → Gerar Loja Completa · Seção B: Ctrl+U → Clonar Loja+Fotos Originais.",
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
        needsPaste: true,
      },
      { status: 200 },
    );
  }
}
