export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, index) => buffer[index] === byte);
}

export function detectUploadMime(buffer: Buffer): string | null {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (
    buffer.subarray(0, 6).toString("ascii") === "GIF87a" ||
    buffer.subarray(0, 6).toString("ascii") === "GIF89a"
  ) {
    return "image/gif";
  }
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }
  return null;
}

export function assertSafeUpload(input: {
  buffer: Buffer;
  filename?: string;
  declaredType?: string;
}): { mime: string } {
  const name = String(input.filename || "").toLowerCase();
  if (/\.(exe|dll|bat|cmd|js|mjs|html?|svg|php|sh|com|scr)$/i.test(name)) {
    throw new Error("Tipo de arquivo bloqueado.");
  }
  if (input.buffer.length <= 0 || input.buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error("Arquivo vazio ou maior que 8 MB.");
  }
  const mime = detectUploadMime(input.buffer);
  if (!mime || !ALLOWED.has(mime)) {
    throw new Error("Envie JPEG, PNG, WEBP, GIF ou PDF.");
  }
  return { mime };
}
