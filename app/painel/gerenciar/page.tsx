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
  themeColor: "#090D16",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export const metadata: Metadata = {
  title: "Gerenciar site — Painel Vitrine",
  description: "Edite cardápio, visual, Pix e assinatura do seu site.",
};

export default async function PainelGerenciarPage() {
  const user = await getSupabaseAuthUser();
  const session = await readPainelSessionFromCookies();
  if (!user && !session?.siteId) redirect("/painel");

  return (
    <div
      lang="pt-BR"
      className={`${sans.variable} min-h-screen font-[family-name:var(--font-painel-sans)] antialiased`}
      style={{
        background:
          "radial-gradient(900px 480px at 10% -10%, rgba(37,99,235,0.28), transparent 55%), radial-gradient(700px 420px at 95% 5%, rgba(16,185,129,0.16), transparent 50%), radial-gradient(600px 400px at 50% 100%, rgba(37,99,235,0.12), transparent 55%), linear-gradient(165deg, #090D16 0%, #0B1220 48%, #0A1628 100%)",
      }}
    >
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6">
          <PainelBackHome />
        </div>
        <Suspense
          fallback={
            <div className="flex min-h-[40vh] items-center justify-center text-blue-200/80">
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
