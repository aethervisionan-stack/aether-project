import { NextResponse } from "next/server";
import { generateSiteContent } from "@/lib/saas/gemini";
import {
  ensureSiteImagesBucket,
  resolveImageUrl,
} from "@/lib/saas/site-images";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import type { EstiloSite } from "@/lib/saas/types";
import { ESTILOS } from "@/lib/saas/types";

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
    const estilo = String(form.get("estilo") || "").trim() as EstiloSite;
    const descricao = String(form.get("descricao") || "").trim();

    if (!nomeEmpresa || !whatsapp || !cidade || !dominioBase || !descricao) {
      return NextResponse.json(
        { error: "Preencha todos os campos obrigatórios." },
        { status: 400 },
      );
    }

    if (!ESTILOS.includes(estilo)) {
      return NextResponse.json({ error: "Estilo inválido." }, { status: 400 });
    }

    const images = form
      .getAll("imagens")
      .filter((item): item is File => item instanceof File && item.size > 0)
      .slice(0, 5);

    const supabase = getSupabaseAdmin();
    const folder = `${Date.now()}-${slugify(nomeEmpresa) || "empresa"}`;
    const imagensUrls: string[] = [];

    // Prefer Storage; if bucket create fails, still continue with Data URL fallback.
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
