import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3015";
const SLUG = `e2e-fila-${Date.now().toString(36)}`;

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
    nome_empresa: "Loja E2E Fila",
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

    async function merchant(body: Record<string, unknown>) {
      return json(
        await fetch(`${BASE}/api/lojista/entregadores`, {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie },
          body: JSON.stringify({ siteId, ...body }),
        }),
      );
    }

    const first = await merchant({
      action: "cadastrar",
      nome: "Motoboy A",
      whatsapp: "14991110001",
      pin: "1111",
      pix: "",
    });
    if (!first.res.ok || first.body.ok !== true) {
      fail(`Cadastro do Motoboy A falhou: ${JSON.stringify(first.body)}`);
    }
    const second = await merchant({
      action: "cadastrar",
      nome: "Motoboy B",
      whatsapp: "14991110002",
      pin: "2222",
      pix: "",
    });
    if (!second.res.ok || second.body.ok !== true) {
      fail(`Cadastro do Motoboy B falhou: ${JSON.stringify(second.body)}`);
    }
    const drivers = (second.body.drivers || []) as {
      id?: string;
      nome?: string;
      status?: string;
    }[];
    const driverA = drivers.find((row) => row.nome === "Motoboy A");
    const driverB = drivers.find((row) => row.nome === "Motoboy B");
    if (!driverA?.id || driverA.status !== "aprovado") {
      fail("Motoboy A não ficou aprovado.");
    }
    if (!driverB?.id || driverB.status !== "aprovado") {
      fail("Motoboy B não ficou aprovado.");
    }

    async function login(whatsapp: string, pin: string) {
      const result = await json(
        await fetch(`${BASE}/api/entregadores/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: SLUG, whatsapp, pin }),
        }),
      );
      if (!result.res.ok || !result.body.session) {
        fail(`Login falhou: ${JSON.stringify(result.body)}`);
      }
      return String(result.body.session);
    }

    const sessionA = await login("14991110001", "1111");
    const sessionB = await login("14991110002", "2222");

    async function board(session: string) {
      const result = await json(
        await fetch(
          `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
        ),
      );
      if (!result.res.ok || result.body.ok !== true) {
        fail(`Sessão inválida: ${JSON.stringify(result.body)}`);
      }
      return {
        mine: ids(result.body.mine || result.body.orders),
        queue: ids(result.body.queue),
      };
    }

    const created = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          customerName: "Cliente Fila",
          whatsapp: "14988887777",
          total: 39.9,
          notes: "Rua da Fila 10",
          fulfillment: "delivery",
          external_source: "E2E",
        }),
      }),
    );
    const orderId = String((created.body.order as { id?: string } | undefined)?.id || "");
    if (!created.res.ok || !orderId) {
      fail(`Criar pedido falhou: ${JSON.stringify(created.body)}`);
    }

    const ready = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          orderId,
          fulfillment_status: "out_for_delivery",
        }),
      }),
    );
    if (!ready.res.ok || ready.body.ok !== true) {
      fail(`Despachar pedido falhou: ${JSON.stringify(ready.body)}`);
    }

    const beforeA = await board(sessionA);
    const beforeB = await board(sessionB);
    if (!beforeA.queue.includes(orderId) || beforeA.mine.includes(orderId)) {
      fail(`Motoboy A não viu o pedido na fila: ${JSON.stringify(beforeA)}`);
    }
    if (!beforeB.queue.includes(orderId) || beforeB.mine.includes(orderId)) {
      fail(`Motoboy B não viu o pedido na fila: ${JSON.stringify(beforeB)}`);
    }

    const claimed = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session: sessionA, action: "pegar", orderId }),
      }),
    );
    if (!claimed.res.ok || claimed.body.ok !== true) {
      fail(`Motoboy A não conseguiu pegar o pedido: ${JSON.stringify(claimed.body)}`);
    }

    const afterClaimA = await board(sessionA);
    const afterClaimB = await board(sessionB);
    if (!afterClaimA.mine.includes(orderId) || afterClaimA.queue.includes(orderId)) {
      fail(`Pedido não ficou exclusivo do Motoboy A: ${JSON.stringify(afterClaimA)}`);
    }
    if (afterClaimB.mine.includes(orderId) || afterClaimB.queue.includes(orderId)) {
      fail(`Motoboy B ainda vê o pedido depois da trava: ${JSON.stringify(afterClaimB)}`);
    }

    const stolen = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session: sessionB, action: "pegar", orderId }),
      }),
    );
    if (stolen.res.ok || stolen.body.ok === true) {
      fail("Motoboy B conseguiu pegar um pedido já travado.");
    }
    if (
      !String(stolen.body.error || "").includes(
        "Ops! Outro entregador acabou de pegar este pedido",
      )
    ) {
      fail(`Aviso de trava inesperado: ${JSON.stringify(stolen.body)}`);
    }

    const stored = await supabase
      .from("loja_pedidos")
      .select("payload")
      .eq("id", orderId)
      .maybeSingle();
    const archived = await supabase
      .from("sites")
      .select("conteudo_json")
      .eq("id", siteId)
      .maybeSingle();
    const archivePayload = (
      ((archived.data?.conteudo_json as { loja_pedidos_arquivo?: { id?: string; payload?: Record<string, unknown> }[] })
        ?.loja_pedidos_arquivo || [])
        .find((row) => row.id === orderId)?.payload || {}
    ) as Record<string, unknown>;
    const payload = ((stored.data?.payload as Record<string, unknown> | undefined) ||
      archivePayload) as Record<string, unknown>;
    if (String(payload.entregador_id || "") !== driverA.id) {
      fail(`Pedido não ficou travado no Motoboy A: ${JSON.stringify(payload)}`);
    }

    const released = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session: sessionA, action: "devolver", orderId }),
      }),
    );
    if (!released.res.ok || released.body.ok !== true) {
      fail(`Devolver para a fila falhou: ${JSON.stringify(released.body)}`);
    }

    const afterReleaseA = await board(sessionA);
    const afterReleaseB = await board(sessionB);
    if (!afterReleaseA.queue.includes(orderId) || afterReleaseA.mine.includes(orderId)) {
      fail(`Pedido não voltou para a fila do Motoboy A: ${JSON.stringify(afterReleaseA)}`);
    }
    if (!afterReleaseB.queue.includes(orderId) || afterReleaseB.mine.includes(orderId)) {
      fail(`Pedido não voltou para a fila do Motoboy B: ${JSON.stringify(afterReleaseB)}`);
    }

    const claimedB = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session: sessionB, action: "pegar", orderId }),
      }),
    );
    if (!claimedB.res.ok || claimedB.body.ok !== true) {
      fail(`Motoboy B não conseguiu pegar o pedido devolvido: ${JSON.stringify(claimedB.body)}`);
    }

    console.log("OK fila exclusiva de entregadores");
  } finally {
    await supabase.from("loja_pedido_status").delete().eq("site_id", siteId);
    await supabase.from("loja_pedidos").delete().eq("site_id", siteId);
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
