import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AtivarLojaClient } from "@/app/ativar-loja/[id]/AtivarLojaClient";
import { VitrinePageShell } from "@/components/saas/VitrineShell";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-ativar",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Publicar minha loja",
  robots: { index: false, follow: false },
};

export default async function AtivarLojaPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-ativar)]`}
      withHeader={false}
    >
      <AtivarLojaClient id={id} />
    </VitrinePageShell>
  );
}
