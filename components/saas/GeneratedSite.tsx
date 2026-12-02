"use client";

import { Cormorant_Garamond, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import { useMemo } from "react";
import { EditorialLuxoLayout } from "@/components/saas/layouts/EditorialLuxo";
import { ImpactoLocalLayout } from "@/components/saas/layouts/ImpactoLocal";
import { TechConversaoLayout } from "@/components/saas/layouts/TechConversao";
import { MediaPlaceholder } from "@/components/saas/layouts/placeholders";
import { TransactionPanel } from "@/components/saas/TransactionPanel";
import { waLink } from "@/components/saas/layouts/shared";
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
    // Institutional site never mounts store catalog strip
    recursosVendas: content.recursosVendas.filter((r) => r !== "loja"),
    modulos: showCalc
      ? Array.from(new Set([...content.modulos, "calculadora" as const]))
      : content.modulos,
  };

  // ——— Loja Virtual / Delivery only (no Sobre / Como Funciona stack) ———
  if (isLoja) {
    const logo = site.imagens_urls?.[0];
    return (
      <div className={`${fontVars} min-h-screen bg-slate-50 text-slate-900`}>
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logo}
                  alt=""
                  className="size-10 rounded-xl object-cover"
                />
              ) : (
                <MediaPlaceholder
                  primary={content.corPrimaria}
                  secondary={content.corSecundaria}
                  initials={site.nome_empresa}
                  variant="logo"
                  className="size-10"
                />
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{site.nome_empresa}</p>
                <p className="truncate text-xs text-slate-500">
                  Delivery · {site.cidade}
                </p>
              </div>
            </div>
            <a
              href={waLink(site.whatsapp, "Olá! Quero fazer um pedido.")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white"
              style={{ background: content.corPrimaria }}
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
        />
      </div>
    );
  }

  // ——— Site Profissional only (institutional — no cart) ———
  return (
    <div className={fontVars}>
      <Layout {...layoutProps} content={contentForLayout} />
    </div>
  );
}
