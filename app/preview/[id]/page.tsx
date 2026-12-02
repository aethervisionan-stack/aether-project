import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { notFound } from "next/navigation";
import { PreviewClient } from "@/components/saas/PreviewClient";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import type { SiteRecord } from "@/lib/saas/types";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-vt-display",
  display: "swap",
});

const sans = Outfit({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

type PageProps = {
  params: Promise<{ id: string }>;
};

async function loadSite(id: string): Promise<SiteRecord | null> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select(
        "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
      )
      .eq("id", id)
      .maybeSingle();

    if (error || !data) return null;
    return data as SiteRecord;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const site = await loadSite(id);
  if (!site) {
    return { title: "Prévia do site" };
  }
  return {
    title: `Prévia · ${site.nome_empresa}`,
    description: site.conteudo_json?.subheadline || `Prévia de ${site.dominio}`,
  };
}

export default async function PreviewPage({ params }: PageProps) {
  const { id } = await params;
  const site = await loadSite(id);

  if (!site) {
    notFound();
  }

  return (
    <div
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} font-[family-name:var(--font-vt-sans)] antialiased`}
    >
      <PreviewClient initialSite={site} />
    </div>
  );
}
