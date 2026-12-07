import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import { DemoNicheClient } from "@/components/saas/DemoNicheClient";
import {
  demoNicheSlugs,
  getDemoNiche,
} from "@/lib/saas/demo-niches";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

type PageProps = {
  params: Promise<{ nicho: string }>;
};

export function generateStaticParams() {
  return demoNicheSlugs().map((nicho) => ({ nicho }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { nicho } = await params;
  const demo = getDemoNiche(nicho);
  if (!demo) {
    return { title: `Demo · ${SITE_NAME}` };
  }
  const title = `${demo.storeName} — prévia interativa · ${SITE_NAME}`;
  const description = `${demo.blurb} Teste edição ao vivo e monte a sua vitrine.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/demo/${demo.slug}` },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/demo/${demo.slug}`,
      siteName: SITE_NAME,
      locale: "pt_BR",
      type: "website",
    },
  };
}

export default async function DemoNichoPage({ params }: PageProps) {
  const { nicho } = await params;
  const demo = getDemoNiche(nicho);
  if (!demo) notFound();

  return (
    <div
      lang="pt-BR"
      className={`${sans.variable} font-[family-name:var(--font-vt-sans)] antialiased`}
    >
      <DemoNicheClient demo={demo} />
    </div>
  );
}
