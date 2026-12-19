const SCRIPTISH =
  /<\s*script\b|onerror\s*=|onload\s*=|javascript\s*:|<\s*iframe\b|<\s*object\b|<\s*embed\b/gi;

export function sanitizePlainText(raw: unknown, max = 4000): string {
  return String(raw || "")
    .replace(SCRIPTISH, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim()
    .slice(0, max);
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function looksLikeXss(raw: unknown): boolean {
  return SCRIPTISH.test(String(raw || ""));
}
