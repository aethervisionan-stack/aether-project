"use client";

import { Cormorant_Garamond, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import { useMemo } from "react";
import { EditorialLuxoLayout } from "@/components/saas/layouts/EditorialLuxo";
import { ImpactoLocalLayout } from "@/components/saas/layouts/ImpactoLocal";
import { TechConversaoLayout } from "@/components/saas/layouts/TechConversao";
import { MediaPlaceholder } from "@/components/saas/layouts/placeholders";
import { TransactionPanel } from "@/components/saas/TransactionPanel";
import { waLink } from "@/components/saas/layouts/shared";
import { themeForTemplateLoja } from "@/lib/saas/commerce";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";
import { MessageCircle } from "lucide-react";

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
    const theme = themeForTemplateLoja(content.templateLoja);
    const accent = content.corPrimaria || theme.accentFallback;
    const logo = site.imagens_urls?.[0];
    const isGourmet = content.templateLoja === "cardapio_gourmet";
    const isShopify = content.templateLoja === "vitrine_moderna";

    return (
      <div
        className={`${fontVars} min-h-screen`}
        style={{ background: theme.shellBg, color: theme.text }}
      >
        <header
          className="sticky top-0 z-20 backdrop-blur"
          style={{
            background: theme.headerBg,
            borderBottom: `1px solid ${theme.headerBorder}`,
          }}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logo}
                  alt=""
                  className={`size-10 object-cover ${
                    isGourmet
                      ? "rounded-full ring-1 ring-white/20"
                      : isShopify
                        ? "rounded-lg"
                        : "rounded-xl"
                  }`}
                />
              ) : (
                <MediaPlaceholder
                  primary={accent}
                  secondary={content.corSecundaria || theme.accentFallback}
                  initials={site.nome_empresa}
                  variant="logo"
                  className={`size-10 ${isGourmet ? "rounded-full" : ""}`}
                />
              )}
              <div className="min-w-0">
                <p
                  className={`truncate text-sm font-bold ${
                    isGourmet ? "tracking-[0.04em]" : ""
                  }`}
                >
                  {site.nome_empresa}
                </p>
                <p className="truncate text-xs" style={{ color: theme.muted }}>
                  {theme.eyebrow} · {site.cidade}
                </p>
              </div>
            </div>
            <a
              href={waLink(site.whatsapp, "Olá! Quero fazer um pedido.")}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white ${
                isShopify ? "rounded-md" : isGourmet ? "rounded-full" : "rounded-xl"
              }`}
              style={{ background: accent }}
            >
              <MessageCircle className="size-3.5" />
              WhatsApp
            </a>
          </div>
        </header>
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
      </div>
    );
  }

  return (
    <div className={fontVars}>
      <Layout {...layoutProps} content={contentForLayout} />
    </div>
  );
}
