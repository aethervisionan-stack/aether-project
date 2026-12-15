import { NextResponse } from "next/server";
import {
  domainTypeToTipoDominio,
  resolveAffiliateCustomPricing,
} from "@/lib/saas/afiliados";
import {
  normalizeCatalogo,
  type CatalogoProduto,
} from "@/lib/saas/commerce";
import { isPaletaPreset, paletteFromPreset } from "@/lib/saas/personalization";
import { isStatusPrevia, STATUS_PREVIA } from "@/lib/saas/previas";
import { stampStoreMedia, storeMediaColumns } from "@/lib/saas/store-media";
import { loadPreviaBySlug } from "@/lib/saas/previas-server";
import {
  buildOwnerStoragePath,
  ensureSiteImagesBucket,
  resolveImageUrl,
} from "@/lib/saas/site-images";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
import {
  normalizeHex,
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

export const runtime = "nodejs";
export const maxDuration = 60;

type RouteCtx = { params: Promise<{ slug: string }> };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
}

async function loadSiteBySlugOrId(slug: string): Promise<SiteRecord | null> {
  const clean = String(slug || "")
    .trim()
    .toLowerCase();
  if (!clean) return null;

  const bySlug = await loadPreviaBySlug(clean);
  if (bySlug) return bySlug;

  if (!UUID_RE.test(clean)) return null;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select(
        "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
      )
      .eq("id", clean)
      .maybeSingle();
    if (error || !data) return null;
    const record = data as SiteRecord;
    return {
      ...record,
      imagens_urls: Array.isArray(record.imagens_urls)
        ? record.imagens_urls
        : [],
      conteudo_json: withContentDefaults(record.conteudo_json, {
        cidade: record.cidade,
        estilo: record.estilo,
      }),
    };
  } catch {
    return null;
  }
}

export async function GET(_request: Request, ctx: RouteCtx) {
  const { slug } = await ctx.params;
  const site = await loadSiteBySlugOrId(slug);
  if (!site) {
    return NextResponse.json({ error: "Prévia não encontrada." }, { status: 404 });
  }
  return NextResponse.json({ site });
}

export async function PATCH(request: Request, ctx: RouteCtx) {
  try {
    const { slug } = await ctx.params;
    const existing = await loadSiteBySlugOrId(slug);
    if (!existing) {
      return NextResponse.json(
        { error: "Prévia não encontrada. Confira o link e tente de novo." },
        { status: 404 },
      );
    }

    const supabase = getSupabaseAdmin();
    const contentType = request.headers.get("content-type") || "";

    let nomeEmpresa = existing.nome_empresa;
    let whatsapp = existing.whatsapp;
    let cidade = existing.cidade;
    let imagensUrls = Array.isArray(existing.imagens_urls)
      ? [...existing.imagens_urls]
      : [];
    let conteudoPartial: Partial<ConteudoSite> = {};
    let catalogoOverride: CatalogoProduto[] | undefined;
    const catalogPhotoByIndex = new Map<number, string>();
    let logoUrl: string | undefined;
    let bannerUrl: string | undefined;

    const bucket = await ensureSiteImagesBucket(supabase);
    const storageEnabled = bucket.ok;
    const authUser = await getSupabaseAuthUser();
    const ownerId =
      authUser?.id ||
      String(
        (existing as { owner_id?: string | null }).owner_id || "",
      ).trim();
    const siteKey = String(existing.id || `previa-${Date.now()}`);

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const ne = String(form.get("nome_empresa") || "").trim();
      const wa = String(form.get("whatsapp") || "").trim();
      const ci = String(form.get("cidade") || "").trim();
      if (ne) nomeEmpresa = ne;
      if (wa) whatsapp = wa;
      if (ci) cidade = ci;

      const rawConteudo = String(form.get("conteudo_json") || "");
      if (rawConteudo) {
        try {
          conteudoPartial = JSON.parse(rawConteudo) as Partial<ConteudoSite>;
        } catch {
          return NextResponse.json(
            { error: "Dados da prévia inválidos. Recarregue e tente de novo." },
            { status: 400 },
          );
        }
      }

      const rawCatalogo = String(form.get("catalogo") || "");
      if (rawCatalogo) {
        try {
          catalogoOverride = normalizeCatalogo(JSON.parse(rawCatalogo), {
            nomeEmpresa,
          });
        } catch {
          /* ignore invalid catalog payload */
        }
      }

      const rawImagens = String(form.get("imagens_urls") || "");
      if (rawImagens) {
        try {
          const parsed = JSON.parse(rawImagens);
          if (Array.isArray(parsed)) imagensUrls = parsed.map(String);
        } catch {
          /* ignore */
        }
      }

      const logoFile = form.get("logo");
      if (logoFile instanceof File && logoFile.size > 0) {
        const buffer = Buffer.from(await logoFile.arrayBuffer());
        const ext = logoFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const resolved = await resolveImageUrl({
          supabase,
          buffer,
          contentType: logoFile.type || "image/jpeg",
          path: buildOwnerStoragePath({
            ownerId,
            siteId: siteKey,
            filename: `logo-${Date.now()}.${ext}`,
          }),
          storageEnabled,
        });
        logoUrl = resolved.url;
      }

      const bannerFile = form.get("banner");
      if (bannerFile instanceof File && bannerFile.size > 0) {
        const buffer = Buffer.from(await bannerFile.arrayBuffer());
        const ext = bannerFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const resolved = await resolveImageUrl({
          supabase,
          buffer,
          contentType: bannerFile.type || "image/jpeg",
          path: buildOwnerStoragePath({
            ownerId,
            siteId: siteKey,
            filename: `banner-${Date.now()}.${ext}`,
          }),
          storageEnabled,
        });
        bannerUrl = resolved.url;
      }

      const backgroundFile = form.get("background");
      if (backgroundFile instanceof File && backgroundFile.size > 0) {
        const buffer = Buffer.from(await backgroundFile.arrayBuffer());
        const ext =
          backgroundFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const isVideo =
          backgroundFile.type.startsWith("video/") ||
          /\.(mp4|webm|mov)$/i.test(backgroundFile.name);
        const isGif =
          backgroundFile.type === "image/gif" ||
          /\.gif$/i.test(backgroundFile.name);
        const resolved = await resolveImageUrl({
          supabase,
          buffer,
          contentType:
            backgroundFile.type || (isVideo ? "video/mp4" : "image/jpeg"),
          path: buildOwnerStoragePath({
            ownerId,
            siteId: siteKey,
            filename: `background-${Date.now()}.${ext}`,
          }),
          storageEnabled,
        });
        conteudoPartial = {
          ...conteudoPartial,
          background_url: resolved.url,
          background_theme:
            String(conteudoPartial.background_theme || "").trim() ||
            (isVideo ? "custom_gif_video" : isGif ? "custom_gif" : "custom_upload"),
          ...(isVideo || isGif
            ? {
                background_video_url: resolved.url,
                background_type: "video" as const,
              }
            : {
                background_video_url: "",
                background_type: "photo" as const,
              }),
        };
      }

      for (const [key, value] of form.entries()) {
        const match = /^catalogoImagem_(\d+)$/.exec(key);
        if (!match || !(value instanceof File) || value.size <= 0) continue;
        const index = Number.parseInt(match[1], 10);
        const ext = value.name.split(".").pop()?.toLowerCase() || "jpg";
        const buffer = Buffer.from(await value.arrayBuffer());
        const resolved = await resolveImageUrl({
          supabase,
          buffer,
          contentType: value.type || "image/jpeg",
          path: buildOwnerStoragePath({
            ownerId,
            siteId: siteKey,
            filename: `item-${index}-${Date.now()}.${ext}`,
          }),
          storageEnabled,
        });
        catalogPhotoByIndex.set(index, resolved.url);
      }
    } else {
      const body = (await request.json()) as {
        nome_empresa?: string;
        whatsapp?: string;
        cidade?: string;
        imagens_urls?: string[];
        logo_url?: string;
        banner_url?: string;
        conteudo_json?: Partial<ConteudoSite>;
        catalogo?: unknown;
        /** Low Ticket pricing (affiliate) */
        domain_type?: string;
        domainType?: string;
        dominio_tipo?: string;
        tipo_dominio?: string;
        setup_fee?: number | string;
        setupFee?: number | string;
        setup_fee_centavos?: number | string;
        setupFeeCentavos?: number | string;
      };
      if (body.nome_empresa?.trim()) nomeEmpresa = body.nome_empresa.trim();
      if (body.whatsapp?.trim()) whatsapp = body.whatsapp.trim();
      if (body.cidade?.trim()) cidade = body.cidade.trim();
      if (Array.isArray(body.imagens_urls)) {
        imagensUrls = body.imagens_urls.map(String);
      }
      if (typeof body.logo_url === "string" && body.logo_url.trim()) {
        logoUrl = body.logo_url.trim();
      }
      if (typeof body.banner_url === "string" && body.banner_url.trim()) {
        bannerUrl = body.banner_url.trim();
      }
      conteudoPartial = body.conteudo_json || {};
      if (body.catalogo !== undefined) {
        catalogoOverride = normalizeCatalogo(body.catalogo, { nomeEmpresa });
      }

      const domainRaw =
        body.domainType ||
        body.domain_type ||
        body.dominio_tipo ||
        body.tipo_dominio ||
        conteudoPartial.domain_type ||
        conteudoPartial.tipo_dominio;
      const setupCentavosRaw =
        body.setupFeeCentavos ?? body.setup_fee_centavos;
      const setupFromCentavos =
        setupCentavosRaw != null && Number.isFinite(Number(setupCentavosRaw))
          ? Number(setupCentavosRaw) / 100
          : undefined;
      const setupRaw =
        body.setupFee ??
        body.setup_fee ??
        setupFromCentavos ??
        conteudoPartial.setup_fee;
      if (domainRaw != null || setupRaw != null) {
        const pricing = resolveAffiliateCustomPricing({
          domainType:
            domainRaw ??
            existing.conteudo_json?.domain_type ??
            existing.conteudo_json?.tipo_dominio ??
            "free",
          setupFee:
            setupRaw ??
            (existing.conteudo_json?.setup_fee >= 0
              ? existing.conteudo_json.setup_fee
              : undefined),
        });
        conteudoPartial = {
          ...conteudoPartial,
          domain_type: pricing.domainType,
          tipo_dominio: pricing.tipoDominio,
          setup_fee: pricing.setupFee,
          custom_monthly_price: pricing.customMonthlyPrice,
          first_month_price: pricing.firstMonthPrice,
          affiliate_setup_profit: pricing.affiliateSetupProfit,
        };
      }
    }

    if (logoUrl) {
      imagensUrls = [logoUrl, ...imagensUrls.filter((u) => u !== logoUrl)].slice(
        0,
        8,
      );
    }
    if (bannerUrl) {
      conteudoPartial = {
        ...conteudoPartial,
        hero_photo_url: bannerUrl,
      };
      if (!imagensUrls.includes(bannerUrl)) {
        imagensUrls = [...imagensUrls, bannerUrl].slice(0, 8);
      }
    }

    // Never persist blob: preview URLs for backgrounds — keep previous public URL.
    if (
      typeof conteudoPartial.background_url === "string" &&
      conteudoPartial.background_url.startsWith("blob:")
    ) {
      const prevBg = String(
        (existing.conteudo_json as ConteudoSite | undefined)?.background_url ||
          "",
      ).trim();
      conteudoPartial = {
        ...conteudoPartial,
        background_url: prevBg.startsWith("blob:") ? "" : prevBg,
      };
    }
    if (
      typeof conteudoPartial.background_video_url === "string" &&
      conteudoPartial.background_video_url.startsWith("blob:")
    ) {
      const prevVideo = String(
        (existing.conteudo_json as ConteudoSite | undefined)
          ?.background_video_url || "",
      ).trim();
      conteudoPartial = {
        ...conteudoPartial,
        background_video_url: prevVideo.startsWith("blob:") ? "" : prevVideo,
      };
    }

    const merged = withContentDefaults(
      {
        ...(existing.conteudo_json as Partial<ConteudoSite>),
        ...conteudoPartial,
      },
      {
        cidade: cidade || existing.cidade,
        estilo: existing.estilo,
      },
    );

    if (
      conteudoPartial.paletaPreset &&
      isPaletaPreset(conteudoPartial.paletaPreset) &&
      conteudoPartial.paletaPreset !== "custom"
    ) {
      const colors = paletteFromPreset(conteudoPartial.paletaPreset);
      merged.paletaPreset = conteudoPartial.paletaPreset;
      merged.corPrimaria = normalizeHex(
        conteudoPartial.corPrimaria || colors.primary,
        colors.primary,
      );
      merged.corSecundaria = normalizeHex(
        conteudoPartial.corSecundaria || colors.secondary,
        colors.secondary,
      );
    } else if (conteudoPartial.corPrimaria || conteudoPartial.corSecundaria) {
      merged.corPrimaria = normalizeHex(
        conteudoPartial.corPrimaria,
        merged.corPrimaria,
      );
      merged.corSecundaria = normalizeHex(
        conteudoPartial.corSecundaria,
        merged.corSecundaria,
      );
    }

    let catalogo = normalizeCatalogo(
      catalogoOverride ?? conteudoPartial.catalogo ?? merged.catalogo,
      { nomeEmpresa },
    );
    if (catalogPhotoByIndex.size > 0) {
      catalogo = catalogo.map((item, index) => {
        const url = catalogPhotoByIndex.get(index);
        return url
          ? { ...item, imagemUrl: url, photoUrl: url }
          : item;
      });
    }

    const headline =
      String(conteudoPartial.headline || "").trim() ||
      nomeEmpresa ||
      merged.headline;
    const subheadline =
      conteudoPartial.subheadline !== undefined
        ? String(conteudoPartial.subheadline || "").trim()
        : merged.subheadline;

    const pricing = resolveAffiliateCustomPricing({
      domainType:
        conteudoPartial.domain_type ||
        conteudoPartial.tipo_dominio ||
        merged.domain_type ||
        merged.tipo_dominio,
      setupFee:
        conteudoPartial.setup_fee ??
        (merged.setup_fee >= 0 ? merged.setup_fee : undefined),
    });

    const pickedBanner =
      bannerUrl ||
      String(conteudoPartial.banner_url ?? conteudoPartial.hero_photo_url ?? "").trim() ||
      merged.banner_url;
    const stampedMedia = stampStoreMedia(
      {
        ...merged,
        hero_photo_url: bannerUrl || String(conteudoPartial.hero_photo_url ?? merged.hero_photo_url ?? "").trim(),
        background_url:
          typeof conteudoPartial.background_url === "string"
            ? conteudoPartial.background_url
            : merged.background_url,
        background_theme:
          conteudoPartial.background_theme || merged.background_theme,
        background_video_url:
          conteudoPartial.background_video_url !== undefined
            ? conteudoPartial.background_video_url
            : merged.background_video_url,
        background_type:
          conteudoPartial.background_type !== undefined
            ? conteudoPartial.background_type
            : merged.background_type,
        poster_url:
          conteudoPartial.poster_url !== undefined
            ? conteudoPartial.poster_url
            : merged.poster_url,
        background_poster_url:
          conteudoPartial.background_poster_url !== undefined
            ? conteudoPartial.background_poster_url
            : merged.background_poster_url,
        banner_url: pickedBanner,
        cover_url: pickedBanner,
      },
      { nicho: merged.nicho, fillDefaults: false },
    );

    const conteudo: ConteudoSite = {
      ...merged,
      ...stampedMedia,
      headline,
      subheadline,
      catalogo,
      hero_photo_url: stampedMedia.hero_photo_url,
      previa_slug:
        String(merged.previa_slug || "").trim() ||
        slugify(nomeEmpresa) ||
        existing.id,
      is_previa: true,
      domain_type: pricing.domainType,
      tipo_dominio:
        pricing.tipoDominio || domainTypeToTipoDominio(pricing.domainType),
      setup_fee: pricing.setupFee,
      custom_monthly_price: pricing.customMonthlyPrice,
      first_month_price: pricing.firstMonthPrice,
      affiliate_setup_profit: pricing.affiliateSetupProfit,
    };

    // Keep preview status until official publish CTA (Stripe).
    const keepPreview = isStatusPrevia(existing.status_pagamento);
    const patch: Record<string, unknown> = {
      nome_empresa: nomeEmpresa,
      whatsapp,
      cidade,
      imagens_urls: imagensUrls,
      conteudo_json: conteudo,
      domain_type: pricing.domainType,
      setup_fee: pricing.setupFee,
      custom_monthly_price: pricing.customMonthlyPrice,
      first_month_price: pricing.firstMonthPrice,
    };
    if (keepPreview) {
      patch.status_pagamento = STATUS_PREVIA;
    }

    let { data, error } = await supabase
      .from("sites")
      .update(patch)
      .eq("id", existing.id)
      .select(
        "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
      )
      .single();

    if (error) {
      const msg = String(error.message || "").toLowerCase();
      if (
        msg.includes("domain_type") ||
        msg.includes("setup_fee") ||
        msg.includes("custom_monthly_price") ||
        msg.includes("first_month_price") ||
        msg.includes("column")
      ) {
        const retry = await supabase
          .from("sites")
          .update({
            nome_empresa: nomeEmpresa,
            whatsapp,
            cidade,
            imagens_urls: imagensUrls,
            conteudo_json: conteudo,
            ...(keepPreview ? { status_pagamento: STATUS_PREVIA } : {}),
          })
          .eq("id", existing.id)
          .select(
            "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
          )
          .single();
        data = retry.data;
        error = retry.error;
      }
    }

    if (error || !data) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            "Não foi possível salvar a prévia. Tente de novo.",
        },
        { status: 500 },
      );
    }

    const mediaColumns = storeMediaColumns(stampedMedia);
    const mediaWrite = await supabase
      .from("sites")
      .update(mediaColumns)
      .eq("id", existing.id);
    if (mediaWrite.error) {
      const msg = String(mediaWrite.error.message || "").toLowerCase();
      if (!msg.includes("column") && !msg.includes("schema cache")) {
        console.error("store media columns", mediaWrite.error.message);
      }
    }

    const site: SiteRecord = {
      ...(data as SiteRecord),
      ...mediaColumns,
      imagens_urls: Array.isArray(data.imagens_urls) ? data.imagens_urls : [],
      conteudo_json: withContentDefaults(conteudo, {
        cidade: (data as SiteRecord).cidade,
        estilo: (data as SiteRecord).estilo,
      }),
    };

    return NextResponse.json({
      ok: true,
      toast: "✓ Alterações salvas na sua prévia",
      site,
      domain_type: pricing.domainType,
      setup_fee: pricing.setupFee,
      setup_fee_centavos: pricing.setupFeeCentavos,
      custom_monthly_price: pricing.customMonthlyPrice,
      first_month_price: pricing.firstMonthPrice,
      affiliate_setup_profit: pricing.affiliateSetupProfit,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Falha ao atualizar a prévia.",
      },
      { status: 500 },
    );
  }
}
