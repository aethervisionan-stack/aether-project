import type { Metadata } from "next";
import { EntregadorEntryClient } from "@/components/entregador/EntregadorEntryClient";

export const metadata: Metadata = {
  title: "Portal do Entregador",
  description: "Entre com o código da loja e o PIN para ver as entregas em rota.",
  robots: { index: false, follow: false },
};

export default function EntregadorEntryPage() {
  return <EntregadorEntryClient />;
}
