import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3014";
const SLUG = `e2e-moto-${Date.now().toString(36)}`;
const PIN = "3238";
const DRIVER_PIN = "445566";
const WHATSAPP = "14991997866";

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
    nome_empresa: "Loja E2E Motoboy",
    dominio: `${SLUG}.mynewstore.com.br`,
    whatsapp: "14999990000",
    cidade: "Bauru",
    estilo: "Limpo Corporativo",
    imagens_urls: [],
    status_pagamento: "ativo",
    conteudo_json: {
      entregador_pin: PIN,
      entregador_token: "token-e2e-motoboy",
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
      child = spawn("npx", ["next", "start", "-p", "3014"], {
        cwd: process.cwd(),
        stdio: "ignore",
        shell: true,
      });
      await waitForServer(`${BASE}/entregador`);
    }

    const cadastro = await json(
      await fetch(`${BASE}/api/entregadores/cadastro`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: SLUG,
          nome: "entregador teste",
          whatsapp: WHATSAPP,
          pin: DRIVER_PIN,
          pix: "14991997866",
        }),
      }),
    );
    if (!cadastro.res.ok || cadastro.body.ok !== true) {
      fail(`Cadastro falhou: ${JSON.stringify(cadastro.body)}`);
    }

    const afterSignup = await supabase
      .from("sites")
      .select("conteudo_json")
      .eq("id", siteId)
      .maybeSingle();
    const pending = (
      (afterSignup.data?.conteudo_json as { entregadores_parceiros?: { status?: string; id?: string }[] })
        ?.entregadores_parceiros || []
    )[0];
    if (!pending || pending.status !== "pendente") {
      fail("Cadastro não ficou pendente no banco.");
    }
    const driverId = String(pending.id || "");

    async function merchant(body: Record<string, unknown>) {
      return json(
        await fetch(`${BASE}/api/lojista/entregadores`, {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie },
          body: JSON.stringify({ siteId, ...body }),
        }),
      );
    }

    async function dbDriver() {
      const row = await supabase
        .from("sites")
        .select("conteudo_json")
        .eq("id", siteId)
        .maybeSingle();
      const content = (row.data?.conteudo_json || {}) as {
        entregadores_parceiros?: { id?: string; status?: string }[];
        roteamento_automatico?: boolean;
        roteamento_modo?: string;
        motoboy_principal_id?: string;
        loja_pedidos_arquivo?: { id?: string; payload?: Record<string, unknown> }[];
      };
      return content;
    }

    const approved = await merchant({ action: "aprovar", driverId });
    if (!approved.res.ok || approved.body.ok !== true) {
      fail(`Aprovar falhou: ${JSON.stringify(approved.body)}`);
    }
    if ((await dbDriver()).entregadores_parceiros?.[0]?.status !== "aprovado") {
      fail("Aprovação não persistiu.");
    }

    const paused = await merchant({ action: "pausar", driverId });
    if (!paused.res.ok) fail(`Pausar falhou: ${JSON.stringify(paused.body)}`);
    if ((await dbDriver()).entregadores_parceiros?.[0]?.status !== "pausado") {
      fail("Pausa não persistiu.");
    }

    const reopened = await merchant({ action: "aprovar", driverId });
    if (!reopened.res.ok) fail(`Reativar falhou: ${JSON.stringify(reopened.body)}`);
    if ((await dbDriver()).entregadores_parceiros?.[0]?.status !== "aprovado") {
      fail("Reativação não persistiu.");
    }

    const routing = await merchant({
      action: "roteamento",
      roteamento_automatico: true,
      roteamento_modo: "principal",
      motoboy_principal_id: driverId,
    });
    if (!routing.res.ok) fail(`Roteamento falhou: ${JSON.stringify(routing.body)}`);
    const routed = await dbDriver();
    if (
      routed.roteamento_automatico !== true ||
      routed.roteamento_modo !== "principal" ||
      routed.motoboy_principal_id !== driverId
    ) {
      fail("Modo de roteamento não persistiu.");
    }

    const login = await json(
      await fetch(`${BASE}/api/entregadores/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: SLUG, whatsapp: WHATSAPP, pin: DRIVER_PIN }),
      }),
    );
    if (!login.res.ok || !login.body.session) {
      fail(`Login WhatsApp+PIN falhou: ${JSON.stringify(login.body)}`);
    }
    const session = String(login.body.session);
    const sessao = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    if (!sessao.res.ok || sessao.body.ok !== true) {
      fail(`Sessão do entregador inválida: ${JSON.stringify(sessao.body)}`);
    }

    const pinLogin = await json(
      await fetch(`${BASE}/api/entregadores/acesso`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: SLUG, pin: PIN }),
      }),
    );
    if (!pinLogin.res.ok || !pinLogin.body.session) {
      fail(`Login PIN da loja falhou: ${JSON.stringify(pinLogin.body)}`);
    }
    const pinSession = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(String(pinLogin.body.session))}`,
      ),
    );
    if (!pinSession.res.ok || pinSession.body.ok !== true) {
      fail(`Sessão do PIN da loja inválida: ${JSON.stringify(pinSession.body)}`);
    }

    const tokenLogin = await json(
      await fetch(`${BASE}/api/entregadores/acesso`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: SLUG, token: "token-e2e-motoboy" }),
      }),
    );
    if (!tokenLogin.res.ok || !tokenLogin.body.session) {
      fail(`Login por token falhou: ${JSON.stringify(tokenLogin.body)}`);
    }

    const demoCreated = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ siteId, demo: true }),
      }),
    );
    const demoOrder = demoCreated.body.order as
      | {
          id?: string;
          fulfillment?: string;
          address?: string;
          isDemo?: boolean;
          valorFrete99?: number;
        }
      | undefined;
    if (
      !demoCreated.res.ok ||
      demoOrder?.id !== "DEMO-01" ||
      demoOrder.fulfillment !== "delivery" ||
      demoOrder.isDemo !== true ||
      demoOrder.address !== "Rua das Flores, 120 - Centro" ||
      Number(demoOrder.valorFrete99) !== 6
    ) {
      fail(`Simulação não persistiu o pedido de entrega: ${JSON.stringify(demoCreated.body)}`);
    }
    const demoBefore = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    const demoBeforeOrders = (demoBefore.body.orders || []) as { id?: string }[];
    if (demoBeforeOrders.some((order) => order.id === "DEMO-01")) {
      fail("DEMO-01 apareceu para o entregador antes do aceite.");
    }
    const demoAccepted = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          orderId: "DEMO-01",
          fulfillment_status: "em_preparo",
        }),
      }),
    );
    if (!demoAccepted.res.ok || demoAccepted.body.ok !== true) {
      fail(`Aceitar DEMO-01 falhou: ${JSON.stringify(demoAccepted.body)}`);
    }
    const demoStored = await dbDriver();
    const demoPayload =
      (demoStored.loja_pedidos_arquivo || []).find((row) => row.id === "DEMO-01")
        ?.payload || {};
    if (String(demoPayload.entregador_id || "") !== driverId) {
      fail(`DEMO-01 não foi roteado ao motoboy: ${JSON.stringify(demoPayload)}`);
    }
    const demoVisible = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    const demoVisibleOrders = (demoVisible.body.orders || []) as {
      id?: string;
      address?: string;
    }[];
    const demoOnPortal = demoVisibleOrders.find((order) => order.id === "DEMO-01");
    if (!demoOnPortal || demoOnPortal.address !== "Rua das Flores, 120 - Centro") {
      fail(`DEMO-01 não apareceu no portal do entregador: ${JSON.stringify(demoVisible.body)}`);
    }
    const demoGone = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ siteId, demo: true, orderId: "DEMO-01" }),
      }),
    );
    if (!demoGone.res.ok || demoGone.body.ok !== true) {
      fail(`Sair da simulação falhou: ${JSON.stringify(demoGone.body)}`);
    }
    if (
      ((await dbDriver()).loja_pedidos_arquivo || []).some((row) => row.id === "DEMO-01")
    ) {
      fail("DEMO-01 continuou no banco depois de sair da simulação.");
    }

    const created = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          customerName: "Cliente E2E",
          whatsapp: "14988887777",
          total: 42.5,
          notes: "Rua Teste 100",
          fulfillment: "delivery",
          external_source: "E2E",
        }),
      }),
    );
    const orderId = String((created.body.order as { id?: string } | undefined)?.id || "");
    if (!created.res.ok || !orderId) {
      fail(`Criar pedido falhou: ${JSON.stringify(created.body)}`);
    }

    const accepted = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          orderId,
          fulfillment_status: "em_preparo",
        }),
      }),
    );
    if (!accepted.res.ok || accepted.body.ok !== true) {
      fail(`Aceitar pedido falhou: ${JSON.stringify(accepted.body)}`);
    }

    const stored = await dbDriver();
    const archived = (stored.loja_pedidos_arquivo || []).find((row) => row.id === orderId);
    const table = await supabase.from("loja_pedidos").select("payload").eq("id", orderId).maybeSingle();
    const payload =
      (table.data?.payload as Record<string, unknown> | undefined) ||
      archived?.payload ||
      {};
    if (String(payload.entregador_id || "") !== driverId) {
      fail(`Pedido não foi atribuído ao motoboy: ${JSON.stringify(payload)}`);
    }

    const visible = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    const orders = (visible.body.orders || []) as { id?: string }[];
    if (!orders.some((order) => order.id === orderId)) {
      fail(`Pedido aceito não apareceu para o entregador: ${JSON.stringify(visible.body)}`);
    }

    const confirmed = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, action: "confirmar", orderId }),
      }),
    );
    if (!confirmed.res.ok || confirmed.body.ok !== true) {
      fail(`Confirmar entrega falhou: ${JSON.stringify(confirmed.body)}`);
    }
    const afterConfirm = await dbDriver();
    const confirmedPayload =
      ((await supabase.from("loja_pedidos").select("payload").eq("id", orderId).maybeSingle())
        .data?.payload as Record<string, unknown> | undefined) ||
      (afterConfirm.loja_pedidos_arquivo || []).find((row) => row.id === orderId)?.payload ||
      {};
    if (String(confirmedPayload.fila_status || "") !== "concluido") {
      fail("Pedido não ficou concluído.");
    }
    const settlement = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    const corridas = Number(
      (settlement.body.settlement as { corridasHoje?: number } | undefined)?.corridasHoje || 0,
    );
    if (corridas < 1) fail("Acerto do dia não somou a corrida.");

    const removed = await merchant({ action: "remover", driverId });
    if (!removed.res.ok) fail(`Remover falhou: ${JSON.stringify(removed.body)}`);
    if (((await dbDriver()).entregadores_parceiros || []).some((row) => row.id === driverId)) {
      fail("Entregador removido ainda está no banco.");
    }

    console.log("OK fluxo de entregadores");
  } finally {
    await supabase.from("loja_pedido_status").delete().eq("site_id", siteId);
    await supabase.from("loja_pedidos").delete().eq("site_id", siteId);
    await supabase.from("sites").delete().eq("id", siteId);
    if (child?.pid) child.kill();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
