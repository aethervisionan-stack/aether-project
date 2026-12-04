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
  themeColor: "#070709",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export const metadata: Metadata = {
  title: "Vitrine Private Partners",
  description:
    "Programa Oficial de Expansão Comercial — Tier I–VII, comissão dinâmica até R$ 180 e ranking mensal Top 10.",
  alternates: { canonical: "/afiliados" },
};

export default function AfiliadosPage() {
  return (
    <div
      lang="pt-BR"
      className={`${sans.variable} min-h-screen bg-[#070709] font-[family-name:var(--font-afiliado-sans)] text-zinc-100 antialiased`}
    >
      <main className="relative mx-auto flex min-h-screen max-w-3xl flex-col px-4 pb-16 pt-8 sm:max-w-4xl sm:px-6">
        <header className="mb-8 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="text-sm font-semibold tracking-[0.14em] text-zinc-100"
          >
            VITRINE
          </Link>
          <Link
            href="/painel"
            className="rounded-lg border border-zinc-800/80 bg-[#0F1015] px-3 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
          >
            Área do Cliente
          </Link>
        </header>
        <AfiliadosClient />
      </main>
    </div>
  );
}
