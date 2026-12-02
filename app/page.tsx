import type { Metadata, Viewport } from "next";
import { Manrope, Newsreader } from "next/font/google";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";

const display = Newsreader({
  subsets: ["latin"],
  variable: "--font-vt-display",
  display: "swap",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#071018",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Vitrine — Agência digital para empresas locais em 2 minutos",
  description:
    "Crie um site premium para sua empresa local com IA: copy persuasiva, layout mobile e domínio .com.br prontos para converter no WhatsApp.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Crie o site profissional da sua empresa em 2 minutos",
    description:
      "Mais de 1.400 empresas já colocaram sua marca no Google com a Vitrine.",
    locale: "pt_BR",
    type: "website",
    url: "/",
  },
};

export default function Page() {
  return (
    <div
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} vitrine-shell min-h-screen font-[family-name:var(--font-vt-sans)] antialiased`}
    >
      <div className="vitrine-atmosphere" aria-hidden>
        <div className="vitrine-orb vitrine-orb-a" />
        <div className="vitrine-orb vitrine-orb-b" />
        <div className="vitrine-grain" />
      </div>

      <main className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex items-center justify-between gap-4 sm:mb-10">
          <p className="font-[family-name:var(--font-vt-display)] text-2xl font-semibold tracking-tight text-[var(--vt-ink)] sm:text-3xl">
            Vitrine
          </p>
          <p className="hidden text-sm text-[var(--vt-muted)] sm:block">
            Agência digital · IA
          </p>
        </header>

        <section className="grid flex-1 items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-4">
          <div className="vitrine-hero-copy max-w-xl lg:pt-6">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--vt-accent-strong)]">
              Presença premium no Google
            </p>
            <h1 className="font-[family-name:var(--font-vt-display)] text-[2.15rem] font-semibold leading-[1.08] tracking-tight text-[var(--vt-ink)] sm:text-5xl">
              Crie o site profissional da sua empresa em 2 minutos
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[var(--vt-muted)] sm:text-lg">
              Copy persuasiva, layout mobile e domínio .com.br — uma prévia de
              agência pronta para converter no WhatsApp.
            </p>

            <div className="vitrine-proof mt-8 inline-flex items-center gap-3 rounded-full border border-[var(--vt-line)] bg-white/55 px-4 py-2 text-sm text-[var(--vt-ink)] shadow-[0_10px_30px_rgba(7,16,24,0.06)] backdrop-blur">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-teal-400 opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-teal-500" />
              </span>
              Mais de 1.400 empresas já colocaram sua marca no Google
            </div>

            <ul className="mt-8 space-y-3 text-sm text-[var(--vt-muted)]">
              <li className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--vt-accent)]" />
                Copy e FAQ gerados com Gemini 3.5 Flash Lite
              </li>
              <li className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--vt-accent)]" />
                Paleta, depoimentos e seções sob medida
              </li>
              <li className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--vt-accent)]" />
                Prévia agency-ready + ativação de domínio
              </li>
            </ul>
          </div>

          <div className="vitrine-panel rounded-[1.75rem] border border-[var(--vt-line)] bg-[var(--vt-panel)] p-5 shadow-[0_30px_80px_rgba(7,16,24,0.12)] backdrop-blur-md sm:p-7">
            <SiteGeneratorForm />
          </div>
        </section>
      </main>
    </div>
  );
}
