import { randomInt } from "node:crypto";

/** 6-digit numeric access code for the client painel. */
export function generateAccessCode(): string {
  return String(randomInt(100000, 1000000));
}

/** Digits-only WhatsApp for comparisons. */
export function normalizeWhatsappDigits(value: string): string {
  return String(value || "").replace(/\D+/g, "");
}

export function codesMatch(stored: unknown, input: string): boolean {
  const a = String(stored || "").replace(/\D+/g, "");
  const b = String(input || "").replace(/\D+/g, "");
  return a.length === 6 && b.length === 6 && a === b;
}

/** Next charge ~30 days out (ISO date YYYY-MM-DD). */
export function nextChargeDateISO(from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}
