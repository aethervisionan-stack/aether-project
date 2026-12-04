import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { VitrinePageShell, vt } from "@/components/saas/VitrineShell";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#F5F5F7",
  width: "device-width",
  initialScale: 1,
  // Override root dark color-scheme so the SaaS landing does not flash
  // between onyx body and light vitrine shell on remount/HMR.
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: "Vitrine — Site ou loja profissional em minutos",
  description:
    "Crie um site institucional ou um cardápio digital com Pix e pedidos no WhatsApp — sem comissão, em quatro passos.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Seu site ou loja profissional para vendas automáticas em minutos",
    description:
      "Site institucional ou cardápio digital com Pix e WhatsApp. Sem comissão.",
    locale: "pt_BR",
    type: "website",
    url: "/",
  },
};

export default function Page() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-vt-sans)]`}
      active="criar"
    >
      <Suspense fallback={null}>
        <AfiliadoRefCapture />
      </Suspense>
      <main className={vt.main}>
        <div>
          <h1 className={vt.title}>
            Seu site ou loja profissional para vendas automáticas em minutos
          </h1>
          <p className={`mt-3 max-w-2xl ${vt.subtitle}`}>
            Site institucional ou cardápio digital com Pix e pedidos no
            WhatsApp — sem comissão.
          </p>
        </div>

        <div className={vt.card}>
          <Suspense
            fallback={
              <div className="flex min-h-[22rem] items-center justify-center text-sm text-zinc-400">
                Carregando…
              </div>
            }
          >
            <SiteGeneratorForm />
          </Suspense>
        </div>
      </main>
    </VitrinePageShell>
  );
}
