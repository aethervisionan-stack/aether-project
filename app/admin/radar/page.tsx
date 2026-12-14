import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AdminRadarClient } from "@/components/saas/AdminRadarClient";
import { VitrinePageShell } from "@/components/saas/VitrineShell";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-admin-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#F5F5F7",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: "Admin · Abastecer Radar Global",
  description: "Publica lojas da concorrência no Radar Global.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/admin/radar" },
};

export default function AdminRadarPage() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-admin-sans)]`}
      withHeader={false}
    >
      <AdminRadarClient />
    </VitrinePageShell>
  );
}
