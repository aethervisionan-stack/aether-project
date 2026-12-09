/**
 * Manual-service niches (salão, manicure, cílios, barbearia, estética, pet…)
 * — appointment booking UX instead of delivery cart.
 */

import {
  getNichePhotoPack,
  isBeautyServiceNiche,
} from "@/lib/saas/niche-photos";
import { isBeautyNichoId } from "@/lib/saas/nicho-chips";

function normalizeNiche(nicho: string | null | undefined): string {
  return String(nicho || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Beauty + pet + related appointment services (not food delivery / varejo). */
export function isManualServiceNiche(
  nicho: string | null | undefined,
): boolean {
  if (isBeautyServiceNiche(nicho) || isBeautyNichoId(nicho)) return true;
  const pack = getNichePhotoPack(nicho);
  if (pack.id === "pet") return true;
  const v = normalizeNiche(nicho);
  if (!v) return false;
  return (
    v.includes("pet") ||
    v.includes("salao") ||
    v.includes("cabel") ||
    v.includes("manicure") ||
    v.includes("pedicure") ||
    v.includes("unha") ||
    v.includes("cilio") ||
    v.includes("cilios") ||
    v.includes("sobrancel") ||
    v.includes("barbear") ||
    v.includes("estetic") ||
    v.includes("clinica") ||
    v.includes("spa") ||
    v.includes("massag") ||
    v.includes("tattoo") ||
    v.includes("tatuag")
  );
}

export const SERVICE_BOOKING_COPY = {
  catalogTitle: "Tabela de Serviços",
  catalogHint: "Toque em Agendar · finalize no WhatsApp.",
  bagLabel: "Minha Agenda",
  bagEmpty: "Sua agenda está vazia. Escolha um serviço para marcar horário.",
  fulfillmentLocal: "Atendimento no Local",
  ctaAgendar: "📅 Agendar Horário",
  ctaConfirm: "Confirmar Agendamento no WhatsApp",
  searchPlaceholder: "Buscar serviço…",
  infoAtendimento: "Com hora marcada",
  infoDuracao: "30 min a 1h30",
  infoPagamento: "No local via Pix, Cartão ou Dinheiro",
} as const;

/** ~45 min per selected service unit; clamped to 30–90 for display. */
export function estimateDurationMinutes(serviceCount: number): number {
  const n = Math.max(1, Math.floor(serviceCount) || 1);
  return Math.min(90, Math.max(30, n * 45));
}

export function formatDurationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return h === 1 ? "1h" : `${h}h`;
  return `${h}h${String(m).padStart(2, "0")}`;
}

export const BOOKING_TIME_SLOTS = [
  "09:00",
  "10:00",
  "11:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
] as const;

/** Client WhatsApp message — confirmation request (no prepaid). Safe for client bundles. */
export function buildAppointmentClientMessage(input: {
  services: { nome: string; qty: number }[];
  dateLabel: string;
  timeSlot: string;
  customerName: string;
  customerWhatsapp: string;
  total: number;
}): string {
  const lista = input.services
    .map((s) => (s.qty > 1 ? `${s.qty}x ${s.nome}` : s.nome))
    .join(", ");
  const totalStr = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(input.total);
  return (
    `Olá! Gostaria de confirmar meu agendamento pela M Y N E W S T O R E:\n` +
    `• Serviço(s): ${lista}\n` +
    `• Data e Horário: ${input.dateLabel} às ${input.timeSlot}\n` +
    `• Cliente: ${input.customerName} (${input.customerWhatsapp})\n` +
    `• Valor estimado: R$ ${totalStr} — Aguardo confirmação!`
  );
}
