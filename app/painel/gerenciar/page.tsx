import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PainelGerenciarClient } from "@/components/saas/PainelGerenciarClient";
import { VitrinePageShell } from "@/components/saas/VitrineShell";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-painel-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#F5F5F7",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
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
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-painel-sans)]`}
      active="painel"
      withHeader={false}
    >
      <Suspense
        fallback={
          <div className="flex min-h-[40vh] items-center justify-center text-zinc-500">
            Carregando painel…
          </div>
        }
      >
        <PainelGerenciarClient />
      </Suspense>
    </VitrinePageShell>
  );
}
