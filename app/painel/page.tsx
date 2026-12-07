import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { VitrineLogo } from "@/components/VitrineLogo";
import { PainelLoginClient } from "@/components/saas/PainelLoginClient";
import { VitrinePageShell, vt } from "@/components/saas/VitrineShell";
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
  title: "Painel do Cliente — MyStore",
  description: "Acesse o painel de edição do seu site ou loja.",
};

export default async function PainelLoginPage() {
  const user = await getSupabaseAuthUser();
  if (user) redirect("/painel/gerenciar");
  const session = await readPainelSessionFromCookies();
  if (session?.siteId) redirect("/painel/gerenciar");

  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-painel-sans)]`}
      active="painel"
    >
      <main className={vt.main}>
        <div>
          <VitrineLogo size="sm" href={false} className="text-zinc-500" />
          <h1 className={`mt-2 ${vt.title}`}>Área do Cliente</h1>
          <p className={`mt-2 max-w-xl ${vt.subtitle}`}>
            Entre para gerenciar domínio, catálogo, identidade visual e
            assinatura — R$&nbsp;70/mês, Pix Asaas, 0% por pedido.
          </p>
        </div>
        <div className={vt.card}>
          <Suspense
            fallback={
              <div className="space-y-4" aria-busy="true" aria-label="Carregando login">
                <div className={`${vt.skeleton} h-4 w-32`} />
                <div className={`${vt.skeleton} h-11 w-full`} />
                <div className={`${vt.skeleton} h-11 w-full`} />
                <div className={`${vt.skeleton} h-11 w-full`} />
              </div>
            }
          >
            <PainelLoginClient />
          </Suspense>
        </div>
      </main>
    </VitrinePageShell>
  );
}
