import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { VitrinePageShell, vt } from "@/components/saas/VitrineShell";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";
import {
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/site";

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
  title: {
    absolute: SITE_TITLE,
  },
  description: SITE_DESCRIPTION,
  keywords: [...SITE_KEYWORDS],
  alternates: { canonical: "/" },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "pt_BR",
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "Vitrine — site ou loja delivery com IA",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "Vitrine — site ou loja delivery com IA",
      },
    ],
  },
};

const jsonLdGraph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "Vitrine",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      offers: {
        "@type": "Offer",
        price: "70.00",
        priceCurrency: "BRL",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "70.00",
          priceCurrency: "BRL",
          billingDuration: "P1M",
          unitText: "mês",
        },
      },
      featureList: [
        "Criação de site ou loja delivery com Inteligência Artificial",
        "Recebimento via Pix direto na conta do lojista",
        "Entrega automática com parceiros 99",
        "Domínio .com.br incluso",
        "0% de comissão sobre vendas",
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "O que é a Vitrine?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "A Vitrine é uma plataforma brasileira com Inteligência Artificial que cria sites profissionais e lojas delivery em minutos, com Pix direto, entrega 99 e domínio .com.br incluso.",
          },
        },
        {
          "@type": "Question",
          name: "Quanto custa e o domínio .com.br está incluso?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "O plano custa R$ 70,00 por mês e o domínio .com.br está incluso na ativação, sem taxa por pedido e sem comissão de marketplace.",
          },
        },
        {
          "@type": "Question",
          name: "Como funciona o recebimento via Pix e entrega 99?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "O cliente paga via Pix direto para o lojista, sem comissão de marketplace. Pedidos com entrega disparam automaticamente um motoqueiro parceiro da 99.",
          },
        },
        {
          "@type": "Question",
          name: "Como ganhar dinheiro como parceiro afiliado?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No programa Vitrine Partners você cria sites e lojas para comércios locais com a nossa IA, recebe comissão Pix na ativação e R$ 20,00/mês eternamente por cada loja ativa indicada.",
          },
        },
      ],
    },
  ],
};

export default function Page() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-vt-sans)]`}
      active="criar"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdGraph) }}
      />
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
