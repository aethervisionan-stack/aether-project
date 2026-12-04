import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { PreviaCompletarWizard } from "@/components/saas/PreviaCompletarWizard";
import { VitrinePageShell } from "@/components/saas/VitrineShell";
import { normalizeAfiliadoCodigo } from "@/lib/saas/afiliados";
import { loadPreviaById } from "@/lib/saas/previas-server";
import { isStatusPrevia } from "@/lib/saas/previas";
import { withContentDefaults } from "@/lib/saas/types";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-afiliado-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#F5F5F7",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: "Completar prévia · Partners",
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ref?: string }>;
};

export default async function CompletarPreviaPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const sp = await searchParams;
  const site = await loadPreviaById(id);
  if (!site) notFound();
  if (!isStatusPrevia(site.status_pagamento)) {
    // Already promoted — send UX toward preview.
    notFound();
  }

  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const afiliadoRef =
    normalizeAfiliadoCodigo(sp.ref) ||
    normalizeAfiliadoCodigo(content.afiliado_ref);

  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-afiliado-sans)]`}
      active="afiliados"
      withHeader={false}
    >
      <PreviaCompletarWizard
        initialSite={{ ...site, conteudo_json: content }}
        afiliadoRef={afiliadoRef}
      />
    </VitrinePageShell>
  );
}
