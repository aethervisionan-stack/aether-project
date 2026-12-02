import { NextResponse } from "next/server";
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

    let modulosParsed: unknown = [];
    try {
      modulosParsed = JSON.parse(modulosRaw);
    } catch {
      modulosParsed = [];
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

    const conteudo = await generateSiteContent({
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
    });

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
