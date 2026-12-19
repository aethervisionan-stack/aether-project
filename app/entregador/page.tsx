import type { Metadata } from "next";
import { EntregadorEntryClient } from "@/components/entregador/EntregadorEntryClient";
import { sanitizeDomainSlug } from "@/lib/saas/domain";

export const metadata: Metadata = {
  title: "Portal do Entregador",
  description: "Entre ou cadastre-se como entregador parceiro da loja.",
  robots: { index: false, follow: false },
};

export default async function EntregadorEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ loja?: string }>;
}) {
  const query = await searchParams;
  return (
    <EntregadorEntryClient
      initialLoja={sanitizeDomainSlug(String(query.loja || ""))}
    />
  );
}
