import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AfiliadosClient } from "@/components/saas/AfiliadosClient";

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
    <div
      lang="pt-BR"
      className={`${sans.variable} min-h-screen bg-[#F5F5F7] font-[family-name:var(--font-afiliado-sans)] text-[#1D1D1F] antialiased`}
    >
      <AfiliadosClient />
    </div>
  );
}
