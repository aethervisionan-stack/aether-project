"use client";

import { Cormorant_Garamond, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import { useMemo } from "react";
import { EditorialLuxoLayout } from "@/components/saas/layouts/EditorialLuxo";
import { ImpactoLocalLayout } from "@/components/saas/layouts/ImpactoLocal";
import { TechConversaoLayout } from "@/components/saas/layouts/TechConversao";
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
}: {
  site: SiteRecord;
  device?: "desktop" | "mobile";
  contentOverride?: ConteudoSite;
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

  return (
    <div className={fontVars}>
      <Layout {...layoutProps} />
    </div>
  );
}
