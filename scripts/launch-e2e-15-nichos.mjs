/**
 * Launch E2E battery: niches check + live Stripe create→expire + Supabase temp sites.
 * Run: node scripts/launch-e2e-15-nichos.mjs
 */
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import Stripe from "stripe";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    const p = resolve(root, f);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m) continue;
      const k = m[1].trim();
      let v = m[2].trim().replace(/^['"]|['"]$/g, "");
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

loadEnv();

const OFFICIAL_15 = [
  "hamburgueria",
  "pizzaria",
  "acai",
  "restaurante",
  "sushi",
  "lanches",
  "cafe",
  "espetinhos",
  "salao",
  "unhas",
  "sobrancelha",
  "barbearia",
  "clinica",
  "pet",
  "loja",
];

const results = { niches: [], stripe: [], cleanup: [], blockers: [] };

function ok(section, id, detail) {
  results[section].push({ id, ok: true, detail });
  console.log(`✅ ${id} — ${detail}`);
}
function fail(section, id, detail) {
  results[section].push({ id, ok: false, detail });
  console.error(`❌ ${id} — ${detail}`);
}

async function runNiches() {
  const r = spawnSync("npx", ["tsx", "scripts/launch-niches-check.ts"], {
    cwd: root,
    encoding: "utf8",
    shell: true,
  });
  const out = `${r.stdout || ""}\n${r.stderr || ""}`;
  for (const line of out.split(/\r?\n/)) {
    if (!line.startsWith("✅") && !line.startsWith("❌")) continue;
    const m = line.match(/^[✅❌]\s+([^\s—-]+)\s*[—-]\s*(.*)$/);
    const id = m ? m[1] : "line";
    const detail = m ? m[2] : line.slice(2).trim();
    if (line.startsWith("✅")) ok("niches", id, detail);
    else fail("niches", id, detail);
  }
  if (r.status !== 0 && !results.niches.some((x) => !x.ok)) {
    fail("niches", "exit", out.slice(0, 500) || `status ${r.status}`);
  }
}

async function runStripe() {
  const key = String(process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key || /placeholder|xxx|sua_/i.test(key)) {
    fail("stripe", "key", "no usable STRIPE_SECRET_KEY");
    return;
  }
  const whsec = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  if (!whsec || /temp|placeholder|xxx/i.test(whsec) || whsec.length < 20) {
    results.blockers.push(
      "STRIPE_WEBHOOK_SECRET is placeholder/invalid — real paid webhooks will fail until Dashboard signing secret is set",
    );
  }
  const stripe = new Stripe(key, { apiVersion: "2025-02-24.acacia" });
  const priceId = String(process.env.STRIPE_PRICE_ID || "").trim();

  const scenarios = [
    { id: "direct-sub-100", setup: 10000, label: "Direct subdomain R$100 + trial" },
    { id: "direct-combr-300", setup: 30000, label: "Direct .com.br R$300 + trial" },
    { id: "aff-floor-0", setup: 0, label: "Affiliate floor R$0 + trial" },
    { id: "aff-floor-50", setup: 5000, label: "Affiliate floor R$50 + trial" },
  ];

  for (const s of scenarios) {
    try {
      const monthly = priceId
        ? { quantity: 1, price: priceId }
        : {
            quantity: 1,
            price_data: {
              currency: "brl",
              unit_amount: 7000,
              recurring: { interval: "month" },
              product_data: { name: "MyStore mensalidade R$70" },
            },
          };
      const line_items =
        s.setup > 0
          ? [
              {
                quantity: 1,
                price_data: {
                  currency: "brl",
                  unit_amount: s.setup,
                  product_data: { name: `Implantação R$${s.setup / 100}` },
                },
              },
              monthly,
            ]
          : [monthly];
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        locale: "pt-BR",
        allowed_payment_method_types: ["card"],
        line_items,
        metadata: { smoke: "launch-e2e", scenario: s.id },
        subscription_data: {
          trial_period_days: 30,
          metadata: { smoke: "launch-e2e", scenario: s.id },
        },
        success_url: "https://example.com/success",
        cancel_url: "https://example.com/cancel",
      });
      await stripe.checkout.sessions.expire(session.id);
      ok(
        "stripe",
        s.id,
        `${s.label} session=${session.id} livemode=${session.livemode} amount_total=${session.amount_total} expired`,
      );
    } catch (e) {
      fail("stripe", s.id, String(e?.message || e));
    }
  }

  try {
    const account = await stripe.accounts.create({
      country: "BR",
      email: `launch-e2e-${Date.now()}@example.com`,
      controller: {
        stripe_dashboard: { type: "express" },
        fees: { payer: "application" },
        losses: { payments: "stripe" },
      },
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      metadata: { smoke: "launch-e2e-connect" },
    });
    ok("stripe", "connect-write", `account ${account.id} created (will not onboard)`);
    // No delete API for connected accounts in all modes — leave orphan smoke acct marked in metadata.
  } catch (e) {
    const msg = String(e?.message || e);
    if (/connected_account_write|more_permissions_required|Permission denied|v2_account/i.test(msg)) {
      results.blockers.push(
        "Stripe Connect account create blocked — grant connected_account_write / v2 account write on the restricted key",
      );
      fail("stripe", "connect-write", msg.slice(0, 240));
    } else {
      results.blockers.push(`Connect create error: ${msg.slice(0, 200)}`);
      fail("stripe", "connect-write", msg.slice(0, 240));
    }
  }
}

async function runSupabaseBattery() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    fail("cleanup", "env", "missing Supabase URL/service role — skip live insert battery");
    return;
  }
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const marker = "E2E Launch Temp";
  const stamp = Date.now().toString(36);

  const { data: oldRows } = await sb
    .from("sites")
    .select("id")
    .ilike("nome_empresa", "E2E Launch%")
    .limit(200);
  if (oldRows?.length) {
    await sb.from("sites").delete().in(
      "id",
      oldRows.map((r) => r.id),
    );
    ok("cleanup", "purge-old", `removed ${oldRows.length} prior temp sites`);
  }

  const rows = OFFICIAL_15.map((id, i) => ({
    nome_empresa: `${marker} ${id} ${stamp}`,
    dominio: `e2e-${id}-${stamp}.vitrineapp.com.br`,
    whatsapp: "5514999999999",
    cidade: "Bauru",
    estilo: "impacto_local",
    status_pagamento: "preview",
    conteudo_json: {
      nicho: id,
      previa_slug: `e2e-launch-${id}-${stamp}`,
      afiliado_ref: "LAUNCH-E2E",
      headline: `Temp ${id}`,
      catalogo: [{ nome: "Item teste", preco: 10, categoria: "Teste" }],
      launch_e2e: true,
      launch_e2e_stamp: stamp,
      launch_e2e_index: i,
    },
  }));

  const { data: inserted, error: insErr } = await sb
    .from("sites")
    .insert(rows)
    .select("id,nome_empresa");
  if (insErr) {
    fail("cleanup", "insert", insErr.message);
    return;
  }
  ok("cleanup", "insert", `created ${inserted?.length || 0} temp preview sites`);

  const ids = (inserted || []).map((r) => r.id);
  const { error: delErr } = await sb.from("sites").delete().in("id", ids);
  if (delErr) fail("cleanup", "delete", delErr.message);
  else ok("cleanup", "delete", `removed ${ids.length} temp sites after validation`);

  const { data: leftover } = await sb
    .from("sites")
    .select("id")
    .ilike("nome_empresa", "E2E Launch%")
    .limit(50);
  if (leftover?.length) {
    await sb.from("sites").delete().in(
      "id",
      leftover.map((r) => r.id),
    );
    ok("cleanup", "final-sweep", `cleared ${leftover.length} leftovers`);
  } else {
    ok("cleanup", "final-sweep", "no leftovers");
  }
}

await runNiches();
await runStripe();
await runSupabaseBattery();

const reportPath = resolve(root, "scripts/_launch-e2e-results.json");
writeFileSync(reportPath, JSON.stringify(results, null, 2), "utf8");
const failed =
  results.niches.some((x) => !x.ok) ||
  results.stripe.filter((x) => !x.ok && x.id !== "connect-write").length > 0 ||
  results.cleanup.some((x) => !x.ok);
console.log("\n--- blockers ---");
for (const b of results.blockers) console.log("⚠", b);
console.log(failed ? "\nLAUNCH_E2E_PARTIAL" : "\nLAUNCH_E2E_OK");
process.exit(failed ? 1 : 0);
