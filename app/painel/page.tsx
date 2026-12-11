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
  title: "Painel do Cliente — MYN",
  description: "Acesse o painel de edição do seu site ou loja.",
};

export default async function PainelLoginPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) || {};
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value) qs.set(key, value);
    else if (Array.isArray(value) && value[0]) qs.set(key, value[0]);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const user = await getSupabaseAuthUser();
  if (user) redirect(`/painel/gerenciar${suffix}`);
  const session = await readPainelSessionFromCookies();
  if (session?.siteId) redirect(`/painel/gerenciar${suffix}`);

  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-painel-sans)]`}
      active="painel"
    >
      <main className={vt.main}>
        <div>
          <span className={vt.glassBadge}>Cliente</span>
          <div className="mt-4 flex items-center gap-2">
            <VitrineLogo size="sm" href={false} className="text-zinc-500" />
          </div>
          <h1 className={`mt-2 ${vt.title}`}>Área do Cliente</h1>
          <p className={`mt-2 max-w-xl ${vt.subtitle}`}>
            Acesse o painel para editar cardápio, identidade visual e pedidos.
          </p>
        </div>
        <div className={`${vt.card} mx-auto w-full max-w-lg border-zinc-200/80 bg-zinc-50/40`}>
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
