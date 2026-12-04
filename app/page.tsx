import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { ClienteAreaHeaderLink } from "@/components/saas/ClienteAreaHeaderLink";
import { ParceiroHeaderLink } from "@/components/saas/ParceiroHeaderLink";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#f8fafc",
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
    <div
      lang="pt-BR"
      className={`${sans.variable} vitrine-shell min-h-screen font-[family-name:var(--font-vt-sans)] antialiased`}
    >
      <Suspense fallback={null}>
        <AfiliadoRefCapture />
      </Suspense>
      <main className="relative mx-auto flex min-h-screen max-w-xl flex-col px-4 pb-10 pt-8 sm:px-6">
        <header className="mb-8 flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-2.5">
            <p className="text-lg font-semibold tracking-tight text-slate-900">
              Vitrine
            </p>
            <ParceiroHeaderLink />
          </div>
          <ClienteAreaHeaderLink />
        </header>

        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Seu site ou loja profissional para vendas automáticas em minutos
          </h1>
          <p className="mt-3 max-w-md text-base leading-relaxed text-slate-500">
            Site institucional ou cardápio digital com Pix e pedidos no
            WhatsApp — sem comissão.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
          <Suspense
            fallback={
              <div className="flex min-h-[22rem] items-center justify-center text-sm text-slate-400">
                Carregando…
              </div>
            }
          >
            <SiteGeneratorForm />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
