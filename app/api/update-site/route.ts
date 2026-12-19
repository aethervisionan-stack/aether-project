import { NextResponse } from "next/server";
import {
  normalizeCatalogo,
  parseModoPrincipal,
  parseRecursos,
  parseTemplateLoja,
  tipoSiteFromModo,
  type CatalogoProduto,
} from "@/lib/saas/commerce";
import {
  inferTipoDominioFromFqdn,
  isReservedPlatformSubdomain,
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
} from "@/lib/saas/domain";
import { isStorefrontSlugAvailable } from "@/lib/saas/store-seo";
import {
  estiloToTemplateLoja,
  parseCategoriasOrdem,
  parseEstiloVisual,
} from "@/lib/saas/estilo-visual";
import {
  buildOwnerStoragePath,
  ensureSiteImagesBucket,
  resolveImageUrl,
} from "@/lib/saas/site-images";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
import { stampStoreMedia, storeMediaColumns } from "@/lib/saas/store-media";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    const supabase = getSupabaseAdmin();

    let id = "";
    let conteudoPartial: Partial<ConteudoSite> = {};
    let imagensUrls: string[] | undefined;
    let nomeEmpresa: string | undefined;
    let whatsapp: string | undefined;
    let cidade: string | undefined;
    let dominio: string | undefined;
    const catalogPhotoByIndex = new Map<number, string>();
    const newGalleryFiles: { buffer: Buffer; contentType: string; name: string }[] =
      [];
    let bannerUrl: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      id = String(form.get("id") || "").trim();
      const rawConteudo = String(form.get("conteudo_json") || "");
      if (rawConteudo) {
        try {
          conteudoPartial = JSON.parse(rawConteudo) as Partial<ConteudoSite>;
        } catch {
          return NextResponse.json(
            {
              error:
                "Os dados do site estão inválidos. Recarregue a página e tente de novo.",
            },
            { status: 400 },
          );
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
      const ne = String(form.get("nome_empresa") || "").trim();
      const wa = String(form.get("whatsapp") || "").trim();
      const ci = String(form.get("cidade") || "").trim();
      const dom = String(form.get("dominio") || "").trim();
      if (ne) nomeEmpresa = ne;
      if (wa) whatsapp = wa;
      if (ci) cidade = ci;
      if (dom) dominio = dom;

      const bucket = await ensureSiteImagesBucket(supabase);
      const storageEnabled = bucket.ok;
      const authUser = await getSupabaseAuthUser();
      let ownerId = authUser?.id || "";
      if (!ownerId && id) {
        const { data: owned } = await supabase
          .from("sites")
          .select("owner_id")
          .eq("id", id)
          .maybeSingle();
        ownerId = String(
          (owned as { owner_id?: string | null } | null)?.owner_id || "",
        ).trim();
      }
      const siteKey = id || `edit-${Date.now()}-${slugify(ne || "site")}`;

      for (const file of form
        .getAll("imagens")
        .filter((f): f is File => f instanceof File && f.size > 0)
        .slice(0, 5)) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const { assertSafeUpload } = await import("@/lib/security/uploadGuard");
        const safe = assertSafeUpload({
          buffer,
          filename: file.name,
          declaredType: file.type,
        });
        newGalleryFiles.push({
          buffer,
          contentType: safe.mime,
          name: file.name,
        });
      }

      for (const [key, value] of form.entries()) {
        const match = /^catalogoImagem_(\d+)$/.exec(key);
        if (!match || !(value instanceof File) || value.size <= 0) continue;
        const index = Number.parseInt(match[1], 10);
        const ext = value.name.split(".").pop()?.toLowerCase() || "jpg";
        const buffer = Buffer.from(await value.arrayBuffer());
        const { assertSafeUpload } = await import("@/lib/security/uploadGuard");
        const safe = assertSafeUpload({
          buffer,
          filename: value.name,
          declaredType: value.type,
        });
        const resolved = await resolveImageUrl({
          supabase,
          buffer,
          contentType: safe.mime,
          path: buildOwnerStoragePath({
            ownerId,
            siteId: siteKey,
            filename: `catalog-${index}-${Date.now()}.${ext}`,
          }),
          storageEnabled,
        });
        catalogPhotoByIndex.set(index, resolved.url);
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
          backgroundFile.type === "image/gif" || /\.gif$/i.test(backgroundFile.name);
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
            : { background_type: "photo" as const, background_video_url: "" }),
        };
      }

      if (newGalleryFiles.length) {
        const urls: string[] = Array.isArray(imagensUrls) ? [...imagensUrls] : [];
        for (let i = 0; i < newGalleryFiles.length; i++) {
          const file = newGalleryFiles[i];
          const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
          const resolved = await resolveImageUrl({
            supabase,
            buffer: file.buffer,
            contentType: file.contentType,
            path: buildOwnerStoragePath({
              ownerId,
              siteId: siteKey,
              filename: `gallery-${Date.now()}-${i}.${ext}`,
            }),
            storageEnabled,
          });
          urls.push(resolved.url);
        }
        imagensUrls = urls.slice(0, 8);
      }
    } else {
      const body = (await request.json()) as {
        id?: string;
        conteudo_json?: Partial<ConteudoSite>;
        imagens_urls?: string[];
        nome_empresa?: string;
        whatsapp?: string;
        cidade?: string;
        dominio?: string;
      };
      id = String(body.id || "").trim();
      conteudoPartial = body.conteudo_json || {};
      if (Array.isArray(body.imagens_urls)) {
        imagensUrls = body.imagens_urls.map(String);
      }
      if (body.nome_empresa?.trim()) nomeEmpresa = body.nome_empresa.trim();
      if (body.whatsapp?.trim()) whatsapp = body.whatsapp.trim();
      if (body.cidade?.trim()) cidade = body.cidade.trim();
      if (body.dominio?.trim()) dominio = body.dominio.trim();
    }

    if (
      typeof conteudoPartial.background_url === "string" &&
      conteudoPartial.background_url.startsWith("blob:")
    ) {
      delete conteudoPartial.background_url;
    }
    if (
      typeof conteudoPartial.background_video_url === "string" &&
      conteudoPartial.background_video_url.startsWith("blob:")
    ) {
      delete conteudoPartial.background_video_url;
    }

    if (!id) {
      return NextResponse.json(
        { error: "Identificador do site ausente. Recarregue a prévia." },
        { status: 400 },
      );
    }

    const { resolveOwnerSiteId } = await import("@/lib/security/ownerAuth");
    const owner = await resolveOwnerSiteId(id);
    if ("error" in owner) {
      return NextResponse.json({ error: owner.error }, { status: owner.status });
    }

    const { data: existing, error: fetchError } = await supabase
      .from("sites")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        {
          error:
            fetchError?.message ||
            "Não encontramos este site. Gere uma nova prévia.",
        },
        { status: 404 },
      );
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

    const modo = parseModoPrincipal(
      conteudoPartial.modoPrincipal ?? merged.modoPrincipal,
    );
    const estiloVisual = parseEstiloVisual(
      conteudoPartial.estiloVisual ?? merged.estiloVisual,
    );
    const templateLoja =
      conteudoPartial.estiloVisual != null
        ? estiloToTemplateLoja(estiloVisual)
        : parseTemplateLoja(
            conteudoPartial.templateLoja ?? merged.templateLoja,
          );
    const categoriasOrdem = (() => {
      const explicit = parseCategoriasOrdem(
        conteudoPartial.categoriasOrdem ?? merged.categoriasOrdem,
      );
      if (explicit.length) return explicit;
      return merged.categoriasOrdem;
    })();
    const { sanitizePlainText } = await import("@/lib/security/sanitize");
    let catalogo: CatalogoProduto[] = normalizeCatalogo(
      conteudoPartial.catalogo ?? merged.catalogo,
    ).map((item) => ({
      ...item,
      nome: sanitizePlainText(item.nome, 120),
      descricao: sanitizePlainText(item.descricao, 500),
    }));
    if (nomeEmpresa) nomeEmpresa = sanitizePlainText(nomeEmpresa, 120);

    if (catalogPhotoByIndex.size > 0) {
      catalogo = catalogo.map((item, index) => {
        const url = catalogPhotoByIndex.get(index);
        return url ? { ...item, imagemUrl: url, photoUrl: url } : item;
      });
    }

    const resolvedHero =
      bannerUrl ||
      String(
        conteudoPartial.hero_photo_url ?? merged.hero_photo_url ?? "",
      ).trim();

    const conteudo: ConteudoSite = {
      ...merged,
      modoPrincipal: modo,
      templateLoja,
      estiloVisual,
      categoriasOrdem,
      hero_photo_url: resolvedHero,
      useLogoPalette:
        conteudoPartial.useLogoPalette !== undefined
          ? Boolean(conteudoPartial.useLogoPalette)
          : merged.useLogoPalette,
      tipoSite: tipoSiteFromModo(modo),
      recursosVendas:
        modo === "loja"
          ? Array.from(
              new Set([
                ...parseRecursos(merged.recursosVendas).filter((r) => r !== "loja"),
                "loja" as const,
                "galeria_faq" as const,
              ]),
            )
          : parseRecursos(merged.recursosVendas).filter((r) => r !== "loja"),
      catalogo: modo === "loja" ? catalogo : [],
      chavePix:
        modo === "loja"
          ? String(conteudoPartial.chavePix ?? merged.chavePix ?? "").trim()
          : merged.chavePix,
      pixTipo:
        modo === "loja"
          ? String(conteudoPartial.pixTipo ?? merged.pixTipo ?? "")
              .trim()
              .toLowerCase()
          : merged.pixTipo,
      pixTitularNome:
        modo === "loja"
          ? String(
              conteudoPartial.pixTitularNome ?? merged.pixTitularNome ?? "",
            ).trim()
          : merged.pixTitularNome,
      pixCidade:
        modo === "loja"
          ? String(conteudoPartial.pixCidade ?? merged.pixCidade ?? "").trim()
          : merged.pixCidade,
    };
    Object.assign(
      conteudo,
      stampStoreMedia(conteudo, {
        nicho: conteudo.nicho,
        fillDefaults: false,
      }),
    );

    if (bannerUrl) {
      const urls = Array.isArray(imagensUrls)
        ? [...imagensUrls]
        : Array.isArray(existing.imagens_urls)
          ? [...(existing.imagens_urls as string[])]
          : [];
      if (!urls.includes(bannerUrl)) {
        imagensUrls = [...urls, bannerUrl].slice(0, 8);
      }
    }

    const patch: Record<string, unknown> = {
      conteudo_json: conteudo,
    };
    if (modo === "loja" && conteudo.chavePix) {
      patch.pix_chave = conteudo.chavePix;
      if (conteudo.pixTipo) patch.pix_tipo = conteudo.pixTipo;
      if (conteudo.pixTitularNome)
        patch.pix_titular_nome = conteudo.pixTitularNome;
      if (conteudo.pixCidade) patch.pix_cidade = conteudo.pixCidade;
    }
    if (imagensUrls) patch.imagens_urls = imagensUrls;
    if (nomeEmpresa) patch.nome_empresa = nomeEmpresa;
    if (whatsapp) patch.whatsapp = whatsapp;
    if (cidade) patch.cidade = cidade;
    if (dominio) {
      const existingTipo = (
        existing.conteudo_json as { tipo_dominio?: unknown } | null
      )?.tipo_dominio;
      const tipo = conteudoPartial.tipo_dominio
        ? parseTipoDominio(conteudoPartial.tipo_dominio)
        : existingTipo
          ? parseTipoDominio(existingTipo)
          : inferTipoDominioFromFqdn(dominio);
      const storeSlug = sanitizeDomainSlug(dominio) || dominio;
      const { storeSlugError } = await import("@/lib/security/slugGuard");
      const slugError = storeSlugError(storeSlug);
      if (slugError || isReservedPlatformSubdomain(storeSlug)) {
        return NextResponse.json(
          {
            error: `“${storeSlug}” é reservado pela plataforma. Escolha outro endereço.`,
          },
          { status: 400 },
        );
      }
      if (tipo === "subdominio_gratis") {
        const avail = await isStorefrontSlugAvailable(storeSlug, {
          excludeSiteId: id,
        });
        if (!avail.disponivel) {
          return NextResponse.json(
            {
              error:
                avail.mensagem ||
                "Este subdomínio já está em uso. Escolha outro endereço.",
            },
            { status: 409 },
          );
        }
      }
      const fqdn = resolveDominioFqdn(storeSlug, tipo) || dominio;
      if (fqdn) patch.dominio = fqdn;
      if (storeSlug) patch.slug = storeSlug;
      patch.conteudo_json = {
        ...(patch.conteudo_json as object),
        tipo_dominio: tipo,
      };
    }

    let { data, error } = await supabase
      .from("sites")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (
      error &&
      /pix_tipo|pix_chave|pix_titular|pix_cidade|column/i.test(
        String(error.message || ""),
      )
    ) {
      const {
        pix_tipo: _pt,
        pix_chave: _pc,
        pix_titular_nome: _pn,
        pix_cidade: _pci,
        ...jsonPatch
      } = patch;
      const retry = await supabase
        .from("sites")
        .update(jsonPatch)
        .eq("id", id)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            "Não foi possível salvar as alterações. Tente de novo.",
        },
        { status: 500 },
      );
    }

    try {
      await supabase
        .from("sites")
        .update(
          storeMediaColumns(
            stampStoreMedia(conteudo, {
              nicho: conteudo.nicho,
              fillDefaults: false,
            }),
          ),
        )
        .eq("id", id);
    } catch {
      /* Optional columns until supabase_healthcheck.sql is applied. */
    }

    return NextResponse.json({
      id: data.id,
      site: data,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Erro ao atualizar o site. Tente novamente.";
    const status = /arquivo|jpeg|png|webp|gif|pdf|8 MB|bloqueado/i.test(message)
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
