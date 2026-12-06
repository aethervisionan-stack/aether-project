import type { Metadata } from "next";
import { Manrope, Newsreader } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PreviewClient } from "@/components/saas/PreviewClient";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  SITE_OG_IMAGE_SIZE,
  resolveSiteShareImage,
} from "@/lib/saas/site-og";
import { SITE_NAME } from "@/lib/site";
import {
  withContentDefaults,
  type SiteRecord,
} from "@/lib/saas/types";

const display = Newsreader({
  subsets: ["latin"],
  variable: "--font-vt-display",
  display: "swap",
});

const sans = Manrope({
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
    const record = data as SiteRecord;
    return {
      ...record,
      conteudo_json: withContentDefaults(record.conteudo_json, {
        cidade: record.cidade,
        estilo: record.estilo,
      }),
    };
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
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const title = `${site.nome_empresa} em ${site.cidade} | Site oficial`;
  const description =
    content.subheadline ||
    `${site.nome_empresa} em ${site.cidade}. Atendimento local e orçamento pelo WhatsApp.`;
  const image =
    resolveSiteShareImage({
      imagens_urls: site.imagens_urls,
      conteudo_json: content,
    }) || "/og.jpg";
  const ogImage = {
    url: image,
    width: SITE_OG_IMAGE_SIZE.width,
    height: SITE_OG_IMAGE_SIZE.height,
    alt: `${site.nome_empresa} em ${site.cidade}`,
  };

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      locale: "pt_BR",
      type: "website",
      siteName: SITE_NAME,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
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
      className={`${display.variable} ${sans.variable} overflow-x-hidden font-[family-name:var(--font-vt-sans)] antialiased`}
    >
      <Suspense fallback={null}>
        <PreviewClient initialSite={site} />
      </Suspense>
    </div>
  );
}
