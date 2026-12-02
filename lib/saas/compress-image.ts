/** Client-side image compression: max width 1200px, JPEG quality 0.8 */

const MAX_WIDTH = 1200;
const JPEG_QUALITY = 0.8;
/** Refuse absurd uploads before canvas work (raw bytes). */
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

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
      reject(new Error("Não foi possível ler esta imagem. Tente outro arquivo."));
    };
    img.src = url;
  });
}

export async function compressImageFile(
  file: File,
  options?: { maxWidth?: number; quality?: number },
): Promise<File> {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif)$/i.test(file.name)) {
    throw new Error("Envie uma imagem (JPG, PNG ou WebP).");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      "Essa imagem está grande demais (máx. 12 MB). Compacte ou escolha outra foto.",
    );
  }
  // Skip tiny / already-small JPEGs that don't need work
  if (file.size < 80_000 && file.type === "image/jpeg") return file;

  try {
    const img = await loadImage(file);
    const maxWidth = options?.maxWidth ?? MAX_WIDTH;
    // Heavier compression for large originals
    const quality =
      options?.quality ??
      (file.size > 4 * 1024 * 1024 ? 0.72 : JPEG_QUALITY);
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality),
    );
    if (!blob) return file;

    const base = file.name.replace(/\.[^.]+$/, "") || "foto";
    return new File([blob], `${base}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch (err) {
    if (err instanceof Error && /MB|imagem|ler/i.test(err.message)) throw err;
    throw new Error(
      "Não foi possível processar esta imagem. Tente outro arquivo.",
    );
  }
}

export async function compressImageFiles(files: File[]): Promise<File[]> {
  return Promise.all(files.map((f) => compressImageFile(f)));
}
