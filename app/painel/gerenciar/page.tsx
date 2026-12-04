import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PainelBackHome } from "@/components/saas/PainelBackHome";
import { PainelGerenciarClient } from "@/components/saas/PainelGerenciarClient";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-painel-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#070709",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export const metadata: Metadata = {
  title: "Gerenciar site — Painel Vitrine",
  description: "Visão geral, catálogo, identidade visual, pagamentos e assinatura.",
};

export default async function PainelGerenciarPage() {
  const user = await getSupabaseAuthUser();
  const session = await readPainelSessionFromCookies();
  if (!user && !session?.siteId) redirect("/painel");

  return (
    <div
      lang="pt-BR"
      className={`${sans.variable} min-h-screen bg-[#070709] font-[family-name:var(--font-painel-sans)] text-zinc-100 antialiased`}
    >
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6">
          <PainelBackHome />
        </div>
        <Suspense
          fallback={
            <div className="flex min-h-[40vh] items-center justify-center text-zinc-500">
              Carregando painel…
            </div>
          }
        >
          <PainelGerenciarClient />
        </Suspense>
      </main>
    </div>
  );
}
