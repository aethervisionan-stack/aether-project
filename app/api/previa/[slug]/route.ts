import { NextResponse } from "next/server";
import {
  normalizeCatalogo,
  type CatalogoProduto,
} from "@/lib/saas/commerce";
import { isPaletaPreset, paletteFromPreset } from "@/lib/saas/personalization";
import { isStatusPrevia, STATUS_PREVIA } from "@/lib/saas/previas";
import { loadPreviaBySlug } from "@/lib/saas/previas-server";
import {
  ensureSiteImagesBucket,
  resolveImageUrl,
} from "@/lib/saas/site-images";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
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
    const folder = `previa-${existing.id}-${Date.now()}`;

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
          path: `${folder}/logo-${Date.now()}.${ext}`,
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
          path: `${folder}/banner-${Date.now()}.${ext}`,
          storageEnabled,
        });
        bannerUrl = resolved.url;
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
          path: `${folder}/item-${index}-${Date.now()}.${ext}`,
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

    const conteudo: ConteudoSite = {
      ...merged,
      headline,
      subheadline,
      catalogo,
      hero_photo_url: String(
        conteudoPartial.hero_photo_url || merged.hero_photo_url || "",
      ).trim(),
      previa_slug:
        String(merged.previa_slug || "").trim() ||
        slugify(nomeEmpresa) ||
        existing.id,
      is_previa: true,
    };

    // Keep preview status until official publish CTA (Stripe).
    const keepPreview = isStatusPrevia(existing.status_pagamento);
    const patch: Record<string, unknown> = {
      nome_empresa: nomeEmpresa,
      whatsapp,
      cidade,
      imagens_urls: imagensUrls,
      conteudo_json: conteudo,
    };
    if (keepPreview) {
      patch.status_pagamento = STATUS_PREVIA;
    }

    const { data, error } = await supabase
      .from("sites")
      .update(patch)
      .eq("id", existing.id)
      .select(
        "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
      )
      .single();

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

    const site: SiteRecord = {
      ...(data as SiteRecord),
      imagens_urls: Array.isArray(data.imagens_urls) ? data.imagens_urls : [],
      conteudo_json: withContentDefaults(
        (data as SiteRecord).conteudo_json,
        {
          cidade: (data as SiteRecord).cidade,
          estilo: (data as SiteRecord).estilo,
        },
      ),
    };

    return NextResponse.json({
      ok: true,
      toast: "✓ Alterações salvas na sua prévia",
      site,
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
