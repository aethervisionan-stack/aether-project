import { NextResponse } from "next/server";
import {
  draftsToCatalog,
  IFOOD_EXPRESS_COLORS,
  normalizeCatalogo,
  parseLayoutTipo,
  parseModoPrincipal,
  parseRecursos,
  tipoSiteFromModo,
  type CatalogoProduto,
  type ManualCatalogDraft,
} from "@/lib/saas/commerce";
import {
  estiloToArquitetura,
  estiloToTemplateLoja,
  parseCategoriasOrdem,
  parseEstiloVisual,
} from "@/lib/saas/estilo-visual";
import { generateSiteContent } from "@/lib/saas/gemini";
import {
  estiloFromArquitetura,
  isArquitetura,
  isObjetivo,
  isPaletaPreset,
  parseModulos,
  paletteFromPreset,
  type ArquiteturaSite,
  type ObjetivoSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import {
  buildOwnerStoragePath,
  ensureSiteImagesBucket,
  resolveImageUrl,
} from "@/lib/saas/site-images";
import {
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
  resolveAffiliateCustomPricing,
  resolveOfficialDirectPricing,
  tipoDominioToDomainType,
} from "@/lib/saas/afiliados";
import {
  isReservedPlatformSubdomain,
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
} from "@/lib/saas/domain";
import { getNichePhotoPack } from "@/lib/saas/niche-photos";
import {
  resolveDemoNicheForPrevia,
  resolvePreviaDemoMedia,
} from "@/lib/saas/previa-demo-media";
import {
  resolveCreateBackground,
  stampStoreMedia,
  storeMediaColumns,
} from "@/lib/saas/store-media";
import { officialNicheLiveBackground } from "@/lib/store-backgrounds";
import { makePreviaSlug, STATUS_PREVIA } from "@/lib/saas/previas";
import { isStorefrontSlugAvailable } from "@/lib/saas/store-seo";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
import { normalizeHex, withContentDefaults } from "@/lib/saas/types";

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
    const { enforceCommerceRateLimit } = await import("@/lib/security/rateLimit");
    const limited = enforceCommerceRateLimit(request, "criar-loja");
    if (limited) return limited;
    const form = await request.formData();

    const nomeEmpresa = String(form.get("nomeEmpresa") || "").trim();
    const whatsapp = String(form.get("whatsapp") || "").trim();
    const cidade = String(form.get("cidade") || "").trim();
    const dominioBase = sanitizeDomainSlug(String(form.get("dominio") || ""));
    if (dominioBase) {
      const { storeSlugError } = await import("@/lib/security/slugGuard");
      const slugError = storeSlugError(dominioBase);
      if (slugError) {
        return NextResponse.json({ error: slugError }, { status: 400 });
      }
    }
    const tipoDominio = parseTipoDominio(
      form.get("tipo_dominio") || form.get("tipoDominio") || "dominio_proprio",
    );
    {
      const { validateOfferImp, resolveOfferDomainType } = await import(
        "@/lib/security/partnerGuard"
      );
      const earlyImp = String(
        form.get("imp") ||
          form.get("setup_fee") ||
          form.get("setupFee") ||
          form.get("setup") ||
          "",
      ).trim();
      const earlyPlano = String(form.get("plano") || "").trim();
      const earlyDomain = earlyPlano
        ? resolveOfferDomainType(earlyPlano)
        : tipoDominioToDomainType(tipoDominio);
      if (earlyImp) {
        const impCheck = validateOfferImp(earlyImp, earlyDomain);
        if (!impCheck.ok) {
          return NextResponse.json(
            { error: impCheck.error || "Implantação inválida." },
            { status: 400 },
          );
        }
      }
    }
    const descricao = String(form.get("descricao") || "").trim();
    const makePrevia =
      String(form.get("make_previa") || form.get("as_previa") || "")
        .trim()
        .toLowerCase() === "1" ||
      String(form.get("make_previa") || form.get("as_previa") || "")
        .trim()
        .toLowerCase() === "true";
    const previaSlug = makePrevia
      ? makePreviaSlug(nomeEmpresa || dominioBase || "loja")
      : "";

    const objetivoRaw = String(form.get("objetivo") || "orcamentos").trim();
    const arquiteturaRaw = String(
      form.get("arquitetura") || "impacto_local",
    ).trim();
    const paletaRaw = String(form.get("paletaPreset") || "vermelho_apetite").trim();
    const corCustom = String(form.get("corPrimaria") || "").trim();
    const corSecundariaRaw = String(form.get("corSecundaria") || "").trim();
    const corFundoRaw = String(
      form.get("corFundo") || form.get("cor_fundo") || "",
    ).trim();
    const useLogoPalette =
      String(form.get("useLogoPalette") || "0").trim() === "1";
    const estiloVisual = parseEstiloVisual(
      String(form.get("estiloVisual") || "").trim(),
    );
    const categoriasRaw = String(form.get("categoriasOrdem") || "[]");
    const modulosRaw = String(form.get("modulos") || "[]");
    const recursosRaw = String(form.get("recursosVendas") || "[]");
    const catalogoRaw = String(form.get("catalogoManual") || "[]");
    const chavePix = String(form.get("chavePix") || "").trim();
    const lojistaCpfCnpj = String(
      form.get("lojistaCpfCnpj") || form.get("lojista_cpf_cnpj") || "",
    )
      .replace(/\D+/g, "")
      .trim();
    const lojistaRazaoSocial = String(
      form.get("lojistaRazaoSocial") || form.get("lojista_razao_social") || "",
    ).trim();
    const lojistaEmail = String(
      form.get("lojistaEmail") || form.get("lojista_email") || "",
    )
      .trim()
      .toLowerCase();
    const asaasWalletIdForm = String(
      form.get("asaasWalletId") ||
        form.get("asaas_wallet_id") ||
        form.get("stripeAccountId") ||
        form.get("stripe_account_id") ||
        "",
    ).trim();
    const modoPrincipal = parseModoPrincipal(
      String(form.get("modoPrincipal") || form.get("tipoSite") || "site"),
    );
    const layoutTipo = parseLayoutTipo(
      form.get("layoutTipo") || form.get("layout_tipo") || "",
    );
    const templateLoja = estiloToTemplateLoja(estiloVisual);
    const tipoSite = tipoSiteFromModo(modoPrincipal);
    const { sanitizeOfferRef, validateOfferImp, resolveOfferDomainType } =
      await import("@/lib/security/partnerGuard");
    const afiliadoRefRaw = sanitizeOfferRef(
      form.get("afiliado_ref") ||
        form.get("afiliadoRef") ||
        form.get("ref") ||
        "",
    );
    let afiliadoRef = afiliadoRefRaw;
    const tokenGateway = String(form.get("tokenGateway") || "").trim();
    const tokenWhatsappApi = String(form.get("tokenWhatsappApi") || "").trim();
    const deliveryModeRaw = String(form.get("delivery_mode") || "")
      .trim()
      .toLowerCase();
    const deliveryMode: "uber_auto" | "own_delivery" | "both" | null =
      deliveryModeRaw === "uber_auto" ||
      deliveryModeRaw === "own_delivery" ||
      deliveryModeRaw === "both"
        ? deliveryModeRaw
        : String(form.get("uberDirectOptIn") || "") === "1" ||
            String(form.get("uberDirectOptIn") || "") === "true"
          ? "uber_auto"
          : null;
    const uberPickupAddress = String(
      form.get("uber_pickup_address") ||
        form.get("pickup_address") ||
        "",
    ).trim();
    const uberPickupPhone = String(
      form.get("uber_pickup_phone") || form.get("pickup_phone") || "",
    ).trim();
    const ownFeeTypeRaw = String(form.get("own_delivery_fee_type") || "fixed")
      .trim()
      .toLowerCase();
    const ownFeeType: "fixed" | "by_neighborhood" | "free" =
      ownFeeTypeRaw === "by_neighborhood" || ownFeeTypeRaw === "free"
        ? ownFeeTypeRaw
        : "fixed";
    const ownFeeCents = Math.max(
      0,
      Math.round(Number(form.get("own_delivery_fixed_fee") || 899) || 899),
    );
    const ownEta = Math.max(
      5,
      Math.min(
        240,
        Math.round(Number(form.get("own_delivery_estimated_minutes") || 40) || 40),
      ),
    );
    const uberEnabled =
      (deliveryMode === "uber_auto" || deliveryMode === "both") &&
      Boolean(uberPickupAddress && uberPickupPhone);

    let modulosParsed: unknown = [];
    let recursosParsed: unknown = [];
    let catalogoParsed: unknown = [];
    let categoriasParsed: unknown = [];
    try {
      modulosParsed = JSON.parse(modulosRaw);
    } catch {
      modulosParsed = [];
    }
    try {
      recursosParsed = JSON.parse(recursosRaw);
    } catch {
      recursosParsed = [];
    }
    try {
      catalogoParsed = JSON.parse(catalogoRaw);
    } catch {
      catalogoParsed = [];
    }
    try {
      categoriasParsed = JSON.parse(categoriasRaw);
    } catch {
      categoriasParsed = [];
    }
    const categoriasOrdem = parseCategoriasOrdem(categoriasParsed);

    if (!nomeEmpresa || !whatsapp || !cidade || !dominioBase || !descricao) {
      return NextResponse.json(
        {
          error:
            "Preencha nome, WhatsApp, cidade, domínio e a descrição do negócio.",
        },
        { status: 400 },
      );
    }

    const objetivo: ObjetivoSite = isObjetivo(objetivoRaw)
      ? objetivoRaw
      : "orcamentos";
    const arquitetura: ArquiteturaSite = isArquitetura(arquiteturaRaw)
      ? arquiteturaRaw
      : estiloToArquitetura(estiloVisual);
    const paletaPreset: PaletaPreset = isPaletaPreset(paletaRaw)
      ? paletaRaw
      : "vermelho_apetite";
    const modulos = parseModulos(modulosParsed);
    let recursosVendas = parseRecursos(recursosParsed);
    // Also accept a raw JSON string if multipart parsing left it as a string
    if (recursosVendas.length === 0 && typeof recursosRaw === "string") {
      try {
        recursosVendas = parseRecursos(JSON.parse(recursosRaw));
      } catch {
        recursosVendas = parseRecursos(
          recursosRaw
            .split(",")
            .map((s) => s.replace(/[\[\]\"]/g, "").trim())
            .filter(Boolean),
        );
      }
    }
    // Exclusive paths: loja = store modules; site = institutional (no cart)
    if (modoPrincipal === "loja") {
      if (!recursosVendas.includes("loja")) {
        recursosVendas = [...recursosVendas, "loja"];
      }
      if (!recursosVendas.includes("galeria_faq")) {
        recursosVendas = [...recursosVendas, "galeria_faq"];
      }
    } else {
      recursosVendas = recursosVendas.filter((r) => r !== "loja");
      if (!recursosVendas.includes("galeria_faq")) {
        recursosVendas = [...recursosVendas, "galeria_faq"];
      }
      if (
        objetivo === "agendamento" &&
        !recursosVendas.includes("agendamento_online")
      ) {
        recursosVendas = [...recursosVendas, "agendamento_online"];
      }
    }
    if (recursosVendas.length === 0) {
      recursosVendas = ["galeria_faq"];
    }
    // Blank drafts → empty array so Gemini invents a full 6–8 item catalog
    let manualForAi: ReturnType<typeof draftsToCatalog> = [];
    if (Array.isArray(catalogoParsed)) {
      manualForAi = draftsToCatalog(catalogoParsed as ManualCatalogDraft[]);
    } else if (typeof catalogoRaw === "string" && catalogoRaw.trim()) {
      try {
        manualForAi = draftsToCatalog(
          JSON.parse(catalogoRaw) as ManualCatalogDraft[],
        );
      } catch {
        manualForAi = [];
      }
    }
    const estilo = estiloFromArquitetura(arquitetura);
    const preset = paletteFromPreset(
      paletaPreset,
      normalizeHex(corCustom, "#059669"),
    );
    const corPrimaria =
      layoutTipo === "ifood-express"
        ? IFOOD_EXPRESS_COLORS.primary
        : normalizeHex(
            paletaPreset === "custom" ? corCustom : preset.primary,
            preset.primary,
          );
    const corSecundaria =
      layoutTipo === "ifood-express"
        ? IFOOD_EXPRESS_COLORS.secondary
        : normalizeHex(
            corSecundariaRaw || preset.secondary,
            preset.secondary,
          );
    const corFundo =
      layoutTipo === "ifood-express"
        ? "#F9FAFB"
        : normalizeHex(corFundoRaw, (() => {
            const rgb = corPrimaria.replace("#", "");
            if (!/^[0-9a-fA-F]{6}$/i.test(rgb)) return "#F5F5F7";
            const r = Number.parseInt(rgb.slice(0, 2), 16);
            const g = Number.parseInt(rgb.slice(2, 4), 16);
            const b = Number.parseInt(rgb.slice(4, 6), 16);
            const mix = 0.12;
            const toHex = (n: number) =>
              Math.round(n).toString(16).padStart(2, "0");
            return `#${toHex(r * mix + 245 * (1 - mix))}${toHex(g * mix + 245 * (1 - mix))}${toHex(b * mix + 247 * (1 - mix))}`;
          })());

    const images = form
      .getAll("imagens")
      .filter((item): item is File => item instanceof File && item.size > 0)
      .slice(0, 5);

    const supabase = getSupabaseAdmin();
    // Resolve owner early so Storage objects land under {uid}/sites/…
    const authUserEarly = await getSupabaseAuthUser();
    if (!authUserEarly) {
      return NextResponse.json(
        {
          error: "auth_required",
          message:
            "Entre com o Google para criar sua loja. A prévia fica salva na sua conta.",
        },
        { status: 401 },
      );
    }
    const ownerIdEarly = authUserEarly.id || "";
    const siteKeyEarly = `${Date.now()}-${slugify(nomeEmpresa) || "empresa"}`;
    const imagensUrls: string[] = [];

    const bucket = await ensureSiteImagesBucket(supabase);
    if (!bucket.ok) {
      console.warn(
        "[generate-site] site-images bucket unavailable, using Data URL fallback:",
        bucket.error,
      );
    }
    const storageEnabled = bucket.ok;

    for (let i = 0; i < images.length; i++) {
      const file = images[i];
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = buildOwnerStoragePath({
        ownerId: ownerIdEarly,
        siteId: siteKeyEarly,
        filename: `${i + 1}.${ext}`,
      });
      const buffer = Buffer.from(await file.arrayBuffer());
      const { assertSafeUpload } = await import("@/lib/security/uploadGuard");
      const safe = assertSafeUpload({
        buffer,
        filename: file.name,
        declaredType: file.type,
      });

      const resolved = await resolveImageUrl({
        supabase,
        buffer,
        contentType: safe.mime,
        path,
        storageEnabled,
      });
      imagensUrls.push(resolved.url);
    }

    // No uploads → leave imagens_urls empty; UI uses elegant palette placeholders

    // Manual catalog item photos: catalogoImagem_0, catalogoImagem_1, …
    const catalogPhotoByIndex = new Map<number, string>();
    for (const [key, value] of form.entries()) {
      const match = /^catalogoImagem_(\d+)$/.exec(key);
      if (!match) continue;
      if (!(value instanceof File) || value.size <= 0) continue;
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
          ownerId: ownerIdEarly,
          siteId: siteKeyEarly,
          filename: `catalog-${index}.${ext}`,
        }),
        storageEnabled,
      });
      catalogPhotoByIndex.set(index, resolved.url);
    }

    let heroPhotoUrl = String(form.get("hero_photo_url") || "").trim();
    const bannerFile = form.get("banner");
    if (bannerFile instanceof File && bannerFile.size > 0) {
      const ext = bannerFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const buffer = Buffer.from(await bannerFile.arrayBuffer());
      const resolved = await resolveImageUrl({
        supabase,
        buffer,
        contentType: bannerFile.type || "image/jpeg",
        path: buildOwnerStoragePath({
          ownerId: ownerIdEarly,
          siteId: siteKeyEarly,
          filename: `banner-${Date.now()}.${ext}`,
        }),
        storageEnabled,
      });
      heroPhotoUrl = resolved.url;
      if (!imagensUrls.includes(resolved.url)) {
        imagensUrls.push(resolved.url);
      }
    }

    let uploadedBackgroundUrl = "";
    const backgroundFile = form.get("background");
    if (backgroundFile instanceof File && backgroundFile.size > 0) {
      const ext =
        backgroundFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const buffer = Buffer.from(await backgroundFile.arrayBuffer());
      const isVideo =
        backgroundFile.type.startsWith("video/") ||
        /\.(mp4|webm|mov)$/i.test(backgroundFile.name);
      const resolved = await resolveImageUrl({
        supabase,
        buffer,
        contentType:
          backgroundFile.type || (isVideo ? "video/mp4" : "image/jpeg"),
        path: buildOwnerStoragePath({
          ownerId: ownerIdEarly,
          siteId: siteKeyEarly,
          filename: `background-${Date.now()}.${ext}`,
        }),
        storageEnabled,
      });
      uploadedBackgroundUrl = resolved.url;
    }

    let conteudo;
    try {
      conteudo = await generateSiteContent({
        nomeEmpresa,
        cidade,
        estilo,
        descricao,
        objetivo,
        arquitetura,
        paletaPreset,
        corPrimaria,
        corSecundaria,
        modulos,
        chavePix,
        recursosVendas,
        catalogoManual: manualForAi,
        tipoSite,
        modoPrincipal,
        templateLoja,
        estiloVisual,
        categoriasOrdem,
        useLogoPalette,
        tokenGateway,
        tokenWhatsappApi,
      });
    } catch (genErr) {
      // Transient Gemini outages should not block transactional previews.
      console.warn("[generate-site] Gemini failed, using local fallback:", genErr);
      const { withContentDefaults } = await import("@/lib/saas/types");
      const { normalizeCatalogo } = await import("@/lib/saas/commerce");
      conteudo = withContentDefaults(
        {
          headline: `${nomeEmpresa} — pronto para atender ${cidade}`,
          subheadline: descricao.slice(0, 160),
          sobreNos: descricao,
          ctaTexto: "Pedir no WhatsApp",
          servicos: [
            { titulo: "Atendimento principal", descricao: descricao.slice(0, 120) },
            { titulo: "Serviço completo", descricao: "Solução sob medida para o seu pedido." },
            { titulo: "Combo da casa", descricao: "Melhor custo-benefício do cardápio." },
          ],
          diferenciais: [
            "Atendimento rápido",
            "Qualidade garantida",
            "Suporte local",
          ],
          objetivo,
          arquitetura,
          paletaPreset,
          modulos,
          chavePix,
          recursosVendas,
          tipoSite,
          modoPrincipal,
          templateLoja,
          estiloVisual,
          categoriasOrdem,
          useLogoPalette,
          tokenGateway,
          tokenWhatsappApi,
          corPrimaria,
          corSecundaria,
          corFundo,
          catalogo:
            manualForAi.length > 0
              ? manualForAi
              : modoPrincipal === "loja"
                ? normalizeCatalogo([], { nomeEmpresa })
                : [],
        },
        { cidade, estilo },
      );
    }

    // Stamp exclusive mode + tokens (AI must not override)
    const orderFromCatalog = (() => {
      if (categoriasOrdem.length) return categoriasOrdem;
      const seen = new Set<string>();
      const order: string[] = [];
      for (const item of Array.isArray(conteudo.catalogo)
        ? conteudo.catalogo
        : []) {
        const c = String(item?.categoria || "").trim() || "Geral";
        if (seen.has(c.toLowerCase())) continue;
        seen.add(c.toLowerCase());
        order.push(c);
      }
      return order;
    })();

    conteudo = {
      ...conteudo,
      modoPrincipal,
      templateLoja,
      estiloVisual,
      layout_tipo: layoutTipo,
      categoriasOrdem: orderFromCatalog,
      useLogoPalette: layoutTipo === "ifood-express" ? false : useLogoPalette,
      corPrimaria,
      corSecundaria,
      corFundo,
      tipoSite,
      chavePix: modoPrincipal === "loja" ? chavePix : conteudo.chavePix || "",
      lojista_cpf_cnpj:
        modoPrincipal === "loja" ? lojistaCpfCnpj : "",
      lojista_razao_social:
        modoPrincipal === "loja" ? lojistaRazaoSocial : "",
      lojista_email: modoPrincipal === "loja" ? lojistaEmail : "",
      asaas_wallet_id:
        modoPrincipal === "loja" ? asaasWalletIdForm : "",
      stripe_account_id:
        modoPrincipal === "loja"
          ? String(form.get("stripe_account_id") || "").trim()
          : "",
      tokenGateway: modoPrincipal === "loja" ? tokenGateway : "",
      tokenWhatsappApi: modoPrincipal === "loja" ? tokenWhatsappApi : "",
      delivery_mode: (modoPrincipal === "loja" && deliveryMode
        ? deliveryMode
        : "") as "" | "uber_auto" | "own_delivery" | "both",
      own_delivery_fee_type: (modoPrincipal === "loja"
        ? ownFeeType
        : "fixed") as "fixed" | "by_neighborhood" | "free",
      own_delivery_fixed_fee: modoPrincipal === "loja" ? ownFeeCents : 0,
      own_delivery_estimated_minutes: modoPrincipal === "loja" ? ownEta : 40,
      uber_direct_enabled: modoPrincipal === "loja" ? uberEnabled : false,
      uber_direct_mode: "production" as const,
      uber_customer_id: "",
      uber_client_id: "",
      uber_client_secret: "",
      uber_pickup_address:
        modoPrincipal === "loja" && uberEnabled ? uberPickupAddress : "",
      uber_pickup_phone:
        modoPrincipal === "loja" && uberEnabled ? uberPickupPhone : "",
      uber_pickup_name: modoPrincipal === "loja" ? nomeEmpresa : "",
      recursosVendas,
      // Site mode: no store catalog surface
      catalogo:
        modoPrincipal === "loja"
          ? conteudo.catalogo
          : Array.isArray(conteudo.catalogo)
            ? conteudo.catalogo
            : [],
    };

    const catalogoImportado =
      String(form.get("catalogoImportado") || "").trim() === "1";
    if (
      catalogoImportado &&
      modoPrincipal === "loja" &&
      Array.isArray(catalogoParsed) &&
      catalogoParsed.length > 0
    ) {
      const locked = normalizeCatalogo(catalogoParsed, {
        nomeEmpresa,
        max: 80,
      });
      if (locked.length > 0) {
        conteudo = { ...conteudo, catalogo: locked };
      }
    }

    // Attach uploaded catalog photos only (no AI product images)
    if (modoPrincipal === "loja" && catalogPhotoByIndex.size > 0) {
      const namedDraftIndexes = (Array.isArray(catalogoParsed)
        ? (catalogoParsed as ManualCatalogDraft[])
        : []
      )
        .map((d, index) => ({ index, nome: String(d?.nome || "").trim() }))
        .filter((d) => d.nome);

      let catalogo: CatalogoProduto[] = Array.isArray(conteudo.catalogo)
        ? [...conteudo.catalogo]
        : [];

      for (const draft of namedDraftIndexes) {
        const url = catalogPhotoByIndex.get(draft.index);
        if (!url) continue;
        const hit = catalogo.findIndex(
          (c) =>
            c.nome.trim().toLowerCase() === draft.nome.toLowerCase() ||
            c.id.includes(slugify(draft.nome)),
        );
        if (hit >= 0) {
          catalogo[hit] = { ...catalogo[hit], imagemUrl: url };
        } else if (draft.index < catalogo.length) {
          catalogo[draft.index] = {
            ...catalogo[draft.index],
            imagemUrl: url,
          };
        }
      }

      let filled = 0;
      for (
        let i = 0;
        i < (Array.isArray(catalogoParsed) ? catalogoParsed.length : 0);
        i++
      ) {
        const url = catalogPhotoByIndex.get(i);
        if (!url) continue;
        const draft = (catalogoParsed as ManualCatalogDraft[])[i];
        if (!draft?.nome?.trim()) continue;
        if (filled < catalogo.length && !catalogo[filled]?.imagemUrl) {
          catalogo[filled] = { ...catalogo[filled], imagemUrl: url };
        }
        filled += 1;
      }

      conteudo = { ...conteudo, catalogo };
    }

    if (heroPhotoUrl) {
      conteudo = { ...conteudo, hero_photo_url: heroPhotoUrl };
    } else if (
      !conteudo.hero_photo_url &&
      imagensUrls.length > 1
    ) {
      // Second gallery image often used as cover when no explicit banner.
      conteudo = { ...conteudo, hero_photo_url: imagensUrls[1] };
    }

    // Unify with landing /demo + /previa: same shell media (hero, motion bg, nicho).
    // Only names / uploaded photos / gifs should diverge for brand identity.
    if (modoPrincipal === "loja") {
      const nichoHint = String(
        form.get("nicho") || descricao || nomeEmpresa || "",
      ).trim();
      const demoNiche = resolveDemoNicheForPrevia(nichoHint);
      const nichoKey =
        demoNiche?.packId ||
        demoNiche?.slug ||
        String(conteudo.nicho || "").trim() ||
        nichoHint.slice(0, 48);
      const demoMedia = resolvePreviaDemoMedia(nichoKey || nichoHint, {
        storeName: nomeEmpresa,
        accentHex: corPrimaria,
      });

      if (!imagensUrls[0] && demoMedia.logoUrl) {
        imagensUrls.unshift(demoMedia.logoUrl);
      }
      if (
        imagensUrls.length > 0 &&
        !imagensUrls[1] &&
        demoMedia.still4kUrl &&
        imagensUrls[0] !== demoMedia.still4kUrl
      ) {
        imagensUrls.push(demoMedia.still4kUrl);
      }

      const pack = getNichePhotoPack(nichoKey || "hamburgueria");
      const catalogWithPhotos = (
        Array.isArray(conteudo.catalogo) ? conteudo.catalogo : []
      ).map((item, i) => {
        if (String(item.photoUrl || item.imagemUrl || "").trim()) return item;
        const packItem =
          pack.items[i % Math.max(pack.items.length, 1)] || pack.items[0];
        const url = String(packItem?.photoUrl || pack.heroUrl || "").trim();
        return url
          ? { ...item, photoUrl: url, imagemUrl: url }
          : item;
      });

      const formBgTheme = String(
        form.get("background_theme") || form.get("backgroundTheme") || "",
      ).trim();
      const formBgUrl = String(
        form.get("background_url") || form.get("backgroundUrl") || "",
      ).trim();
      const studioCreate = String(form.get("studio") || "") === "1";
      const formVideo = String(form.get("background_video_url") || "").trim();
      const nicheForMotion = nichoKey || nichoHint || "hamburgueria";
      const picked = officialNicheLiveBackground(nicheForMotion);
      const official = picked.background_video_url
        ? picked
        : officialNicheLiveBackground("hamburgueria");
      const createdBg = resolveCreateBackground({
        uploadedUrl: uploadedBackgroundUrl,
        formUrl: formBgUrl,
        formVideo,
        contentUrl: String(conteudo.background_url || "").trim(),
        studio: studioCreate,
        officialVideo: official.background_video_url,
        demoMotion: demoMedia.backgroundMotionUrl,
        formTheme: formBgTheme || String(conteudo.background_theme || "").trim(),
        demoTheme: demoMedia.backgroundTheme,
        officialTheme: official.themeId,
      });
      const poster =
        official.posterUrl || demoMedia.backgroundPosterUrl || demoMedia.still4kUrl;
      const banner =
        String(conteudo.hero_photo_url || "").trim() || demoMedia.still4kUrl;

      conteudo = {
        ...conteudo,
        nicho: nichoKey || conteudo.nicho || "hamburgueria",
        tipoSite: "completo" as const,
        background_theme: createdBg.background_theme,
        background_url: createdBg.background_url,
        background_video_url: createdBg.background_video_url,
        background_type: createdBg.background_type,
        background_poster_url: poster,
        poster_url: poster,
        banner_url: banner,
        cover_url: banner,
        hero_photo_url: banner,
        catalogo: catalogWithPhotos,
        // Match prévia shell (not the old short iFood banner path).
        layout_tipo:
          conteudo.layout_tipo === "ifood-express"
            ? ""
            : conteudo.layout_tipo,
        ...(makePrevia && previaSlug
          ? {
              is_previa: true,
              previa_slug: previaSlug,
            }
          : {}),
      };
      conteudo = {
        ...conteudo,
        ...stampStoreMedia(conteudo, {
          nicho: String(conteudo.nicho || nichoKey || nichoHint || ""),
          fillDefaults: true,
        }),
      };
    }

    const storeSlug =
      dominioBase || sanitizeDomainSlug(nomeEmpresa) || "loja";
    if (isReservedPlatformSubdomain(storeSlug)) {
      return NextResponse.json(
        {
          error: `“${storeSlug}” é reservado pela plataforma. Escolha outro endereço.`,
        },
        { status: 400 },
      );
    }
    if (tipoDominio === "subdominio_gratis") {
      const avail = await isStorefrontSlugAvailable(storeSlug);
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
    const dominio = resolveDominioFqdn(storeSlug, tipoDominio);
    const domainType = tipoDominioToDomainType(tipoDominio);
    const setupFromForm = String(
      form.get("imp") ||
        form.get("setup_fee") ||
        form.get("setupFee") ||
        form.get("setup") ||
        "",
    ).trim();
    const planoFromForm = String(form.get("plano") || "").trim();
    const domainFromPlano = planoFromForm
      ? resolveOfferDomainType(planoFromForm)
      : domainType;
    const effectiveDomainType = planoFromForm ? domainFromPlano : domainType;
    if (setupFromForm) {
      const impCheck = validateOfferImp(setupFromForm, effectiveDomainType);
      if (!impCheck.ok) {
        return NextResponse.json(
          { error: impCheck.error || "Implantação inválida." },
          { status: 400 },
        );
      }
    }
    const { safeAffiliateRefForBuyer } = await import(
      "@/lib/saas/afiliados-server"
    );
    if (afiliadoRef) {
      afiliadoRef = await safeAffiliateRefForBuyer({
        codigo: afiliadoRef,
        userId: authUserEarly.id,
        email: authUserEarly.email || lojistaEmail,
        documento: lojistaCpfCnpj,
      });
    }
    const afiliadoAtivoEarly = isAfiliadoCodigoAtivo(afiliadoRef);
    // Direct: always landing tabela cheia R$300 / R$400.
    // Affiliate link: the setup the partner put on the link (floor 0 or 50, cap 1000).
    const pricing = afiliadoAtivoEarly
      ? resolveAffiliateCustomPricing({
          domainType: effectiveDomainType,
          setupFee: setupFromForm || undefined,
        })
      : resolveOfficialDirectPricing({ domainType: effectiveDomainType });

    // Auto-link to Supabase Auth user when already logged in (no “Salvar acesso” needed).
    const authUser = authUserEarly;
    const owner_id = ownerIdEarly || authUser?.id || "";
    const owner_email = String(authUser?.email || "")
      .trim()
      .toLowerCase();
    const owner_phone = String(authUser?.phone || "").trim();
    const afiliadoAtivo = isAfiliadoCodigoAtivo(afiliadoRef);
    const conteudoOwned = withContentDefaults(
      {
        ...conteudo,
        tipo_dominio: tipoDominio,
        ...(owner_id
          ? { owner_id, owner_email, owner_phone }
          : {}),
        setup_fee: pricing.setupFee,
        domain_type: pricing.domainType,
        custom_monthly_price: pricing.customMonthlyPrice,
        first_month_price: pricing.firstMonthPrice,
        ...(afiliadoAtivo
          ? {
              afiliado_ref: afiliadoRef,
              comissao_afiliado_centavos: Math.round(
                pricing.affiliateSetupProfit * 100,
              ),
              comissao_status: "pendente" as const,
            }
          : {}),
      },
      { cidade, estilo },
    );

    const baseInsert: Record<string, unknown> = {
      nome_empresa: nomeEmpresa,
      dominio,
      slug: storeSlug,
      whatsapp,
      cidade,
      estilo,
      conteudo_json: conteudoOwned,
      imagens_urls: imagensUrls,
      status_pagamento: makePrevia ? STATUS_PREVIA : "pendente",
      setup_fee: pricing.setupFee,
      domain_type: pricing.domainType,
      custom_monthly_price: pricing.customMonthlyPrice,
      first_month_price: pricing.firstMonthPrice,
      delivery_mode: conteudoOwned.delivery_mode || null,
      own_delivery_fee_type: conteudoOwned.own_delivery_fee_type || "fixed",
      own_delivery_fixed_fee: conteudoOwned.own_delivery_fixed_fee || 0,
      own_delivery_estimated_minutes:
        conteudoOwned.own_delivery_estimated_minutes || 40,
      uber_direct_enabled: conteudoOwned.uber_direct_enabled,
      uber_direct_mode: conteudoOwned.uber_direct_mode,
      uber_pickup_address: conteudoOwned.uber_pickup_address || null,
      uber_pickup_phone: conteudoOwned.uber_pickup_phone || null,
      uber_pickup_name: conteudoOwned.uber_pickup_name || null,
    };

    const insertWithOwner = owner_id
      ? {
          ...baseInsert,
          owner_id,
          owner_email: owner_email || null,
          owner_phone: owner_phone || null,
        }
      : baseInsert;

    let data: { id: string } | null = null;
    let error: { message?: string } | null = null;

    ({ data, error } = await supabase
      .from("sites")
      .insert(insertWithOwner)
      .select("id")
      .single());

    if (error && owner_id) {
      // Schema may lack owner_* columns — retry with conteudo_json only.
      ({ data, error } = await supabase
        .from("sites")
        .insert(baseInsert)
        .select("id")
        .single());
    }

    if (error) {
      // Schema may lack uber_* / slug columns — retry without them.
      const {
        uber_direct_enabled: _ue,
        uber_direct_mode: _um,
        uber_pickup_address: _upa,
        uber_pickup_phone: _upp,
        uber_pickup_name: _upn,
        delivery_mode: _dm,
        own_delivery_fee_type: _oft,
        own_delivery_fixed_fee: _off,
        own_delivery_estimated_minutes: _oem,
        slug: _slug,
        ...withoutUber
      } = baseInsert;
      void _ue;
      void _um;
      void _upa;
      void _upp;
      void _upn;
      void _dm;
      void _oft;
      void _off;
      void _oem;
      void _slug;
      ({ data, error } = await supabase
        .from("sites")
        .insert(withoutUber)
        .select("id")
        .single());
    }

    if (!error && data?.id) {
      const media = stampStoreMedia(conteudoOwned, {
        nicho: conteudoOwned.nicho,
        fillDefaults: false,
      });
      const mediaWrite = await supabase
        .from("sites")
        .update(storeMediaColumns(media))
        .eq("id", data.id);
      if (mediaWrite.error) {
        const msg = String(mediaWrite.error.message || "").toLowerCase();
        if (!msg.includes("column") && !msg.includes("schema cache")) {
          console.error("store media columns", mediaWrite.error.message);
        }
      }
    }

    if (error || !data?.id) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            "Não foi possível salvar o site. Tente de novo em instantes.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      id: data.id,
      linked: Boolean(owner_id),
      ...(makePrevia && previaSlug ? { previaSlug } : {}),
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Erro interno ao gerar o site. Tente novamente.";
    const status = /arquivo|jpeg|png|webp|gif|pdf|8 MB|bloqueado/i.test(message)
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
