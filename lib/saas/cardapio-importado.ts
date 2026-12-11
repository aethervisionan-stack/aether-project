import {
  slugId,
  type CatalogAddon,
  type CatalogoProduto,
} from "@/lib/saas/commerce";

/** [ymin, xmin, ymax, xmax] de 0 a 1000, no padrão box_2d do Gemini. */
export type MenuImageBox = [number, number, number, number];

export type CardapioImportadoItem = {
  nome: string;
  descricao: string;
  preco: number;
  imagemUrl: string;
  /** Foto HD do nicho, usada quando o print não tem foto desse item. */
  imagemFallback?: string;
  /** Foto real recortada do print. Só existe no navegador. */
  fotoRecortada?: File;
  imageBox: MenuImageBox | null;
  /** Índice do arquivo enviado (0 = primeira imagem). */
  arquivoIndex: number;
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

export function fotosRecortadasFromImport(menu: CardapioImportado): Array<File | null> {
  const files: Array<File | null> = [];
  for (const cat of menu.categorias) {
    for (const item of cat.itens) {
      files.push(item.fotoRecortada instanceof File ? item.fotoRecortada : null);
    }
  }
  return files;
}

export function catalogoFromImport(
  menu: CardapioImportado,
  opts?: { preview?: boolean },
): CatalogoProduto[] {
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
      const raw = item.imagemUrl.trim();
      const fallback = String(item.imagemFallback || "").trim();
      const ephemeral = raw.startsWith("data:") || raw.startsWith("blob:");
      const photo = opts?.preview
        ? ephemeral
          ? raw
          : raw || fallback
        : ephemeral
          ? fallback
          : raw || fallback;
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
