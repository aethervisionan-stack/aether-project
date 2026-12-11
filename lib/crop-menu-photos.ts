import type {
  CardapioImportadoCategoria,
  CardapioImportadoItem,
  MenuImageBox,
} from "@/lib/saas/cardapio-importado";

const MIN_PX = 40;
const MAX_EDGE = 600;
const JPEG_QUALITY = 0.88;

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler a imagem do cardápio."));
    };
    img.src = url;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Não foi possível exportar a foto recortada."));
    reader.readAsDataURL(blob);
  });
}

function boxPixels(box: MenuImageBox, width: number, height: number) {
  const [ymin, xmin, ymax, xmax] = box;
  let x0 = (xmin / 1000) * width;
  let y0 = (ymin / 1000) * height;
  let x1 = (xmax / 1000) * width;
  let y1 = (ymax / 1000) * height;
  const rawW = Math.max(0, x1 - x0);
  const rawH = Math.max(0, y1 - y0);
  const mx = Math.min(16, Math.max(4, rawW * 0.04));
  const my = Math.min(16, Math.max(4, rawH * 0.04));
  x0 = Math.max(0, x0 - mx);
  y0 = Math.max(0, y0 - my);
  x1 = Math.min(width, x1 + mx);
  y1 = Math.min(height, y1 + my);
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0), rawW, rawH };
}

export async function cropItemPhotosFromImage(
  imageFile: File | Blob,
  extractedCategories: CardapioImportadoCategoria[],
  sourceIndex = 0,
): Promise<CardapioImportadoCategoria[]> {
  const targets = extractedCategories.flatMap((cat) =>
    cat.itens.filter((item) => {
      if (!item.imageBox || item.fotoRecortada) return false;
      return (item.arquivoIndex ?? 0) === sourceIndex;
    }),
  );
  if (!targets.length) return extractedCategories;

  let img: HTMLImageElement;
  try {
    img = await loadImage(imageFile);
  } catch {
    return extractedCategories;
  }
  if (!img.width || !img.height) return extractedCategories;

  const measured = targets.map((item) => ({
    item,
    ...boxPixels(item.imageBox as MenuImageBox, img.width, img.height),
  }));
  const plausible = measured.filter((row) => row.rawW > MIN_PX && row.rawH > MIN_PX);
  const imageArea = img.width * img.height;
  const rejectFullBleed =
    plausible.length > 1 &&
    plausible.some((row) => (row.rawW * row.rawH) / imageArea > 0.9);

  const cropped = new Map<CardapioImportadoItem, { url: string; file: File }>();
  let seq = 0;
  for (const row of plausible) {
    if (rejectFullBleed && (row.rawW * row.rawH) / imageArea > 0.9) continue;
    const scale = Math.min(1, MAX_EDGE / row.w, MAX_EDGE / row.h);
    const dw = Math.max(1, Math.round(row.w * scale));
    const dh = Math.max(1, Math.round(row.h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, row.x, row.y, row.w, row.h, 0, 0, dw, dh);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((value) => resolve(value), "image/jpeg", JPEG_QUALITY),
    );
    if (!blob) continue;
    seq += 1;
    const file = new File([blob], `prato-${sourceIndex + 1}-${seq}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
    cropped.set(row.item, { url: await blobToDataUrl(blob), file });
  }

  if (!cropped.size) return extractedCategories;
  return extractedCategories.map((cat) => ({
    ...cat,
    itens: cat.itens.map((item) => {
      const hit = cropped.get(item);
      if (!hit) return item;
      const http = item.imagemUrl.startsWith("http") ? item.imagemUrl : "";
      return {
        ...item,
        imagemUrl: hit.url,
        imagemFallback: item.imagemFallback || http || undefined,
        fotoRecortada: hit.file,
      };
    }),
  }));
}
