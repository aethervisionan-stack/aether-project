import { randomUUID } from "crypto";
import { formatBRL } from "@/lib/saas/commerce";
import {
  buildAppointmentClientMessage,
  formatDurationLabel,
} from "@/lib/saas/manual-service";

export { buildAppointmentClientMessage };

export type AppointmentServiceLine = {
  id: string;
  nome: string;
  qty: number;
  preco: number;
  subtotal: number;
};

export type SiteAppointment = {
  id: string;
  siteId: string;
  empresa: string;
  ownerWhatsapp: string;
  status: "pending" | "confirmed" | "cancelled";
  services: AppointmentServiceLine[];
  total: number;
  durationMinutes: number;
  dateIso: string;
  dateLabel: string;
  timeSlot: string;
  customerName: string;
  customerWhatsapp: string;
  notes: string;
  ticketMessage: string;
  createdAt: string;
};

export type CreateAppointmentInput = {
  siteId: string;
  empresa: string;
  ownerWhatsapp: string;
  services: { id: string; nome: string; qty: number; preco: number }[];
  total: number;
  durationMinutes: number;
  dateIso: string;
  dateLabel: string;
  timeSlot: string;
  customerName: string;
  customerWhatsapp: string;
  notes?: string;
};

const g = globalThis as typeof globalThis & {
  __saasSiteAppointments?: Map<string, SiteAppointment>;
};

function store(): Map<string, SiteAppointment> {
  if (!g.__saasSiteAppointments) g.__saasSiteAppointments = new Map();
  return g.__saasSiteAppointments;
}

export function buildAppointmentOwnerTicket(
  appt: Omit<SiteAppointment, "ticketMessage">,
): string {
  const lista = appt.services
    .map((s) => `• ${s.qty}x ${s.nome} — ${formatBRL(s.subtotal)}`)
    .join("\n");
  return (
    `*📅 AGENDAMENTO — ${appt.empresa}*\n` +
    `━━━━━━━━━━━━━━\n` +
    `*ID:* #${appt.id.slice(0, 8).toUpperCase()}\n` +
    `*Status:* Aguardando confirmação\n` +
    `*Cliente:* ${appt.customerName}\n` +
    `*WhatsApp:* ${appt.customerWhatsapp}\n` +
    `*Data:* ${appt.dateLabel} às ${appt.timeSlot}\n` +
    `*Duração est.:* ${formatDurationLabel(appt.durationMinutes)}\n\n` +
    `*Serviços:*\n${lista}\n\n` +
    `*Valor estimado:* ${formatBRL(appt.total)}\n` +
    (appt.notes.trim() ? `*Obs.:* ${appt.notes.trim()}\n` : "") +
    `━━━━━━━━━━━━━━\n` +
    `Pagamento no local · confirme o horário com o cliente.`
  );
}

export function createSiteAppointment(
  input: CreateAppointmentInput,
): SiteAppointment {
  const id = randomUUID();
  const services: AppointmentServiceLine[] = input.services.map((s) => ({
    id: s.id,
    nome: s.nome,
    qty: Math.max(1, s.qty || 1),
    preco: s.preco,
    subtotal: s.preco * Math.max(1, s.qty || 1),
  }));
  const base: Omit<SiteAppointment, "ticketMessage"> = {
    id,
    siteId: input.siteId,
    empresa: input.empresa,
    ownerWhatsapp: input.ownerWhatsapp,
    status: "pending",
    services,
    total: input.total,
    durationMinutes: input.durationMinutes,
    dateIso: input.dateIso,
    dateLabel: input.dateLabel,
    timeSlot: input.timeSlot,
    customerName: input.customerName.trim(),
    customerWhatsapp: input.customerWhatsapp.trim(),
    notes: String(input.notes || "").trim(),
    createdAt: new Date().toISOString(),
  };
  const appt: SiteAppointment = {
    ...base,
    ticketMessage: buildAppointmentOwnerTicket(base),
  };
  store().set(id, appt);
  return appt;
}

export function listSiteAppointments(siteId: string): SiteAppointment[] {
  const id = String(siteId || "").trim();
  if (!id) return [];
  return Array.from(store().values())
    .filter((a) => a.siteId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getSiteAppointment(id: string): SiteAppointment | undefined {
  return store().get(String(id || "").trim());
}
