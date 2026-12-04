import type { Metadata } from "next";
import { Manrope, Newsreader } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PreviewClient } from "@/components/saas/PreviewClient";
import {
  resolveDominioFqdn,
  sanitizeDomainSlug,
} from "@/lib/saas/domain";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type SiteRecord } from "@/lib/saas/types";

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
  params: Promise<{ slug: string }>;
};

async function loadSiteBySlug(slugRaw: string): Promise<SiteRecord | null> {
  const slug = sanitizeDomainSlug(slugRaw);
  if (!slug) return null;

  const candidates = [
    resolveDominioFqdn(slug, "subdominio_gratis"),
    resolveDominioFqdn(slug, "dominio_proprio"),
  ].filter(Boolean);

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select(
        "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
      )
      .in("dominio", candidates)
      .limit(5);

    if (error || !data?.length) return null;

    // Prefer free subdomain match, then any row.
    const preferred =
      data.find((row) => String(row.dominio) === candidates[0]) || data[0];
    const record = preferred as SiteRecord;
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
  const { slug } = await params;
  const site = await loadSiteBySlug(slug);
  if (!site) return { title: "Loja" };
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const title = `${site.nome_empresa} em ${site.cidade}`;
  const description =
    content.subheadline ||
    `${site.nome_empresa} em ${site.cidade}. Atendimento local pelo WhatsApp.`;
  return {
    title,
    description,
    openGraph: { title, description, locale: "pt_BR", type: "website" },
  };
}

export default async function SiteBySlugPage({ params }: PageProps) {
  const { slug } = await params;
  const site = await loadSiteBySlug(slug);
  if (!site) notFound();

  return (
    <div
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} font-[family-name:var(--font-vt-sans)] antialiased`}
    >
      <Suspense fallback={null}>
        <PreviewClient initialSite={site} />
      </Suspense>
    </div>
  );
}
