import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PainelBackHome } from "@/components/saas/PainelBackHome";
import { PainelLoginClient } from "@/components/saas/PainelLoginClient";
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
  title: "Painel do Cliente — Vitrine",
  description: "Acesse o painel de edição do seu site ou loja.",
};

export default async function PainelLoginPage() {
  const user = await getSupabaseAuthUser();
  if (user) redirect("/painel/gerenciar");
  const session = await readPainelSessionFromCookies();
  if (session?.siteId) redirect("/painel/gerenciar");

  return (
    <div
      lang="pt-BR"
      className={`${sans.variable} min-h-screen bg-[#070709] font-[family-name:var(--font-painel-sans)] text-zinc-100 antialiased`}
    >
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-col items-center gap-3">
          <PainelBackHome />
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">
            Vitrine · Painel
          </p>
        </div>
        <Suspense fallback={null}>
          <PainelLoginClient />
        </Suspense>
      </main>
    </div>
  );
}
