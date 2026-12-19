import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntregadorPortalClient } from "@/components/entregador/EntregadorPortalClient";
import { loadDriverSite } from "@/lib/saas/entregador-portal";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadDriverSite(slug);
  return {
    title: loaded ? `Entregas · ${loaded.site.nome_empresa}` : "Entregas",
    robots: { index: false, follow: false },
  };
}

export default async function EntregadorPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const loaded = await loadDriverSite(slug);
  if (!loaded) notFound();
  return (
    <EntregadorPortalClient
      slug={slug}
      storeName={loaded.site.nome_empresa}
      initialToken={String(query.token || "").trim()}
    />
  );
}
