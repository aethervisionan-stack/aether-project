import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { AfiliadosClient } from "@/components/saas/AfiliadosClient";
import { ParceirosMonteEmMinutos } from "@/components/saas/ParceirosMonteEmMinutos";
import { VitrinePageShell } from "@/components/saas/VitrineShell";
import {
  AFILIADOS_DESCRIPTION,
  AFILIADOS_TITLE,
  SITE_NAME,
} from "@/lib/site";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-afiliado-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#FAFAFA",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: {
    absolute: AFILIADOS_TITLE,
  },
  description: AFILIADOS_DESCRIPTION,
  alternates: { canonical: "/parceiros" },
  openGraph: {
    title: AFILIADOS_TITLE,
    description: AFILIADOS_DESCRIPTION,
    locale: "pt_BR",
    type: "website",
    url: "/parceiros",
    siteName: SITE_NAME,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "Vitrine Partners — R$ 20/mês eterno por loja ativa",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: AFILIADOS_TITLE,
    description: AFILIADOS_DESCRIPTION,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "Vitrine Partners — R$ 20/mês eterno por loja ativa",
      },
    ],
  },
};

/** Canonical affiliates portal — R$ 20/mês eternal per active store. */
export default function ParceirosPage() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-afiliado-sans)]`}
      active="afiliados"
      withHeader={false}
      cleanWorkspace
    >
      <Suspense fallback={null}>
        <AfiliadoRefCapture />
      </Suspense>
      <AfiliadosClient />
      <ParceirosMonteEmMinutos />
    </VitrinePageShell>
  );
}
