import { NextResponse } from "next/server";
import {
  draftsToCatalog,
  parseRecursos,
  parseTipoSite,
  type CatalogoProduto,
  type ManualCatalogDraft,
} from "@/lib/saas/commerce";
import { generateSiteContent } from "@/lib/saas/gemini";
import {
  generateSiteImagesFromDescription,
  renderCatalogProductImage,
} from "@/lib/saas/generate-site-images";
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
  ensureSiteImagesBucket,
  resolveImageUrl,
} from "@/lib/saas/site-images";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { normalizeHex } from "@/lib/saas/types";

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
    const form = await request.formData();

    const nomeEmpresa = String(form.get("nomeEmpresa") || "").trim();
    const whatsapp = String(form.get("whatsapp") || "").trim();
    const cidade = String(form.get("cidade") || "").trim();
    const dominioBase = String(form.get("dominio") || "")
      .trim()
      .toLowerCase()
      .replace(/\.com\.br$/i, "");
    const descricao = String(form.get("descricao") || "").trim();

    const objetivoRaw = String(form.get("objetivo") || "orcamentos").trim();
    const arquiteturaRaw = String(
      form.get("arquitetura") || "impacto_local",
    ).trim();
    const paletaRaw = String(form.get("paletaPreset") || "verde_esmeralda").trim();
    const corCustom = String(form.get("corPrimaria") || "").trim();
    const modulosRaw = String(form.get("modulos") || "[]");
    const recursosRaw = String(form.get("recursosVendas") || "[]");
    const catalogoRaw = String(form.get("catalogoManual") || "[]");
    const chavePix = String(form.get("chavePix") || "").trim();
    const tipoSite = parseTipoSite(String(form.get("tipoSite") || "vitrine"));
    const tokenGateway = String(form.get("tokenGateway") || "").trim();
    const tokenWhatsappApi = String(form.get("tokenWhatsappApi") || "").trim();

    let modulosParsed: unknown = [];
    let recursosParsed: unknown = [];
    let catalogoParsed: unknown = [];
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

    if (!nomeEmpresa || !whatsapp || !cidade || !dominioBase || !descricao) {
      return NextResponse.json(
        { error: "Preencha todos os campos obrigatórios." },
        { status: 400 },
      );
    }

    const objetivo: ObjetivoSite = isObjetivo(objetivoRaw)
      ? objetivoRaw
      : "orcamentos";
    const arquitetura: ArquiteturaSite = isArquitetura(arquiteturaRaw)
      ? arquiteturaRaw
      : "impacto_local";
    const paletaPreset: PaletaPreset = isPaletaPreset(paletaRaw)
      ? paletaRaw
      : "verde_esmeralda";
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
    // Both vitrine and completo need a catalog surface
    if (!recursosVendas.includes("loja")) {
      recursosVendas = [...recursosVendas, "loja"];
    }
    // Align sales modules with the chosen business objective
    if (objetivo === "catalogo" && !recursosVendas.includes("loja")) {
      recursosVendas = [...recursosVendas, "loja"];
    }
    if (
      objetivo === "agendamento" &&
      !recursosVendas.includes("agendamento_online")
    ) {
      recursosVendas = [...recursosVendas, "agendamento_online"];
    }
    if (!recursosVendas.includes("galeria_faq")) {
      recursosVendas = [...recursosVendas, "galeria_faq"];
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
    const corPrimaria = normalizeHex(
      paletaPreset === "custom" ? corCustom : preset.primary,
      preset.primary,
    );
    const corSecundaria = preset.secondary;

    const images = form
      .getAll("imagens")
      .filter((item): item is File => item instanceof File && item.size > 0)
      .slice(0, 5);

    const supabase = getSupabaseAdmin();
    const folder = `${Date.now()}-${slugify(nomeEmpresa) || "empresa"}`;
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
      const path = `${folder}/${i + 1}.${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const resolved = await resolveImageUrl({
        supabase,
        buffer,
        contentType: file.type || "image/jpeg",
        path,
        storageEnabled,
      });
      imagensUrls.push(resolved.url);
    }

    // No uploads → synthesize usable gallery from the company description
    if (imagensUrls.length === 0 && descricao) {
      try {
        const generated = await generateSiteImagesFromDescription({
          nomeEmpresa,
          cidade,
          descricao,
          corPrimaria,
          corSecundaria,
          count: 4,
        });
        console.log(
          `[generate-site] auto images via ${generated.via} (${generated.buffers.length})`,
        );
        for (let i = 0; i < generated.buffers.length; i++) {
          const buffer = generated.buffers[i];
          const resolved = await resolveImageUrl({
            supabase,
            buffer,
            contentType: "image/jpeg",
            path: `${folder}/auto-${i + 1}.jpg`,
            storageEnabled,
          });
          imagensUrls.push(resolved.url);
        }
      } catch (imgErr) {
        console.warn("[generate-site] auto image generation failed:", imgErr);
      }
    }

    // Manual catalog item photos: catalogoImagem_0, catalogoImagem_1, …
    const catalogPhotoByIndex = new Map<number, string>();
    for (const [key, value] of form.entries()) {
      const match = /^catalogoImagem_(\d+)$/.exec(key);
      if (!match) continue;
      if (!(value instanceof File) || value.size <= 0) continue;
      const index = Number.parseInt(match[1], 10);
      const ext = value.name.split(".").pop()?.toLowerCase() || "jpg";
      const buffer = Buffer.from(await value.arrayBuffer());
      const resolved = await resolveImageUrl({
        supabase,
        buffer,
        contentType: value.type || "image/jpeg",
        path: `${folder}/catalog-${index}.${ext}`,
        storageEnabled,
      });
      catalogPhotoByIndex.set(index, resolved.url);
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
          tokenGateway,
          tokenWhatsappApi,
          corPrimaria,
          corSecundaria,
          catalogo:
            manualForAi.length > 0
              ? manualForAi
              : normalizeCatalogo([], { nomeEmpresa }),
        },
        { cidade, estilo },
      );
    }

    // Always stamp tipoSite + tokens from the form (AI must not override)
    conteudo = {
      ...conteudo,
      tipoSite,
      chavePix: tipoSite === "completo" ? chavePix : conteudo.chavePix || "",
      tokenGateway: tipoSite === "completo" ? tokenGateway : "",
      tokenWhatsappApi: tipoSite === "completo" ? tokenWhatsappApi : "",
      recursosVendas,
    };

    // Attach manual catalog photos (by draft index) + fill missing product images
    {
      const namedDraftIndexes = (Array.isArray(catalogoParsed)
        ? (catalogoParsed as ManualCatalogDraft[])
        : []
      )
        .map((d, index) => ({ index, nome: String(d?.nome || "").trim() }))
        .filter((d) => d.nome);

      let catalogo: CatalogoProduto[] = Array.isArray(conteudo.catalogo)
        ? [...conteudo.catalogo]
        : [];

      // Map uploaded photos onto matching named drafts / catalog rows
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

      // Also apply by raw draft index order for filled rows
      let filled = 0;
      for (let i = 0; i < (Array.isArray(catalogoParsed) ? catalogoParsed.length : 0); i++) {
        const url = catalogPhotoByIndex.get(i);
        if (!url) continue;
        const draft = (catalogoParsed as ManualCatalogDraft[])[i];
        if (!draft?.nome?.trim()) continue;
        if (filled < catalogo.length && !catalogo[filled]?.imagemUrl) {
          catalogo[filled] = { ...catalogo[filled], imagemUrl: url };
        }
        filled += 1;
      }

      // Ensure every catalog item carries a usable image URL
      for (let i = 0; i < catalogo.length; i++) {
        const item = catalogo[i];
        if (item.imagemUrl) continue;
        const recycled =
          imagensUrls.length > 1
            ? imagensUrls[1 + (i % Math.max(1, imagensUrls.length - 1))]
            : imagensUrls[0];
        try {
          const buffer = await renderCatalogProductImage({
            nome: item.nome,
            descricao: item.descricao,
            primary: corPrimaria,
            secondary: corSecundaria,
            seed: i + 21,
          });
          const resolved = await resolveImageUrl({
            supabase,
            buffer,
            contentType: "image/jpeg",
            path: `${folder}/product-${i + 1}.jpg`,
            storageEnabled,
          });
          catalogo[i] = { ...item, imagemUrl: resolved.url };
        } catch (prodErr) {
          console.warn("[generate-site] catalog product image failed:", prodErr);
          if (recycled) {
            catalogo[i] = { ...item, imagemUrl: recycled };
          }
        }
      }

      conteudo = { ...conteudo, catalogo };
    }

    const dominio = `${dominioBase}.com.br`;

    const { data, error } = await supabase
      .from("sites")
      .insert({
        nome_empresa: nomeEmpresa,
        dominio,
        whatsapp,
        cidade,
        estilo,
        conteudo_json: conteudo,
        imagens_urls: imagensUrls,
        status_pagamento: "pendente",
      })
      .select("id")
      .single();

    if (error || !data?.id) {
      return NextResponse.json(
        { error: error?.message || "Falha ao salvar o site." },
        { status: 500 },
      );
    }

    return NextResponse.json({ id: data.id });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro interno ao gerar o site.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
