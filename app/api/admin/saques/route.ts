import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import {
  listAdminAfiliados,
  listAdminPendentes,
  marcarSaquePago,
  marcarVipResgatePago,
} from "@/lib/saas/admin-saques";
import type { VipNivelId } from "@/lib/saas/afiliados";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await assertAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const [pendentes, afiliados] = await Promise.all([
      listAdminPendentes(),
      listAdminAfiliados(),
    ]);
    return NextResponse.json({
      ok: true,
      pendentes,
      afiliados,
      counts: {
        pendentes: pendentes.length,
        afiliados: afiliados.length,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao carregar painel admin.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

type MarkBody = {
  action?: string;
  tipo?: "saque" | "vip";
  id?: string;
  afiliado_id?: string;
  nivel?: number;
};

export async function POST(request: Request) {
  const auth = await assertAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as MarkBody;
    if (body.action !== "marcar_pago") {
      return NextResponse.json(
        { error: "Ação inválida. Use action: marcar_pago." },
        { status: 400 },
      );
    }

    if (body.tipo === "saque") {
      const id = String(body.id || "").trim();
      if (!id) {
        return NextResponse.json(
          { error: "Informe o id do saque." },
          { status: 400 },
        );
      }
      const result = await marcarSaquePago(id);
      return NextResponse.json({ ok: true, tipo: "saque", ...result });
    }

    if (body.tipo === "vip") {
      const composite = String(body.id || "");
      const fromComposite = composite.startsWith("vip:")
        ? composite.split(":")
        : null;
      const resolvedAfiliado =
        String(body.afiliado_id || "").trim() ||
        (fromComposite?.[1] || "").trim();
      let nivel = Number(body.nivel);
      if (
        (!Number.isInteger(nivel) || nivel < 1 || nivel > 7) &&
        fromComposite?.[2]
      ) {
        nivel = Number(fromComposite[2]);
      }

      if (
        !resolvedAfiliado ||
        !Number.isInteger(nivel) ||
        nivel < 1 ||
        nivel > 7
      ) {
        return NextResponse.json(
          { error: "Informe afiliado_id e nivel (1–7) do resgate VIP." },
          { status: 400 },
        );
      }

      const result = await marcarVipResgatePago({
        afiliadoId: resolvedAfiliado,
        nivel: nivel as VipNivelId,
      });
      return NextResponse.json({ ok: true, tipo: "vip", ...result });
    }

    return NextResponse.json(
      { error: "Informe tipo: saque ou vip." },
      { status: 400 },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao marcar como pago.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
