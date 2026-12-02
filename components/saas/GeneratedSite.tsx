"use client";

import { Cormorant_Garamond, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import { useMemo } from "react";
import { EditorialLuxoLayout } from "@/components/saas/layouts/EditorialLuxo";
import { ImpactoLocalLayout } from "@/components/saas/layouts/ImpactoLocal";
import { TechConversaoLayout } from "@/components/saas/layouts/TechConversao";
import { TransactionPanel } from "@/components/saas/TransactionPanel";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

const editorialDisplay = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-editorial-display",
  display: "swap",
});

const techDisplay = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-tech-display",
  display: "swap",
});

const localDisplay = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-local-display",
  display: "swap",
});

export function GeneratedSite({
  site,
  device = "desktop",
  contentOverride,
  ownerMode = false,
  onContentChange,
}: {
  site: SiteRecord;
  device?: "desktop" | "mobile";
  contentOverride?: ConteudoSite;
  ownerMode?: boolean;
  onContentChange?: (next: ConteudoSite) => void;
}) {
  const content = useMemo(
    () =>
      contentOverride ||
      withContentDefaults(site.conteudo_json, {
        cidade: site.cidade,
        estilo: site.estilo,
      }),
    [site, contentOverride],
  );

  const fontVars = `${editorialDisplay.variable} ${techDisplay.variable} ${localDisplay.variable}`;

  const layoutProps = {
    site: { ...site, conteudo_json: content },
    content,
    device,
  };

  let Layout = ImpactoLocalLayout;
  if (content.arquitetura === "editorial_luxo") Layout = EditorialLuxoLayout;
  if (content.arquitetura === "tech_conversao") Layout = TechConversaoLayout;

  const showGalleryFaq = content.recursosVendas.includes("galeria_faq");
  const showCalc =
    content.recursosVendas.includes("calculadora_instantanea") ||
    content.modulos.includes("calculadora");

  // Force calculadora module flag when sales recurso is on
  const contentForLayout: ConteudoSite = {
    ...content,
    modulos: showCalc
      ? Array.from(new Set([...content.modulos, "calculadora" as const]))
      : content.modulos,
  };

  return (
    <div className={fontVars}>
      <Layout
        {...layoutProps}
        content={
          showGalleryFaq
            ? contentForLayout
            : {
                ...contentForLayout,
                // Keep FAQ/testimonials minimal noise when recurso off — still render layout core
              }
        }
      />
      <TransactionPanel
        site={{ ...site, conteudo_json: content }}
        content={content}
        ownerMode={ownerMode}
        onContentChange={onContentChange}
      />
    </div>
  );
}
