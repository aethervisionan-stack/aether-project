import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3016";
const SLUG = `e2e-frota-${Date.now().toString(36)}`;
const FEE = 7.5;

type DriverRow = {
  id?: string;
  nome?: string;
  whatsapp?: string;
  pix?: string;
  status?: string;
  corridasHoje?: number;
  taxasHoje?: number;
};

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

function ids(rows: unknown): string[] {
  return ((rows || []) as { id?: string }[])
    .map((row) => String(row.id || ""))
    .filter(Boolean);
}

function approved(drivers: DriverRow[]) {
  return drivers.filter((driver) => driver.status === "aprovado");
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
    nome_empresa: "Loja E2E Frota",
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
      child = spawn("npx", ["next", "start", "-p", "3016"], {
        cwd: process.cwd(),
        stdio: "ignore",
        shell: true,
      });
      await waitForServer(`${BASE}/entregador`);
    }

    async function merchantBoard() {
      const result = await json(
        await fetch(
          `${BASE}/api/lojista/entregadores?siteId=${encodeURIComponent(siteId)}`,
          { headers: { cookie }, cache: "no-store" },
        ),
      );
      if (!result.res.ok || result.body.ok !== true) {
        fail(`Lista da frota falhou: ${JSON.stringify(result.body)}`);
      }
      return (result.body.drivers || []) as DriverRow[];
    }

    async function dbDrivers() {
      const row = await supabase
        .from("sites")
        .select("conteudo_json")
        .eq("id", siteId)
        .maybeSingle();
      return (
        ((row.data?.conteudo_json as { entregadores_parceiros?: DriverRow[] })
          ?.entregadores_parceiros || []) as DriverRow[]
      );
    }

    const first = await json(
      await fetch(`${BASE}/api/lojista/entregadores`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          action: "cadastrar",
          nome: "Motoboy 1",
          whatsapp: "14991110001",
          pin: "1111",
          pix: "pix-motoboy-1",
        }),
      }),
    );
    if (!first.res.ok || first.body.ok !== true) {
      fail(`Cadastro do Motoboy 1 falhou: ${JSON.stringify(first.body)}`);
    }
    const afterFirst = (first.body.drivers || []) as DriverRow[];
    const listedFirst = await merchantBoard();
    const dbFirst = await dbDrivers();
    const moto1 = listedFirst.find((driver) => driver.nome === "Motoboy 1");
    if (!moto1?.id || moto1.status !== "aprovado") {
      fail(`Motoboy 1 não apareceu vinculado: ${JSON.stringify(listedFirst)}`);
    }
    if (Number(moto1.corridasHoje) !== 0 || Number(moto1.taxasHoje) !== 0) {
      fail(`Motoboy 1 deveria começar com 0 entregas: ${JSON.stringify(moto1)}`);
    }
    if (!afterFirst.some((driver) => driver.id === moto1.id)) {
      fail("A resposta do cadastro não devolveu o Motoboy 1 na hora.");
    }
    if (!dbFirst.some((driver) => driver.id === moto1.id && driver.status === "aprovado")) {
      fail(`Motoboy 1 não persistiu aprovado no banco: ${JSON.stringify(dbFirst)}`);
    }
    if (String(dbFirst.find((driver) => driver.id === moto1.id)?.pix || "") !== "pix-motoboy-1") {
      fail("Chave Pix do Motoboy 1 não persistiu.");
    }
    console.log("OK 1 Motoboy 1 vinculado com 0 entregas");

    const second = await json(
      await fetch(`${BASE}/api/lojista/entregadores`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          action: "cadastrar",
          nome: "Motoboy 2",
          whatsapp: "14991110002",
          pin: "2222",
          pix: "pix-motoboy-2",
        }),
      }),
    );
    if (!second.res.ok || second.body.ok !== true) {
      fail(`Cadastro do Motoboy 2 falhou: ${JSON.stringify(second.body)}`);
    }
    const listedBoth = await merchantBoard();
    const active = approved(listedBoth);
    if (active.length !== 2) {
      fail(`Frota Vinculada deveria ter 2 ativos: ${JSON.stringify(listedBoth)}`);
    }
    const moto2 = listedBoth.find((driver) => driver.nome === "Motoboy 2");
    if (!moto2?.id || moto2.status !== "aprovado") {
      fail(`Motoboy 2 não apareceu vinculado: ${JSON.stringify(listedBoth)}`);
    }
    if (Number(moto2.corridasHoje) !== 0 || Number(moto2.taxasHoje) !== 0) {
      fail(`Motoboy 2 deveria começar com 0 entregas: ${JSON.stringify(moto2)}`);
    }
    console.log("OK 2 ambos ativos (Frota Vinculada: 2 ativo(s))");

    const login = await json(
      await fetch(`${BASE}/api/entregadores/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: SLUG,
          whatsapp: "14991110001",
          pin: "1111",
        }),
      }),
    );
    const session = String(login.body.session || "");
    if (!login.res.ok || !session) {
      fail(`Login do Motoboy 1 falhou: ${JSON.stringify(login.body)}`);
    }
    const sessao = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    if (!sessao.res.ok || sessao.body.ok !== true) {
      fail(`Sessão do Motoboy 1 inválida: ${JSON.stringify(sessao.body)}`);
    }
    console.log("OK 3 login WhatsApp + PIN retornou sessão válida");

    const created = await json(
      await fetch(`${BASE}/api/lojista/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          customerName: "Cliente Frota",
          whatsapp: "14988887777",
          total: 42,
          notes: "Rua da Frota 10",
          fulfillment: "delivery",
          external_source: "E2E",
          valorFrete: FEE,
        }),
      }),
    );
    const orderId = String(
      (created.body.order as { id?: string } | undefined)?.id || "",
    );
    if (!created.res.ok || !orderId) {
      fail(`Criar pedido falhou: ${JSON.stringify(created.body)}`);
    }

    const dispatched = await json(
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
    if (!dispatched.res.ok || dispatched.body.ok !== true) {
      fail(`Despachar pedido falhou: ${JSON.stringify(dispatched.body)}`);
    }

    const queueBoard = await json(
      await fetch(
        `${BASE}/api/entregadores/sessao?session=${encodeURIComponent(session)}`,
      ),
    );
    const disponiveis = ids(queueBoard.body.disponiveis || queueBoard.body.queue);
    if (!disponiveis.includes(orderId) || disponiveis.length !== 1) {
      fail(`Disponíveis na Fila deveria ser 1: ${JSON.stringify(queueBoard.body)}`);
    }

    const claimed = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, action: "pegar", orderId }),
      }),
    );
    if (!claimed.res.ok || claimed.body.ok !== true) {
      fail(`Motoboy 1 não pegou o pedido: ${JSON.stringify(claimed.body)}`);
    }

    const confirmed = await json(
      await fetch(`${BASE}/api/entregadores/sessao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, action: "confirmar", orderId }),
      }),
    );
    if (!confirmed.res.ok || confirmed.body.ok !== true) {
      fail(`Motoboy 1 não concluiu o pedido: ${JSON.stringify(confirmed.body)}`);
    }

    const afterDelivery = await merchantBoard();
    const moto1Done = afterDelivery.find((driver) => driver.id === moto1.id);
    const moto2Idle = afterDelivery.find((driver) => driver.id === moto2.id);
    if (Number(moto1Done?.corridasHoje) !== 1) {
      fail(`Motoboy 1 deveria ter 1 entrega: ${JSON.stringify(moto1Done)}`);
    }
    if (Number(moto1Done?.taxasHoje) !== FEE) {
      fail(`Taxa do Motoboy 1 deveria ser ${FEE}: ${JSON.stringify(moto1Done)}`);
    }
    if (Number(moto2Idle?.corridasHoje) !== 0 || Number(moto2Idle?.taxasHoje) !== 0) {
      fail(`Motoboy 2 deveria permanecer em 0: ${JSON.stringify(moto2Idle)}`);
    }
    console.log("OK 4 fila, conclusão e produtividade individual");
    console.log("OK frota vinculo completo 4/4");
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
