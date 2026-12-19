import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3016";
const SLUG = `e2e-online-${Date.now().toString(36)}`;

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

type DriverRow = { id?: string; nome?: string; online?: boolean };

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
    nome_empresa: "Loja E2E Online",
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

    const created = await json(
      await fetch(`${BASE}/api/lojista/entregadores`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          siteId,
          action: "cadastrar",
          nome: "Motoboy Online",
          whatsapp: "14991110011",
          pin: "1111",
          pix: "",
        }),
      }),
    );
    const driver = ((created.body.drivers || []) as DriverRow[]).find(
      (row) => row.nome === "Motoboy Online",
    );
    const driverId = String(driver?.id || "");
    if (!created.res.ok || !driverId) {
      fail(`Cadastro do motoboy falhou: ${JSON.stringify(created.body)}`);
    }

    const login = await json(
      await fetch(`${BASE}/api/entregadores/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: SLUG,
          whatsapp: "14991110011",
          pin: "1111",
        }),
      }),
    );
    const session = String(login.body.session || "");
    if (!login.res.ok || !session) {
      fail(`Login do motoboy falhou: ${JSON.stringify(login.body)}`);
    }

    async function merchantOnline() {
      const board = await json(
        await fetch(
          `${BASE}/api/lojista/entregadores?siteId=${encodeURIComponent(siteId)}`,
          { headers: { cookie }, cache: "no-store" },
        ),
      );
      if (!board.res.ok || board.body.ok !== true) {
        fail(`Consulta do painel falhou: ${JSON.stringify(board.body)}`);
      }
      const row = ((board.body.drivers || []) as DriverRow[]).find(
        (item) => item.id === driverId,
      );
      if (!row) fail("Painel não devolveu o motoboy.");
      return row.online === true;
    }

    const offline = await json(
      await fetch(`${BASE}/api/entregadores/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, online: false }),
      }),
    );
    if (!offline.res.ok || offline.body.ok !== true || offline.body.online !== false) {
      fail(`PATCH offline falhou: ${JSON.stringify(offline.body)}`);
    }
    if ((await merchantOnline()) !== false) {
      fail("Painel ainda mostrou o motoboy Online depois do PATCH offline.");
    }

    const tableOff = await supabase
      .from("entregadores_parceiros")
      .select("online, updated_at")
      .eq("id", driverId)
      .eq("site_id", siteId)
      .maybeSingle();
    if (tableOff.data && tableOff.data.online !== false) {
      fail(`Tabela ainda estava online: ${JSON.stringify(tableOff.data)}`);
    }

    const online = await json(
      await fetch(`${BASE}/api/entregadores/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, online: true }),
      }),
    );
    if (!online.res.ok || online.body.ok !== true || online.body.online !== true) {
      fail(`PATCH online falhou: ${JSON.stringify(online.body)}`);
    }
    if ((await merchantOnline()) !== true) {
      fail("Painel ainda mostrou o motoboy Offline depois do PATCH online.");
    }

    console.log("OK online/offline sincronizado com o painel");
  } finally {
    await supabase.from("entregadores_parceiros").delete().eq("site_id", siteId);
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
