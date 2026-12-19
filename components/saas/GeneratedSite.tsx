"use client";

import { Cormorant_Garamond, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import { useMemo } from "react";
import { EditorialLuxoLayout } from "@/components/saas/layouts/EditorialLuxo";
import { ImpactoLocalLayout } from "@/components/saas/layouts/ImpactoLocal";
import { TechConversaoLayout } from "@/components/saas/layouts/TechConversao";
import { StorePageBackground } from "@/components/saas/storefront";
import { getBackgroundTheme } from "@/lib/saas/background-themes";
import { TransactionPanel } from "@/components/saas/TransactionPanel";
import { themeForStorefront } from "@/lib/saas/commerce";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";
import { fonteTituloStack } from "@/lib/saas/studio-fonts";
import { readSavedMotion } from "@/lib/saas/store-media";
import { StorefrontReportLink } from "@/components/saas/StorefrontReportLink";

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

  const savedMotion = readSavedMotion(content, site);
  const fontVars = `${editorialDisplay.variable} ${techDisplay.variable} ${localDisplay.variable}`;
  const isLoja = content.modoPrincipal === "loja";

  const layoutProps = {
    site: { ...site, conteudo_json: content },
    content,
    device,
  };

  let Layout = ImpactoLocalLayout;
  if (content.arquitetura === "editorial_luxo") Layout = EditorialLuxoLayout;
  if (content.arquitetura === "tech_conversao") Layout = TechConversaoLayout;

  const showCalc =
    content.recursosVendas.includes("calculadora_instantanea") ||
    content.modulos.includes("calculadora");

  const contentForLayout: ConteudoSite = {
    ...content,
    recursosVendas: content.recursosVendas.filter((r) => r !== "loja"),
    modulos: showCalc
      ? Array.from(new Set([...content.modulos, "calculadora" as const]))
      : content.modulos,
  };

  if (isLoja) {
    const theme = themeForStorefront({
      layout_tipo: content.layout_tipo,
      templateLoja: content.templateLoja,
    });
    return (
      <div
        className={`${fontVars} relative min-h-screen`}
        style={{
          background: "transparent",
          color: theme.text,
          fontFamily: fonteTituloStack(content.fonte_titulo),
        }}
      >
        {/* Same motion / photo plate as landing /demo and /previa */}
        <StorePageBackground
          themeId={content.background_theme}
          backgroundUrl={(() => {
            const saved = String(content.background_url || "").trim();
            const durable =
              saved && !saved.startsWith("blob:") ? saved : "";
            if (durable) return durable;
            if (savedMotion.video && !savedMotion.video.startsWith("blob:")) {
              return savedMotion.video;
            }
            const theme = getBackgroundTheme(content.background_theme);
            return theme.kind === "video" ? theme.videoUrl || "" : "";
          })()}
          posterUrl={savedMotion.poster || content.poster_url}
          accent={content.corPrimaria}
        />
        <TransactionPanel
          site={{ ...site, conteudo_json: content }}
          content={{
            ...content,
            tipoSite: "completo",
            recursosVendas: Array.from(
              new Set([...content.recursosVendas, "loja" as const]),
            ),
          }}
          ownerMode={ownerMode}
          onContentChange={onContentChange}
          theme={theme}
        />
        <StorefrontCredit storeName={site.nome_empresa} />
      </div>
    );
  }

  return (
    <div className={fontVars}>
      <Layout {...layoutProps} content={contentForLayout} />
      <StorefrontCredit storeName={site.nome_empresa} />
    </div>
  );
}

function StorefrontCredit({ storeName }: { storeName: string }) {
  return (
    <footer className="relative z-10 border-t border-black/5 bg-white/80 px-4 py-6 text-center">
      <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-400">
        Powered by M Y N
      </p>
      <StorefrontReportLink storeName={storeName || "esta loja"} />
    </footer>
  );
}
