import type { CatalogoProduto } from "@/lib/saas/commerce";
import { parseSelectedComplements } from "@/lib/saas/complementos";

export type RepricedLine = {
  product: CatalogoProduto;
  qty: number;
  subtotal: number;
  notes: string;
  complementos: ReturnType<typeof parseSelectedComplements>;
};

function money(value: number): number {
  return Number((Math.round(value * 100) / 100).toFixed(2));
}

function officialComplementPrice(
  product: CatalogoProduto,
  grupoId: string,
  opcaoId: string,
  nome: string,
): number | null {
  for (const group of product.complementos_grupos || []) {
    if (group.id !== grupoId && group.titulo !== grupoId) continue;
    const option = group.opcoes.find(
      (row) => row.id === opcaoId || row.nome === nome,
    );
    if (option && !option.pausado) return Math.max(0, Number(option.preco) || 0);
  }
  const addon = (product.adicionais || []).find(
    (row) => row.id === opcaoId || row.nome === nome,
  );
  if (addon) return Math.max(0, Number(addon.preco) || 0);
  return null;
}

export function repriceCartFromCatalog(
  catalog: CatalogoProduto[],
  linesRaw: unknown[],
): { lines: RepricedLine[]; valorProdutos: number } {
  const byId = new Map(catalog.map((item) => [item.id, item]));
  const lines: RepricedLine[] = [];

  for (const raw of linesRaw.slice(0, 80)) {
    const row = (raw || {}) as Record<string, unknown>;
    const productRaw = (row.product || row) as Record<string, unknown>;
    const id = String(productRaw.id || row.id || "").trim();
    const official = byId.get(id);
    if (!official || official.pausado) {
      throw new Error("Item do pedido não está no cardápio oficial da loja.");
    }
    const qty = Math.max(1, Math.min(99, Math.round(Number(row.qty ?? 1) || 1)));
    const selected = parseSelectedComplements(row.complementos).map((item) => {
      const price = officialComplementPrice(
        official,
        item.grupoId,
        item.opcaoId,
        item.nome,
      );
      if (price == null) {
        throw new Error("Complemento inválido para este item.");
      }
      return { ...item, preco: price };
    });
    const extras = selected.reduce(
      (sum, item) => sum + item.preco * item.qty,
      0,
    );
    const unit = Math.max(0, Number(official.preco) || 0) + extras;
    if (unit < 0) throw new Error("Preço oficial inválido.");
    lines.push({
      product: { ...official, preco: Math.max(0, Number(official.preco) || 0) },
      qty,
      subtotal: money(unit * qty),
      notes: String(row.notes || "").slice(0, 280),
      complementos: selected,
    });
  }

  if (lines.length === 0) throw new Error("cart/items required");
  const valorProdutos = money(lines.reduce((sum, line) => sum + line.subtotal, 0));
  if (!(valorProdutos > 0)) throw new Error("Total do pedido inválido.");
  return { lines, valorProdutos };
}
