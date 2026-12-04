import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AdminSaquesClient } from "@/components/saas/AdminSaquesClient";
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
  title: "Admin · Saques",
  description: "Painel interno de saques Pix e resgates VIP.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/admin/saques" },
};

export default function AdminSaquesPage() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-admin-sans)]`}
      withHeader={false}
    >
      <AdminSaquesClient />
    </VitrinePageShell>
  );
}
