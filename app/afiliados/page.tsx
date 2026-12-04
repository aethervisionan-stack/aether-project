import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { AfiliadosClient } from "@/components/saas/AfiliadosClient";
import { VitrinePageShell } from "@/components/saas/VitrineShell";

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
  title: "Vitrine Partners",
  description:
    "Programa de parceiros — VIP 1–7, comissão dinâmica até R$ 180 e ranking mensal Top 10.",
  alternates: { canonical: "/afiliados" },
};

export default function AfiliadosPage() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-afiliado-sans)]`}
      active="afiliados"
      withHeader={false}
    >
      <Suspense fallback={null}>
        <AfiliadoRefCapture />
      </Suspense>
      <AfiliadosClient />
    </VitrinePageShell>
  );
}
