import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-vt-display",
  display: "swap",
});

const sans = Outfit({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0a1f1c",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Vitrine — Crie o site profissional da sua empresa em 2 minutos",
  description:
    "Gere um site completo para sua empresa local com IA: textos, estilo e domínio .com.br em minutos.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Crie o site profissional da sua empresa em 2 minutos",
    description:
      "Formulário rápido via WhatsApp → site com IA, prévia e domínio .com.br.",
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
            Sites locais com IA
          </p>
        </header>

        <section className="grid flex-1 items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-4">
          <div className="vitrine-hero-copy max-w-xl lg:pt-6">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--vt-accent-strong)]">
              Do WhatsApp ao ar em minutos
            </p>
            <h1 className="font-[family-name:var(--font-vt-display)] text-[2.15rem] font-semibold leading-[1.08] tracking-tight text-[var(--vt-ink)] sm:text-5xl">
              Crie o site profissional da sua empresa em 2 minutos
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[var(--vt-muted)] sm:text-lg">
              Preencha o formulário, envie suas fotos e a IA monta textos,
              estrutura e uma prévia pronta para publicar no seu .com.br.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-[var(--vt-muted)]">
              <li className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--vt-accent)]" />
                Copy e seções geradas com gpt-4o-mini
              </li>
              <li className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--vt-accent)]" />
                Três estilos prontos para negócios locais
              </li>
              <li className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--vt-accent)]" />
                Prévia imediata + botão de WhatsApp
              </li>
            </ul>
          </div>

          <div className="vitrine-panel rounded-[1.75rem] border border-[var(--vt-line)] bg-[var(--vt-panel)] p-5 shadow-[0_30px_80px_rgba(8,30,26,0.12)] backdrop-blur-md sm:p-7">
            <SiteGeneratorForm />
          </div>
        </section>
      </main>
    </div>
  );
}
