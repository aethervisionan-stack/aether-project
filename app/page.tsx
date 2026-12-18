import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { LandingHome } from "@/components/saas/LandingHome";
import { VitrinePageShell } from "@/components/saas/VitrineShell";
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
  themeColor: "#09090B",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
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
        alt: "MYN — site ou loja delivery com IA",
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
        alt: "MYN — site ou loja delivery com IA",
      },
    ],
  },
};

const jsonLdGraph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "MYN",
      alternateName: ["M Y N", "My New Store"],
      url: "https://www.mynewstore.com.br",
      logo: "https://www.mynewstore.com.br/icon-192x192.png",
    },
    {
      "@type": "SoftwareApplication",
      name: "MYN",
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
          name: "O que é o MYN?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "O MYN é uma plataforma brasileira com Inteligência Artificial que cria sites profissionais e lojas delivery em minutos, com Pix direto, entrega 99 e domínio .com.br incluso.",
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
            text: "No programa MYN Partners você cria sites e lojas para comércios locais com a nossa IA, recebe comissão Pix na ativação e R$ 20,00/mês eternamente por cada loja ativa indicada.",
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
      headerTone="blackGlass"
      headerVariant="landing"
      footerTone="dark"
      pageTone="dark"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdGraph) }}
      />
      <Suspense fallback={null}>
        <AfiliadoRefCapture />
      </Suspense>
      <LandingHome />
    </VitrinePageShell>
  );
}
