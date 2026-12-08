import { NextResponse } from "next/server";
import {
  createSiteAppointment,
  listSiteAppointments,
} from "@/lib/saas/appointments";
import { estimateDurationMinutes } from "@/lib/saas/manual-service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const siteId = String(searchParams.get("siteId") || "").trim();
  if (!siteId) {
    return NextResponse.json({ error: "siteId required" }, { status: 400 });
  }
  return NextResponse.json({
    appointments: listSiteAppointments(siteId),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      siteId?: string;
      empresa?: string;
      ownerWhatsapp?: string;
      services?: { id?: string; nome?: string; qty?: number; preco?: number }[];
      total?: number;
      durationMinutes?: number;
      dateIso?: string;
      dateLabel?: string;
      timeSlot?: string;
      customerName?: string;
      customerWhatsapp?: string;
      notes?: string;
    };

    const siteId = String(body.siteId || "").trim();
    const empresa = String(body.empresa || "").trim();
    const ownerWhatsapp = String(body.ownerWhatsapp || "").trim();
    const customerName = String(body.customerName || "").trim();
    const customerWhatsapp = String(body.customerWhatsapp || "").trim();
    const dateIso = String(body.dateIso || "").trim();
    const dateLabel = String(body.dateLabel || "").trim();
    const timeSlot = String(body.timeSlot || "").trim();
    const services = (Array.isArray(body.services) ? body.services : [])
      .map((s, i) => ({
        id: String(s.id || `svc-${i + 1}`),
        nome: String(s.nome || "").trim(),
        qty: Math.max(1, Number(s.qty) || 1),
        preco: Number(s.preco) || 0,
      }))
      .filter((s) => s.nome);

    if (!siteId || !empresa) {
      return NextResponse.json(
        { error: "siteId and empresa required" },
        { status: 400 },
      );
    }
    if (services.length === 0) {
      return NextResponse.json(
        { error: "services required" },
        { status: 400 },
      );
    }
    if (!customerName || !customerWhatsapp) {
      return NextResponse.json(
        { error: "customerName and customerWhatsapp required" },
        { status: 400 },
      );
    }
    if (!dateIso || !dateLabel || !timeSlot) {
      return NextResponse.json(
        { error: "date and timeSlot required" },
        { status: 400 },
      );
    }

    const total =
      typeof body.total === "number" && body.total >= 0
        ? body.total
        : services.reduce((n, s) => n + s.preco * s.qty, 0);
    const durationMinutes =
      typeof body.durationMinutes === "number" && body.durationMinutes > 0
        ? body.durationMinutes
        : estimateDurationMinutes(services.reduce((n, s) => n + s.qty, 0));

    const appointment = createSiteAppointment({
      siteId,
      empresa,
      ownerWhatsapp,
      services,
      total,
      durationMinutes,
      dateIso,
      dateLabel,
      timeSlot,
      customerName,
      customerWhatsapp,
      notes: String(body.notes || ""),
    });

    return NextResponse.json({ appointment });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "appointment_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
