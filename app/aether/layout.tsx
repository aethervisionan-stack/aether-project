import type { Metadata } from "next";
import {
  AETHER_SITE_DESCRIPTION,
  AETHER_SITE_NAME,
  AETHER_SITE_TITLE,
  SITE_URL,
} from "@/lib/site";
import { AetherProviders } from "./providers";

export const metadata: Metadata = {
  title: AETHER_SITE_TITLE,
  description: AETHER_SITE_DESCRIPTION,
  alternates: { canonical: "/aether" },
  openGraph: {
    title: AETHER_SITE_TITLE,
    description: AETHER_SITE_DESCRIPTION,
    url: `${SITE_URL}/aether`,
    siteName: AETHER_SITE_NAME,
  },
};

export default function AetherLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <AetherProviders>{children}</AetherProviders>;
}
