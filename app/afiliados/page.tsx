import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import { AfiliadosClient } from "@/components/saas/AfiliadosClient";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-afiliado-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#f8fafc",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: "Parceiro Black Premium — Vitrine",
  description:
    "Trilha VIP 1–7, comissão dinâmica até R$ 180 e pódio mensal Top 1–3 com prêmios Pix.",
  alternates: { canonical: "/afiliados" },
};

export default function AfiliadosPage() {
  return (
    <div
      lang="pt-BR"
      className={`${sans.variable} vitrine-shell min-h-screen font-[family-name:var(--font-afiliado-sans)] antialiased`}
    >
      <main className="relative mx-auto flex min-h-screen max-w-3xl flex-col px-4 pb-12 pt-8 sm:max-w-4xl sm:px-6">
        <header className="mb-6 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-slate-900"
          >
            Vitrine
          </Link>
          <Link
            href="/painel"
            className="rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm"
          >
            Área do Cliente
          </Link>
        </header>
        <AfiliadosClient />
      </main>
    </div>
  );
}
