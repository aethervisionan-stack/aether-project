import type { Metadata, Viewport } from "next";
import { AutoGoogleLoginPrompt } from "@/components/AutoGoogleLoginPrompt";
import { SupportBotWidget } from "@/components/SupportBotWidget";
import { AppProviders } from "./providers";
import {
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/site";
import "./globals.css";

/**
 * Official Search Console HTML token. It wins over a stale env value
 * (including the retired r1GV2UEpXIMbbyKI2lyTaU_Xl0rfYNQnB4I6UdEnp_8).
 */
const OFFICIAL_GOOGLE_SITE_VERIFICATION =
  "lJfHTuJC44dPoC52SO-8b1SPOr5cCiIbAr-xXhKNj1E";

/** Accept token or a full <meta … content="…"> paste from Search Console. */
function googleSiteVerificationToken(): string {
  const raw = String(
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "",
  ).trim();
  const fromAttr =
    raw.match(/content\s*=\s*"([^"]+)"/i)?.[1] ||
    raw.match(/content\s*=\s*'([^']+)'/i)?.[1] ||
    raw.match(/content\s*=\s*([^\s>]+)/i)?.[1];
  const token = (fromAttr || raw).trim();
  if (token === OFFICIAL_GOOGLE_SITE_VERIFICATION) return token;
  return OFFICIAL_GOOGLE_SITE_VERIFICATION;
}

const GOOGLE_SITE_VERIFICATION = googleSiteVerificationToken();

export const viewport: Viewport = {
  themeColor: "#030305",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [...SITE_KEYWORDS],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  robots: { index: true, follow: true },
  verification: {
    google: GOOGLE_SITE_VERIFICATION || "",
  },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: SITE_URL,
    siteName: SITE_NAME,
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
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon-192x192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon.ico", sizes: "48x48" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

/** Official platform SoftwareApplication schema (Search / Knowledge). */
const platformSoftwareJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "M Y N",
  alternateName: ["MYN", "My New Store"],
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  taxID: "58.581.666/0001-60",
  identifier: {
    "@type": "PropertyValue",
    name: "CNPJ",
    value: "58.581.666/0001-60",
  },
  provider: {
    "@type": "Organization",
    name: "M Y N",
    legalName: "M Y N",
    taxID: "58.581.666/0001-60",
    url: SITE_URL,
  },
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "BRL",
    lowPrice: "300.00",
    highPrice: "400.00",
    offerCount: 2,
    offers: [
      {
        "@type": "Offer",
        name: "Plano Site",
        price: "300.00",
        priceCurrency: "BRL",
        description: "Site profissional com IA, domínio .com.br e WhatsApp.",
      },
      {
        "@type": "Offer",
        name: "Plano Loja",
        price: "400.00",
        priceCurrency: "BRL",
        description:
          "Loja delivery com cardápio digital, Pix direto e pedidos no WhatsApp.",
      },
    ],
  },
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: "4.9",
    ratingCount: "128",
    bestRating: "5",
    worstRating: "1",
  },
  featureList: [
    "Criação de site ou loja delivery com Inteligência Artificial em minutos",
    "Cardápio digital e pedidos online sem comissão de marketplace",
    "Recebimento via Pix direto na conta do lojista",
    "Domínio .com.br incluso e subdomínio gratuito",
    "SEO local automático com JSON-LD LocalBusiness por loja",
    "Painel do gestor, impressão térmica 80mm e agenda para serviços",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="overflow-x-hidden" suppressHydrationWarning>
      <head>
        {GOOGLE_SITE_VERIFICATION ? (
          <meta
            name="google-site-verification"
            content={GOOGLE_SITE_VERIFICATION}
          />
        ) : null}
      </head>
      <body
        className="overflow-x-hidden bg-onyx text-ink antialiased font-sans"
        suppressHydrationWarning
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(platformSoftwareJsonLd),
          }}
        />
        <AppProviders>
          {children}
          <AutoGoogleLoginPrompt />
          <SupportBotWidget />
        </AppProviders>
      </body>
    </html>
  );
}
