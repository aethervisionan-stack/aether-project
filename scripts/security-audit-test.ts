import { spawn, type ChildProcess } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { storeSlugError, isReservedStoreSlug } from "../lib/security/slugGuard";
import { sanitizePlainText, safeJsonLd } from "../lib/security/sanitize";
import { assertSafeUpload } from "../lib/security/uploadGuard";
import { repriceCartFromCatalog } from "../lib/security/priceGuard";
import {
  driverPinLockResponse,
  recordDriverPinFailure,
  resetSecurityRateLimitsForTests,
} from "../lib/security/rateLimit";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3015";
const results: { name: string; ok: boolean; detail: string }[] = [];

function record(name: string, ok: boolean, detail: string) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, files);
    else if (/\.(ts|tsx|js|jsx)$/.test(entry)) files.push(full);
  }
  return files;
}

async function waitForServer(url: string, ms = 40000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404) return;
    } catch {
      /* booting */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Servidor não respondeu em ${url}`);
}

async function main() {
  const config = readFileSync("next.config.ts", "utf8");
  const headerChecks = [
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload",
    "X-Content-Type-Options",
    "nosniff",
    "X-Frame-Options",
    "SAMEORIGIN",
    "Referrer-Policy",
    "strict-origin-when-cross-origin",
    "camera=(), microphone=(self), geolocation=(self)",
    'source: "/(.*)"',
  ];
  record(
    "Cabeçalhos HTTP configurados",
    headerChecks.every((item) => config.includes(item)),
    "next.config.ts contém HSTS, nosniff, SAMEORIGIN, Referrer-Policy e Permissions-Policy",
  );

  record(
    "Slug reservado admin bloqueado",
    Boolean(storeSlugError("admin")) && isReservedStoreSlug("pix-loja"),
    storeSlugError("admin") || "admin passou",
  );
  record(
    "Slug válido aceito",
    storeSlugError("padaria-central") === null,
    "padaria-central liberado",
  );
  record(
    "Slug curto ou inválido bloqueado",
    Boolean(storeSlugError("ab")) && Boolean(storeSlugError("!!")),
    "menos de 3 caracteres e slug sem letras rejeitados",
  );

  const cleaned = sanitizePlainText('<img src=x onerror=alert(1)><script>alert(1)</script>Loja');
  record(
    "Sanitização anti-XSS",
    !/script|onerror|javascript:/i.test(cleaned) && cleaned.includes("Loja"),
    cleaned,
  );
  record(
    "JSON-LD escapa tag script",
    safeJsonLd({ name: "</script><script>alert(1)" }).includes("\\u003c"),
    "sinal de menor convertido",
  );

  let uploadBlocked = false;
  try {
    assertSafeUpload({
      buffer: Buffer.from("<html><script>alert(1)</script></html>"),
      filename: "foto.html",
      declaredType: "image/jpeg",
    });
  } catch {
    uploadBlocked = true;
  }
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  let jpegOk = false;
  try {
    jpegOk = assertSafeUpload({ buffer: jpeg, filename: "foto.jpg" }).mime === "image/jpeg";
  } catch {
    jpegOk = false;
  }
  record("Upload HTML disfarçado bloqueado", uploadBlocked, "magic bytes rejeitaram HTML");
  record("Upload JPEG real aceito", jpegOk, "assinatura JPEG reconhecida");

  const priced = repriceCartFromCatalog(
    [
      {
        id: "smash",
        nome: "Combo Smash",
        descricao: "",
        preco: 32,
        categoria: "Lanches",
        destaque: false,
      },
    ],
    [{ id: "smash", qty: 1, preco: 0.01, product: { id: "smash", preco: 0.01 } }],
  );
  record(
    "Preço manipulado recalculado no servidor",
    priced.valorProdutos === 32,
    `cliente enviou 0,01 e o servidor cobrou ${priced.valorProdutos}`,
  );

  let negativeBlocked = false;
  try {
    repriceCartFromCatalog(
      [
        {
          id: "smash",
          nome: "Combo Smash",
          descricao: "",
          preco: 32,
          categoria: "Lanches",
          destaque: false,
        },
      ],
      [{ id: "nao-existe", qty: 1, preco: -10 }],
    );
  } catch {
    negativeBlocked = true;
  }
  record("Item fora do cardápio rejeitado", negativeBlocked, "id inexistente não entra no pedido");

  resetSecurityRateLimitsForTests();
  const fakeReq = new Request("http://local/api/entregadores/login", {
    headers: { "x-forwarded-for": "203.0.113.10" },
  });
  for (let i = 0; i < 5; i++) recordDriverPinFailure(fakeReq, "loja-teste");
  const locked = driverPinLockResponse(fakeReq, "loja-teste");
  record(
    "Força bruta de PIN bloqueada após 5 erros",
    locked?.status === 429,
    `status ${locked?.status || "livre"}`,
  );

  const secretNames = [
    "SUPABASE_SERVICE_ROLE_KEY",
    "STRIPE_SECRET_KEY",
    "GEMINI_API_KEY",
    "WHATSAPP_ACCESS_TOKEN",
    "ASAAS_API_KEY",
  ];
  const leaks: string[] = [];
  for (const file of walk("app").concat(walk("components"), walk("lib"))) {
    const text = readFileSync(file, "utf8");
    const client = text.includes('"use client"') || text.includes("'use client'");
    for (const secret of secretNames) {
      if (text.includes(`NEXT_PUBLIC_${secret}`)) leaks.push(`${file}: NEXT_PUBLIC_${secret}`);
      if (client && text.includes(`process.env.${secret}`)) {
        leaks.push(`${file}: ${secret} em componente cliente`);
      }
    }
  }
  record(
    "Chaves secretas fora do bundle cliente",
    leaks.length === 0,
    leaks.length ? leaks.join("; ") : "nenhuma chave privada em use client ou NEXT_PUBLIC_",
  );

  let child: ChildProcess | null = null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const supabase =
    url && key
      ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
      : null;
  const siteId = randomUUID();
  const slug = `sec-audit-${Date.now().toString(36)}`;

  try {
    try {
      await waitForServer(`${BASE}/`, 2000);
    } catch {
      child = spawn("npx", ["next", "start", "-p", "3015"], {
        cwd: process.cwd(),
        stdio: "ignore",
        shell: true,
      });
      await waitForServer(`${BASE}/`);
    }

    const home = await fetch(`${BASE}/`);
    record(
      "Cabeçalhos HTTP na resposta",
      home.headers.get("x-content-type-options") === "nosniff" &&
        home.headers.get("x-frame-options") === "SAMEORIGIN" &&
        String(home.headers.get("strict-transport-security") || "").includes("max-age=63072000") &&
        home.headers.get("referrer-policy") === "strict-origin-when-cross-origin" &&
        String(home.headers.get("permissions-policy") || "").includes("camera=()"),
      `nosniff=${home.headers.get("x-content-type-options")} frame=${home.headers.get("x-frame-options")}`,
    );

    const reserved = await fetch(`${BASE}/api/generate-site`, {
      method: "POST",
      body: (() => {
        const form = new FormData();
        form.set("dominio", "admin");
        form.set("nomeEmpresa", "Loja Admin");
        return form;
      })(),
    });
    const reservedBody = (await reserved.json().catch(() => ({}))) as { error?: string };
    record(
      "Criação com slug reservado recusada",
      reserved.status === 400 && /reservado/i.test(String(reservedBody.error || "")),
      `HTTP ${reserved.status} ${reservedBody.error || ""}`,
    );

    const htmlUpload = new FormData();
    htmlUpload.set(
      "background",
      new File(["<html><script>alert(1)</script></html>"], "fundo.html", {
        type: "image/jpeg",
      }),
    );
    const uploadRes = await fetch(`${BASE}/api/loja/fundo`, {
      method: "POST",
      body: htmlUpload,
    });
    record(
      "Upload HTTP de HTML bloqueado",
      uploadRes.status === 400,
      `HTTP ${uploadRes.status}`,
    );

    if (!supabase) {
      record("Testes com banco", false, "Supabase não configurado");
    } else {
      const insert = await supabase.from("sites").insert({
        id: siteId,
        nome_empresa: "Loja Security Audit",
        dominio: `${slug}.mynewstore.com.br`,
        whatsapp: "14999990000",
        cidade: "Bauru",
        estilo: "Limpo Corporativo",
        imagens_urls: [],
        status_pagamento: "ativo",
        conteudo_json: {
          entregador_pin: "3238",
          catalogo: [
            {
              id: "smash",
              nome: "Combo Smash",
              descricao: "Combo",
              preco: 32,
              categoria: "Lanches",
              destaque: false,
            },
          ],
          own_delivery_fee_type: "fixed",
          delivery_default_fee: 6,
        },
      });
      if (insert.error) throw new Error(insert.error.message);

      let lastPin = 0;
      for (let i = 0; i < 6; i++) {
        const pinRes = await fetch(`${BASE}/api/entregadores/acesso`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "203.0.113.77",
          },
          body: JSON.stringify({ slug, pin: "0000" }),
        });
        lastPin = pinRes.status;
      }
      record(
        "Força bruta HTTP do PIN da loja",
        lastPin === 429,
        `sexta tentativa HTTP ${lastPin}`,
      );

      const pix = await fetch(`${BASE}/api/lojista/pix`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          pixTipo: "email",
          pixChave: "invasor@example.com",
          pixTitularNome: "Invasor",
          pixCidade: "Bauru",
        }),
      });
      record(
        "Painel de outra loja recusa Pix sem sessão",
        pix.status === 401 || pix.status === 403,
        `HTTP ${pix.status}`,
      );

      const drivers = await fetch(`${BASE}/api/lojista/entregadores`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, action: "aprovar", driverId: "x" }),
      });
      record(
        "Aprovar entregador sem ser dono é recusado",
        drivers.status === 401 || drivers.status === 403,
        `HTTP ${drivers.status}`,
      );

      const checkout = await fetch(`${BASE}/api/loja/checkout-split`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          empresa: "Loja Security Audit",
          whatsapp: "14999990000",
          lojistaWalletId: "wallet-teste",
          fulfillment: "pickup",
          valorProdutos: 0.01,
          items: [
            {
              id: "smash",
              qty: 1,
              preco: 0.01,
              product: { id: "smash", nome: "Combo Smash", preco: 0.01 },
            },
          ],
        }),
      });
      const checkoutBody = (await checkout.json().catch(() => ({}))) as {
        valorProdutos?: number;
        error?: string;
      };
      const priceSafe =
        checkoutBody.valorProdutos === 32 ||
        checkout.status >= 400;
      record(
        "Checkout não aceita preço R$ 0,01 do cliente",
        priceSafe && checkoutBody.valorProdutos !== 0.01,
        `HTTP ${checkout.status} valorProdutos=${checkoutBody.valorProdutos ?? "n/a"} ${checkoutBody.error || ""}`,
      );
    }
  } finally {
    if (supabase) await supabase.from("sites").delete().eq("id", siteId);
    if (child?.pid) child.kill();
  }

  const failed = results.filter((row) => !row.ok);
  console.log("");
  console.log(`Resultado: ${results.length - failed.length}/${results.length} testes aprovados`);
  if (failed.length) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
