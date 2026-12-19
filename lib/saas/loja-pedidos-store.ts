import { getSupabaseAdmin } from "@/lib/saas/supabase";

export type LojaPedidoRow = {
  id: string;
  site_id: string;
  payload: Record<string, unknown>;
  updated_at: string;
};

function missingTable(message: string): boolean {
  return /does not exist|schema cache|42P01|Could not find the table/i.test(message);
}

function asPayload(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return raw as Record<string, unknown>;
}

async function readArchive(siteId: string): Promise<LojaPedidoRow[]> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data, error } = await supabase
    .from("sites")
    .select("conteudo_json")
    .eq("id", siteId)
    .maybeSingle();
  if (error || !data) return [];
  const content = (data.conteudo_json || {}) as { loja_pedidos_arquivo?: unknown };
  if (!Array.isArray(content.loja_pedidos_arquivo)) return [];
  const rows: LojaPedidoRow[] = [];
  for (const item of content.loja_pedidos_arquivo) {
    const payload = asPayload((item as { payload?: unknown })?.payload ?? item);
    const id = String(payload?.id || (item as { id?: string })?.id || "").trim();
    if (!id || !payload) continue;
    rows.push({
      id,
      site_id: siteId,
      payload: { ...payload, id },
      updated_at: String(
        (item as { updated_at?: string })?.updated_at || payload.updatedAt || "",
      ),
    });
  }
  return rows;
}

async function writeArchive(siteId: string, rows: LojaPedidoRow[]): Promise<void> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data, error } = await supabase
    .from("sites")
    .select("conteudo_json")
    .eq("id", siteId)
    .maybeSingle();
  if (error || !data) throw error || new Error("Loja não encontrada.");
  const content = {
    ...((data.conteudo_json || {}) as Record<string, unknown>),
    loja_pedidos_arquivo: rows.slice(0, 80).map((row) => ({
      id: row.id,
      payload: row.payload,
      updated_at: row.updated_at,
    })),
  };
  const write = await supabase
    .from("sites")
    .update({ conteudo_json: content })
    .eq("id", siteId);
  if (write.error) throw write.error;
}

export async function latestOrderArchive(siteId: string): Promise<
  LojaPedidoRow[]
> {
  return readArchive(siteId);
}

export async function listLojaPedidoPayloads(
  siteId: string,
  limit = 200,
): Promise<Record<string, unknown>[]> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data, error } = await supabase
    .from("loja_pedidos")
    .select("payload")
    .eq("site_id", siteId)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (!error && Array.isArray(data)) {
    return data
      .map((row) => asPayload((row as { payload?: unknown }).payload))
      .filter((row): row is Record<string, unknown> => Boolean(row));
  }
  if (error && !missingTable(error.message)) return [];
  const archive = await readArchive(siteId);
  return archive
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, limit)
    .map((row) => row.payload);
}

export async function getLojaPedido(
  orderId: string,
  siteId?: string,
): Promise<LojaPedidoRow | null> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  let query = supabase
    .from("loja_pedidos")
    .select("id, site_id, payload, updated_at")
    .eq("id", orderId);
  if (siteId) query = query.eq("site_id", siteId);
  const { data, error } = await query.maybeSingle();
  if (!error && data) {
    const payload = asPayload((data as { payload?: unknown }).payload);
    if (!payload) return null;
    return {
      id: String((data as { id?: string }).id || orderId),
      site_id: String((data as { site_id?: string }).site_id || ""),
      payload,
      updated_at: String((data as { updated_at?: string }).updated_at || ""),
    };
  }
  if (error && !missingTable(error.message)) return null;
  if (!siteId) return null;
  const rows = await readArchive(siteId);
  return rows.find((row) => row.id === orderId) || null;
}

function assignedDriverId(payload: Record<string, unknown> | undefined): string {
  return String(payload?.entregador_id || "").trim();
}

export async function upsertLojaPedido(input: {
  id: string;
  siteId: string;
  payload: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
  clearAssignment?: boolean;
}): Promise<boolean> {
  const updatedAt = input.updatedAt || new Date().toISOString();
  const previous = await getLojaPedido(input.id, input.siteId);
  const payload: Record<string, unknown> = {
    ...input.payload,
    id: input.id,
    updatedAt,
  };
  if (input.clearAssignment) {
    payload.entregador_id = "";
    payload.entregador_nome = "";
  } else {
    if (
      !String(payload.entregador_id || "").trim() &&
      previous?.payload.entregador_id
    ) {
      payload.entregador_id = previous.payload.entregador_id;
    }
    if (
      !String(payload.entregador_nome || "").trim() &&
      previous?.payload.entregador_nome
    ) {
      payload.entregador_nome = previous.payload.entregador_nome;
    }
  }
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { error } = await supabase.from("loja_pedidos").upsert(
    {
      id: input.id,
      site_id: input.siteId,
      payload,
      created_at: input.createdAt || updatedAt,
      updated_at: updatedAt,
    },
    { onConflict: "id" },
  );
  if (!error) return true;
  if (!missingTable(error.message)) return false;
  const rows = await readArchive(input.siteId);
  const next = [
    {
      id: input.id,
      site_id: input.siteId,
      payload,
      updated_at: updatedAt,
    },
    ...rows.filter((row) => row.id !== input.id),
  ];
  await writeArchive(input.siteId, next);
  return true;
}

export async function claimLojaPedidoIfUnassigned(input: {
  id: string;
  siteId: string;
  driverId: string;
  driverName: string;
}): Promise<"claimed" | "taken" | "missing"> {
  const stored = await getLojaPedido(input.id, input.siteId);
  if (!stored || stored.site_id !== input.siteId) return "missing";
  const current = assignedDriverId(stored.payload);
  if (current && current !== input.driverId) return "taken";
  if (current === input.driverId) return "claimed";

  const updatedAt = new Date().toISOString();
  const payload: Record<string, unknown> = {
    ...stored.payload,
    id: input.id,
    entregador_id: input.driverId,
    entregador_nome: input.driverName,
    fulfillment_status:
      String(stored.payload.fulfillment_status || "").toLowerCase() === "ready"
        ? "out_for_delivery"
        : stored.payload.fulfillment_status,
    fila_status:
      String(stored.payload.fulfillment_status || "").toLowerCase() === "ready" ||
      String(stored.payload.fila_status || "").toLowerCase() === "pronto"
        ? "em_rota"
        : stored.payload.fila_status,
    updatedAt,
  };

  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const claimed = await supabase
    .from("loja_pedidos")
    .update({ payload, updated_at: updatedAt })
    .eq("id", input.id)
    .eq("site_id", input.siteId)
    .or("payload->>entregador_id.is.null,payload->>entregador_id.eq.")
    .select("id");
  if (!claimed.error) {
    if (Array.isArray(claimed.data) && claimed.data.length > 0) {
      await touchPedidoStatus(input.siteId, input.id, payload, updatedAt);
      return "claimed";
    }
    const again = await getLojaPedido(input.id, input.siteId);
    return assignedDriverId(again?.payload) === input.driverId ? "claimed" : "taken";
  }
  if (!missingTable(claimed.error.message)) return "taken";

  const latest = await getLojaPedido(input.id, input.siteId);
  if (!latest) return "missing";
  const latestId = assignedDriverId(latest.payload);
  if (latestId && latestId !== input.driverId) return "taken";
  const wrote = await upsertLojaPedido({
    id: input.id,
    siteId: input.siteId,
    payload,
    updatedAt,
  });
  if (!wrote) return "taken";
  const verified = await getLojaPedido(input.id, input.siteId);
  return assignedDriverId(verified?.payload) === input.driverId ? "claimed" : "taken";
}

async function touchPedidoStatus(
  siteId: string,
  orderId: string,
  payload: Record<string, unknown>,
  updatedAt: string,
) {
  try {
    const supabase = getSupabaseAdmin({ cache: "no-store" });
    const delivered =
      String(payload.fulfillment_status || "").toLowerCase() === "delivered" ||
      String(payload.fila_status || "").toLowerCase() === "concluido";
    await supabase.from("loja_pedido_status").upsert(
      {
        id: orderId,
        site_id: siteId,
        etapa: delivered ? "entregue" : "em_rota",
        fulfillment: "delivery",
        updated_at: updatedAt,
      },
      { onConflict: "id" },
    );
  } catch {
    /* o portal ainda atualiza no próximo ciclo */
  }
}

export async function releaseLojaPedidoAssignment(input: {
  id: string;
  siteId: string;
  driverId?: string;
}): Promise<"released" | "missing" | "forbidden"> {
  const stored = await getLojaPedido(input.id, input.siteId);
  if (!stored || stored.site_id !== input.siteId) return "missing";
  const current = assignedDriverId(stored.payload);
  if (input.driverId && current && current !== input.driverId) return "forbidden";
  const updatedAt = new Date().toISOString();
  const payload: Record<string, unknown> = {
    ...stored.payload,
    id: input.id,
    entregador_id: "",
    entregador_nome: "",
    updatedAt,
  };
  const wrote = await upsertLojaPedido({
    id: input.id,
    siteId: input.siteId,
    payload,
    updatedAt,
    clearAssignment: true,
  });
  if (!wrote) return "missing";
  await touchPedidoStatus(input.siteId, input.id, payload, updatedAt);
  return "released";
}

export async function skipLojaPedidoForDriver(input: {
  id: string;
  siteId: string;
  driverId: string;
}): Promise<boolean> {
  const stored = await getLojaPedido(input.id, input.siteId);
  if (!stored || stored.site_id !== input.siteId) return false;
  if (assignedDriverId(stored.payload)) return false;
  const skipped = Array.isArray(stored.payload.fila_pulada_por)
    ? stored.payload.fila_pulada_por.map((row) => String(row || "").trim()).filter(Boolean)
    : [];
  if (!skipped.includes(input.driverId)) skipped.push(input.driverId);
  const updatedAt = new Date().toISOString();
  return upsertLojaPedido({
    id: input.id,
    siteId: input.siteId,
    payload: {
      ...stored.payload,
      fila_pulada_por: skipped.slice(-40),
      updatedAt,
    },
    updatedAt,
  });
}

export async function deleteLojaPedido(
  orderId: string,
  siteId: string,
): Promise<void> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const removed = await supabase
    .from("loja_pedidos")
    .delete()
    .eq("id", orderId)
    .eq("site_id", siteId);
  if (removed.error && !missingTable(removed.error.message)) {
    throw removed.error;
  }
  const rows = await readArchive(siteId);
  if (rows.some((row) => row.id === orderId)) {
    await writeArchive(
      siteId,
      rows.filter((row) => row.id !== orderId),
    );
  }
  await supabase
    .from("loja_pedido_status")
    .delete()
    .eq("id", orderId)
    .eq("site_id", siteId);
}
