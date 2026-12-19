import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3015";
const SLUG = `e2e-demo-fila-${Date.now().toString(36)}`;
const DEMO_ID = "DEMO-01";

function fail(message: string): never {
  throw new Error(message);
}

async function json(res: Response) {
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { res, body };
}

async function waitForServer(url: string, ms = 40000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404) return;
    } catch {
      /* still booting */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  fail(`Servidor não respondeu em ${url}`);
}

type BoardOrder = { id?: string };

function ids(rows: unknown): string[] {
  return ((rows || []) as BoardOrder[]).map((row) => String(row.id || "")).filter(Boolean);
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) fail("Supabase não configurado.");
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const siteId = randomUUID();
  const { encodePainelSession, PAINEL_COOKIE } = await import(
    "../lib/saas/painel-session"
  );
  const cookie = `${PAINEL_COOKIE}=${encodePainelSession(siteId)}`;

  let child: ChildProcess | null = null;
  const insert = await supabase.from("sites").insert({
    id: siteId,
    nome_empresa: "Loja E2E Demo Fila",
    dominio: `${SLUG}.mynewstore.com.br`,
    whatsapp: "14999990000",
    cidade: "Bauru",
    estilo: "Limpo Corporativo",
    imagens_urls: [],
    status_pagamento: "ativo",
    conteudo_json: {
      entregador_pin: "3238",
      entregadores_parceiros: [],
      roteamento_automatico: false,
      roteamento_modo: "todos_online",
      motoboy_principal_id: "",
    },
  });
  if (insert.error) fail(`Falha ao criar loja de teste: ${insert.error.message}`);

  try {
    try {
      await waitForServer(`${BASE}/entregador`, 2500);
    } catch {
      child = spawn("npx", ["next", "start", "-p", "3015"], {
        cwd: process.cwd(),
        stdio: "ignore",
        shell: true,
      });
      await waitForServer(`${BASE}/entregador`);
    }

    const created = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ siteId, demo: true }),
      }),
    );
    if (!created.res.ok || created.body.ok !== true) {
      fail(`Simular #DEMO-01 falhou: ${JSON.stringify(created.body)}`);
    }

    const dispatched = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          orderId: DEMO_ID,
          fulfillment_status: "entrega",
        }),
      }),
    );
    if (!dispatched.res.ok || dispatched.body.ok !== true) {
      fail(`Mover #DEMO-01 para entrega falhou: ${JSON.stringify(dispatched.body)}`);
    }

    const archived = await supabase
      .from("sites")
      .select("conteudo_json")
      .eq("id", siteId)
      .maybeSingle();
    const archivePayload = (
      ((archived.data?.conteudo_json as {
        loja_pedidos_arquivo?: { id?: string; payload?: Record<string, unknown> }[];
      })?.loja_pedidos_arquivo || []).find((row) => row.id === DEMO_ID)?.payload || {}
    ) as Record<string, unknown>;
    if (String(archivePayload.status || "") !== "entrega") {
      fail(`Arquivo não gravou status entrega: ${JSON.stringify(archivePayload)}`);
    }
    if (String(archivePayload.tipo_entrega || "") !== "entrega") {
      fail(`Arquivo não gravou tipo_entrega: ${JSON.stringify(archivePayload)}`);
    }

    const acesso = await json(
      await fetch(`${BASE}/api/entregadores/acesso`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: SLUG, pin: "3238" }),
      }),
    );
    const session = String(acesso.body.session || "");
    if (!acesso.res.ok || !session) {
      fail(`Login do entregador falhou: ${JSON.stringify(acesso.body)}`);
    }

    const board = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    if (!board.res.ok || board.body.ok !== true) {
      fail(`Consulta do entregador falhou: ${JSON.stringify(board.body)}`);
    }
    const disponiveis = ids(board.body.disponiveis || board.body.queue);
    if (!disponiveis.includes(DEMO_ID)) {
      fail(`#DEMO-01 não apareceu em disponiveis: ${JSON.stringify(board.body)}`);
    }
    if (disponiveis.length !== 1) {
      fail(`Contador da fila deveria ser 1: ${JSON.stringify(disponiveis)}`);
    }

    const claimed = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, action: "pegar", orderId: DEMO_ID }),
      }),
    );
    if (!claimed.res.ok || claimed.body.ok !== true) {
      fail(`Pegar #DEMO-01 falhou: ${JSON.stringify(claimed.body)}`);
    }

    const afterClaim = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    const mine = ids(afterClaim.body.mine || afterClaim.body.orders);
    if (!mine.includes(DEMO_ID)) {
      fail(`#DEMO-01 não ficou em Minhas Entregas: ${JSON.stringify(afterClaim.body)}`);
    }

    const confirmed = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, action: "confirmar", orderId: DEMO_ID }),
      }),
    );
    if (!confirmed.res.ok || confirmed.body.ok !== true) {
      fail(`Confirmar #DEMO-01 falhou: ${JSON.stringify(confirmed.body)}`);
    }

    const afterConfirm = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    const settlement = (afterConfirm.body.settlement || {}) as {
      corridasHoje?: number;
      taxasHoje?: number;
    };
    if (Number(settlement.corridasHoje || 0) !== 0 || Number(settlement.taxasHoje || 0) !== 0) {
      fail(`Pedido demo entrou no caixa real: ${JSON.stringify(settlement)}`);
    }

    console.log("OK #DEMO-01 em disponiveis com contador 1");
  } finally {
    await supabase.from("loja_pedido_status").delete().eq("site_id", siteId);
    await supabase.from("loja_pedidos").delete().eq("id", DEMO_ID).eq("site_id", siteId);
    await supabase.from("sites").delete().eq("id", siteId);
    if (child?.pid) {
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
        shell: true,
      });
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
