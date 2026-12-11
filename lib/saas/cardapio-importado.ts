import {
  slugId,
  type CatalogAddon,
  type CatalogoProduto,
} from "@/lib/saas/commerce";

export type CardapioImportadoItem = {
  nome: string;
  descricao: string;
  preco: number;
  imagemUrl: string;
  adicionais: { nome: string; preco: number }[];
};

export type CardapioImportadoCategoria = {
  nome: string;
  itens: CardapioImportadoItem[];
};

export type CardapioImportado = {
  nomeLoja: string;
  categorias: CardapioImportadoCategoria[];
};

export function contarItensImportados(menu: CardapioImportado | null | undefined): number {
  if (!menu) return 0;
  return menu.categorias.reduce((sum, cat) => sum + cat.itens.length, 0);
}

export function catalogoFromImport(menu: CardapioImportado): CatalogoProduto[] {
  const rows: CatalogoProduto[] = [];
  let index = 0;
  for (const cat of menu.categorias) {
    for (const item of cat.itens) {
      const adicionais: CatalogAddon[] = item.adicionais
        .filter((addon) => addon.nome.trim())
        .slice(0, 8)
        .map((addon, addonIndex) => ({
          id: slugId("addon", addon.nome, addonIndex),
          nome: addon.nome.trim(),
          preco: addon.preco,
        }));
      const photo = item.imagemUrl.trim();
      rows.push({
        id: slugId("import", item.nome, index),
        nome: item.nome,
        descricao: item.descricao,
        preco: item.preco,
        categoria: cat.nome || "Geral",
        destaque: index < 2,
        ...(photo ? { imagemUrl: photo, photoUrl: photo } : {}),
        ...(adicionais.length ? { adicionais } : {}),
      });
      index += 1;
    }
  }
  return rows;
}
