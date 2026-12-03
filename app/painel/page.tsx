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
  themeColor: "#090D16",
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
      className={`${sans.variable} min-h-screen font-[family-name:var(--font-painel-sans)] antialiased`}
      style={{
        background:
          "radial-gradient(900px 480px at 10% -10%, rgba(37,99,235,0.28), transparent 55%), radial-gradient(700px 420px at 95% 5%, rgba(16,185,129,0.16), transparent 50%), linear-gradient(165deg, #090D16 0%, #0B1220 48%, #0A1628 100%)",
      }}
    >
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-col items-center gap-3">
          <PainelBackHome />
          <p className="text-sm font-semibold tracking-wide text-emerald-300/90">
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
