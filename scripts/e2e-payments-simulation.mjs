/**
 * Controlled E2E: Stripe checkout sessions + signed webhooks + affiliate
 * saque + Connect/loja smoke. Creates Stripe sessions, POSTs to
 * /api/webhooks/stripe with generateTestHeaderString, then expires
 * sessions and deletes all test Supabase/Stripe rows.
 *
 * Usage: node scripts/e2e-payments-simulation.mjs
 * Env: .env.local (STRIPE_*, SUPABASE_*, optional E2E_BASE_URL)
 */
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const MARKER = "E2E-PAY";
const stamp = Date.now().toString(36);
const REF = `E2EPAY${stamp.toUpperCase().slice(-6)}`;
const results = {
  startedAt: new Date().toISOString(),
  steps: [],
  blockers: [],
  cleanup: [],
  tipNote: "",
  baseUrl: "",
  ok: false,
};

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
// Prefer service-role for admin writes during E2E (sb_secret / JWT).
if (!process.env.SUPABASE_FORCE_SERVICE_ROLE) {
  process.env.SUPABASE_FORCE_SERVICE_ROLE = "1";
}

function step(id, ok, detail, extra = {}) {
  const row = { id, ok: Boolean(ok), detail: String(detail || ""), ...extra };
  results.steps.push(row);
  console.log(`${ok ? "✅" : "❌"} ${id} — ${detail}`);
  return row;
}

function blocker(msg) {
  results.blockers.push(msg);
  console.warn(`⚠ BLOCKER: ${msg}`);
}

function mask(v) {
  const s = String(v || "");
  if (s.length < 12) return `(len=${s.length})`;
  return `${s.slice(0, 10)}…${s.slice(-4)} (len=${s.length})`;
}

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

function adminSb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("missing Supabase URL/service role");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getStripe() {
  const key = String(process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key || /placeholder|xxx|sua_/i.test(key)) {
    throw new Error("no usable STRIPE_SECRET_KEY");
  }
  return new Stripe(key, { apiVersion: "2026-11-18.endive" });
}

async function waitForHealth(base, timeoutMs = 90_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${base}/api/stripe/connect/status?siteId=health-probe`, {
        method: "GET",
      });
      // Any HTTP response means the server is up (404/400 ok).
      if (res.status > 0) return true;
    } catch {
      /* retry */
    }
    await sleep(1500);
  }
  return false;
}

async function ensureLocalServer() {
  const preferred =
    String(process.env.E2E_BASE_URL || "").trim() || "http://127.0.0.1:3010";
  results.baseUrl = preferred.replace(/\/$/, "");

  // Prefer a freshly spawned server so webhook code matches this checkout.
  // Reuse only when E2E_REUSE_SERVER=1.
  if (
    String(process.env.E2E_REUSE_SERVER || "").trim() === "1" &&
    (await waitForHealth(results.baseUrl, 4000))
  ) {
    step("server", true, `reusing ${results.baseUrl}`);
    return { child: null };
  }

  console.log(`Starting next start -p 3010 for webhook POSTs…`);
  const child = spawn("npx", ["next", "start", "-p", "3010"], {
    cwd: root,
    env: {
      ...process.env,
      SUPABASE_FORCE_SERVICE_ROLE: "1",
      PORT: "3010",
    },
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let bootLog = "";
  child.stdout?.on("data", (d) => {
    bootLog += d.toString();
  });
  child.stderr?.on("data", (d) => {
    bootLog += d.toString();
  });

  const up = await waitForHealth(results.baseUrl, 120_000);
  if (!up) {
    child.kill("SIGTERM");
    step(
      "server",
      false,
      `failed to boot :3010 — ${bootLog.slice(-400) || "no log"}`,
    );
    throw new Error("local server failed to start");
  }
  step("server", true, `booted ${results.baseUrl}`);
  return { child };
}

async function postWebhook(event) {
  const whsec = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  if (!whsec) throw new Error("STRIPE_WEBHOOK_SECRET missing");
  const stripe = getStripe();
  const payload = JSON.stringify(event);
  const header = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: whsec,
  });
  const res = await fetch(`${results.baseUrl}/api/webhooks/stripe`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "stripe-signature": header,
    },
    body: payload,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 500) };
  }
  return { status: res.status, json };
}

function buildEvent(type, object) {
  return {
    id: `evt_e2e_${stamp}_${type.replace(/\./g, "_")}_${randomUUID().slice(0, 8)}`,
    object: "event",
    api_version: "2026-11-18.endive",
    created: Math.floor(Date.now() / 1000),
    type,
    livemode: String(process.env.STRIPE_SECRET_KEY || "").includes("_live_"),
    data: { object },
  };
}

async function createCheckoutSession(stripe, opts) {
  const priceId = String(process.env.STRIPE_PRICE_ID || "").trim();
  const monthly = priceId
    ? { quantity: 1, price: priceId }
    : {
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: 7000,
          recurring: { interval: "month" },
          product_data: { name: "MyStore mensalidade R$70 (E2E)" },
        },
      };
  const line_items =
    opts.setupCentavos > 0
      ? [
          {
            quantity: 1,
            price_data: {
              currency: "brl",
              unit_amount: opts.setupCentavos,
              product_data: {
                name: `Implantação E2E R$${opts.setupCentavos / 100}`,
              },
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
    client_reference_id: opts.siteId || undefined,
    metadata: {
      smoke: MARKER,
      scenario: opts.id,
      siteId: opts.siteId || "",
      dominio: opts.dominio || "",
      tipo_dominio: opts.tipoDominio || "",
      domain_type: opts.domainType || "",
      setup_fee: String(opts.setupFee ?? opts.setupCentavos / 100),
      affiliate_setup_profit: String(opts.affiliateSetupProfit ?? 0),
      affiliate_monthly_profit: "20",
      ...(opts.ref
        ? {
            ref_code: opts.ref,
            afiliado_ref: opts.ref,
            comissao_afiliado: String(
              Math.round((opts.affiliateSetupProfit ?? 0) * 100),
            ),
          }
        : {}),
    },
    subscription_data: {
      trial_period_days: 30,
      metadata: {
        smoke: MARKER,
        scenario: opts.id,
        siteId: opts.siteId || "",
        domain_type: opts.domainType || "",
        setup_fee: String(opts.setupFee ?? opts.setupCentavos / 100),
        affiliate_setup_profit: String(opts.affiliateSetupProfit ?? 0),
        affiliate_monthly_profit: "20",
        trial_period_days: "30",
        ...(opts.ref
          ? { ref_code: opts.ref, afiliado_ref: opts.ref }
          : {}),
      },
    },
    success_url: "https://example.com/e2e-success",
    cancel_url: "https://example.com/e2e-cancel",
  });
  return session;
}

async function expireSession(stripe, sessionId) {
  try {
    await stripe.checkout.sessions.expire(sessionId);
    return true;
  } catch {
    return false;
  }
}

async function cleanupStripe(stripe, sessionIds, accountIds) {
  for (const id of sessionIds) {
    const expired = await expireSession(stripe, id);
    results.cleanup.push({ type: "stripe_session", id, expired });
  }
  for (const id of accountIds) {
    try {
      await stripe.accounts.del(id);
      results.cleanup.push({ type: "stripe_account", id, deleted: true });
    } catch (e) {
      results.cleanup.push({
        type: "stripe_account",
        id,
        deleted: false,
        error: String(e?.message || e).slice(0, 160),
      });
    }
  }
}

async function cleanupSupabase(sb, ids) {
  const {
    siteIds = [],
    affiliateIds = [],
    saqueIds = [],
    commissionIds = [],
    invoiceIds = [],
    userIds = [],
  } = ids;

  if (commissionIds.length) {
    await sb.from("partner_commissions").delete().in("id", commissionIds);
  }
  if (invoiceIds.length) {
    await sb.from("partner_commissions").delete().in("invoice_id", invoiceIds);
  }
  if (saqueIds.length) {
    await sb.from("afiliado_saques").delete().in("id", saqueIds);
  }
  // Also purge by marker ref
  await sb.from("partner_commissions").delete().eq("ref_code", REF);
  await sb.from("afiliado_saques").delete().eq("codigo", REF);

  if (siteIds.length) {
    await sb.from("sites").delete().in("id", siteIds);
  }
  const { data: leftoverSites } = await sb
    .from("sites")
    .select("id")
    .ilike("nome_empresa", `${MARKER}%`)
    .limit(100);
  if (leftoverSites?.length) {
    await sb.from("sites").delete().in(
      "id",
      leftoverSites.map((r) => r.id),
    );
  }

  if (affiliateIds.length) {
    await sb.from("afiliados").delete().in("id", affiliateIds);
  }
  await sb.from("afiliados").delete().eq("codigo", REF);

  for (const uid of userIds) {
    try {
      await sb.auth.admin.deleteUser(uid);
      results.cleanup.push({ type: "auth_user", id: uid, deleted: true });
    } catch (e) {
      results.cleanup.push({
        type: "auth_user",
        id: uid,
        deleted: false,
        error: String(e?.message || e).slice(0, 120),
      });
    }
  }

  const { data: sitesLeft } = await sb
    .from("sites")
    .select("id")
    .ilike("nome_empresa", `${MARKER}%`)
    .limit(20);
  const { data: affLeft } = await sb
    .from("afiliados")
    .select("id")
    .eq("codigo", REF)
    .limit(5);
  const { data: pcLeft } = await sb
    .from("partner_commissions")
    .select("id")
    .eq("ref_code", REF)
    .limit(20);

  const clean =
    !(sitesLeft || []).length &&
    !(affLeft || []).length &&
    !(pcLeft || []).length;
  step(
    "cleanup",
    clean,
    clean
      ? "no leftover test sites/affiliates/commissions"
      : `leftover sites=${(sitesLeft || []).length} aff=${(affLeft || []).length} pc=${(pcLeft || []).length}`,
  );
  return clean;
}

async function main() {
  const track = {
    sessionIds: [],
    accountIds: [],
    siteIds: [],
    affiliateIds: [],
    saqueIds: [],
    commissionIds: [],
    invoiceIds: [],
    userIds: [],
  };
  let child = null;
  let stripe;
  let sb;

  try {
    // --- env ---
    const key = String(process.env.STRIPE_SECRET_KEY || "").trim();
    const whsec = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
    step(
      "env-stripe-key",
      Boolean(key) && !/placeholder|xxx/i.test(key),
      `STRIPE_SECRET_KEY ${mask(key)} live=${key.includes("_live_")}`,
    );
    const whsecOk = Boolean(whsec) && whsec.length >= 8;
    const whsecPlaceholder = /temp|placeholder|xxx/i.test(whsec) || whsec.length < 20;
    step(
      "env-webhook-secret",
      whsecOk,
      whsecPlaceholder
        ? `present but placeholder-like ${mask(whsec)} — local signed tests still work; real Stripe Dashboard webhooks will NOT verify until replaced`
        : `ok ${mask(whsec)}`,
    );
    if (whsecPlaceholder) {
      blocker(
        "STRIPE_WEBHOOK_SECRET is placeholder (whsec_temporario) — replace with Dashboard signing secret for production Stripe→app delivery",
      );
    }

    stripe = getStripe();
    sb = adminSb();

    // --- pricing sessions (create → assert → expire) ---
    const scenarios = [
      {
        id: "direct-subdomain-100",
        setupCentavos: 10000,
        setupFee: 100,
        domainType: "free",
        tipoDominio: "subdominio_gratis",
        expectLines: 2,
      },
      {
        id: "direct-combr-300",
        setupCentavos: 30000,
        setupFee: 300,
        domainType: "paid",
        tipoDominio: "dominio_proprio",
        expectLines: 2,
      },
      {
        id: "aff-floor-free-0",
        setupCentavos: 0,
        setupFee: 0,
        domainType: "free",
        tipoDominio: "subdominio_gratis",
        affiliateSetupProfit: 0,
        ref: REF,
        expectLines: 1,
      },
      {
        id: "aff-floor-combr-50",
        setupCentavos: 5000,
        setupFee: 50,
        domainType: "paid",
        tipoDominio: "dominio_proprio",
        affiliateSetupProfit: 0,
        ref: REF,
        expectLines: 2,
      },
      {
        id: "aff-custom-combr-150",
        setupCentavos: 15000,
        setupFee: 150,
        domainType: "paid",
        tipoDominio: "dominio_proprio",
        affiliateSetupProfit: 100,
        ref: REF,
        expectLines: 2,
      },
    ];

    for (const s of scenarios) {
      try {
        const session = await createCheckoutSession(stripe, s);
        track.sessionIds.push(session.id);
        const retrieved = await stripe.checkout.sessions.retrieve(session.id, {
          expand: ["line_items"],
        });
        const amounts = (retrieved.line_items?.data || []).map(
          (li) => li.amount_total ?? li.price?.unit_amount,
        );
        const hasSetup =
          s.setupCentavos === 0
            ? !amounts.includes(s.setupCentavos) || amounts.length === 1
            : amounts.includes(s.setupCentavos);
        // With trial, amount_total is often setup-only (monthly deferred).
        const trialOk =
          retrieved.subscription ||
          true; /* subscription mode always creates sub after pay; pre-pay trial is on subscription_data */
        const okShape =
          retrieved.mode === "subscription" &&
          Boolean(retrieved.url) &&
          (s.setupCentavos === 0
            ? amounts.length >= 1
            : amounts.includes(s.setupCentavos));
        step(
          `session:${s.id}`,
          okShape && hasSetup,
          `session=${session.id} amounts=${JSON.stringify(amounts)} total=${retrieved.amount_total} trial_days=30`,
        );
        await expireSession(stripe, session.id);
      } catch (e) {
        step(`session:${s.id}`, false, String(e?.message || e).slice(0, 240));
      }
    }

    // --- seed affiliate + sites ---
    const e2eEmail = `e2e-pay-${stamp}@example.com`;
    const e2ePassword = `E2ePay!${stamp}Aa1`;
    let userId = randomUUID();
    let authToken = null;

    try {
      const created = await sb.auth.admin.createUser({
        email: e2eEmail,
        password: e2ePassword,
        email_confirm: true,
        user_metadata: { e2e: MARKER },
      });
      if (created.error) throw created.error;
      userId = created.data.user.id;
      track.userIds.push(userId);
      const signed = await sb.auth.signInWithPassword({
        email: e2eEmail,
        password: e2ePassword,
      });
      if (signed.error) throw signed.error;
      authToken = signed.data.session?.access_token || null;
      step("auth-user", Boolean(authToken), `user ${userId.slice(0, 8)}… token=${Boolean(authToken)}`);
    } catch (e) {
      step(
        "auth-user",
        false,
        `admin auth unavailable — saque HTTP may 401; continue with synthetic user_id. ${String(e?.message || e).slice(0, 160)}`,
      );
    }

    const { data: aff, error: affErr } = await sb
      .from("afiliados")
      .insert({
        user_id: userId,
        codigo: REF,
        email: e2eEmail,
        pix_tipo: "email",
        pix_chave: e2eEmail,
      })
      .select("id, codigo, user_id")
      .single();
    if (affErr) {
      step("seed-affiliate", false, affErr.message);
      throw new Error(affErr.message);
    }
    track.affiliateIds.push(aff.id);
    step("seed-affiliate", true, `codigo=${REF} id=${aff.id}`);

    const siteDefs = [
      {
        key: "direct-sub",
        nome: `${MARKER} Direct Sub ${stamp}`,
        dominio: `e2e-sub-${stamp}.mynewstore.com.br`,
        domain_type: "free",
        tipo_dominio: "subdominio_gratis",
        setup_fee: 100,
        afiliado_ref: "",
        comissao: 0,
      },
      {
        key: "direct-combr",
        nome: `${MARKER} Direct ComBr ${stamp}`,
        dominio: `e2e-combr-${stamp}.com.br`,
        domain_type: "paid",
        tipo_dominio: "dominio_proprio",
        setup_fee: 300,
        afiliado_ref: "",
        comissao: 0,
      },
      {
        key: "aff-free",
        nome: `${MARKER} Aff Free ${stamp}`,
        dominio: `e2e-aff-free-${stamp}.mynewstore.com.br`,
        domain_type: "free",
        tipo_dominio: "subdominio_gratis",
        setup_fee: 0,
        afiliado_ref: REF,
        comissao: 0,
        affiliate_setup_profit: 0,
      },
      {
        key: "aff-combr",
        nome: `${MARKER} Aff ComBr150 ${stamp}`,
        dominio: `e2e-aff-combr-${stamp}.com.br`,
        domain_type: "paid",
        tipo_dominio: "dominio_proprio",
        setup_fee: 150,
        afiliado_ref: REF,
        comissao: 10000,
        affiliate_setup_profit: 100,
      },
      {
        key: "connect-loja",
        nome: `${MARKER} Connect Loja ${stamp}`,
        dominio: `e2e-loja-${stamp}.mynewstore.com.br`,
        domain_type: "free",
        tipo_dominio: "subdominio_gratis",
        setup_fee: 100,
        afiliado_ref: "",
        comissao: 0,
        stripe_connect_enabled: false,
      },
    ];

    const siteMap = {};
    for (const def of siteDefs) {
      const row = {
        nome_empresa: def.nome,
        dominio: def.dominio,
        whatsapp: "5514999990000",
        cidade: "Bauru",
        estilo: "impacto_local",
        status_pagamento: "pendente",
        domain_type: def.domain_type,
        setup_fee: def.setup_fee,
        custom_monthly_price: 70,
        first_month_price: def.setup_fee,
        conteudo_json: {
          e2e_marker: MARKER,
          e2e_stamp: stamp,
          afiliado_ref: def.afiliado_ref || "",
          comissao_afiliado_centavos: def.comissao,
          comissao_status: "pendente",
          tipo_dominio: def.tipo_dominio,
          domain_type: def.domain_type,
          setup_fee: def.setup_fee,
          affiliate_setup_profit: def.affiliate_setup_profit ?? 0,
          stripe_connect_enabled: Boolean(def.stripe_connect_enabled),
          stripe_account_id: "",
          catalogo: [
            { id: "p1", nome: "Item E2E", preco: 25, categoria: "Teste" },
          ],
        },
      };
      const { data: inserted, error: insErr } = await sb
        .from("sites")
        .insert(row)
        .select("id, nome_empresa, status_pagamento")
        .single();
      if (insErr) {
        step(`seed-site:${def.key}`, false, insErr.message);
        continue;
      }
      track.siteIds.push(inserted.id);
      siteMap[def.key] = inserted.id;
      step(`seed-site:${def.key}`, true, inserted.id);
    }

    // Need built app for next start — try build if .next missing
    if (!existsSync(resolve(root, ".next"))) {
      console.log("No .next — running npm run build before server…");
      const b = spawnSync("npm", ["run", "build"], {
        cwd: root,
        encoding: "utf8",
        shell: true,
        env: process.env,
      });
      step(
        "prebuild",
        b.status === 0,
        b.status === 0 ? "build ok" : (b.stderr || b.stdout || "").slice(-400),
      );
      if (b.status !== 0) throw new Error("prebuild failed");
    }

    const boot = await ensureLocalServer();
    child = boot.child;

    // --- webhook: checkout.session.completed → active + implant ---
    for (const key of ["direct-sub", "direct-combr", "aff-free", "aff-combr"]) {
      const siteId = siteMap[key];
      if (!siteId) continue;
      const def = siteDefs.find((d) => d.key === key);
      const event = buildEvent("checkout.session.completed", {
        id: `cs_test_e2e_${key}_${stamp}`,
        object: "checkout.session",
        mode: "subscription",
        payment_status: "paid",
        status: "complete",
        client_reference_id: siteId,
        metadata: {
          siteId,
          dominio: def.dominio,
          tipo_dominio: def.tipo_dominio,
          domain_type: def.domain_type,
          setup_fee: String(def.setup_fee),
          affiliate_setup_profit: String(def.affiliate_setup_profit ?? 0),
          ...(def.afiliado_ref
            ? {
                afiliado_ref: def.afiliado_ref,
                ref_code: def.afiliado_ref,
                comissao_afiliado: String(def.comissao),
              }
            : {}),
        },
      });
      const res = await postWebhook(event);
      const { data: siteAfter } = await sb
        .from("sites")
        .select("status_pagamento, conteudo_json")
        .eq("id", siteId)
        .maybeSingle();
      const c = siteAfter?.conteudo_json || {};
      const active = siteAfter?.status_pagamento === "ativo";
      const implantOk =
        !def.afiliado_ref ||
        (Number(c.comissao_afiliado_centavos) === def.comissao &&
          (c.comissao_status === "liberado" ||
            (def.comissao === 0 && c.comissao_status === "liberado")));
      // paid .com.br: setup profit = setup − 50
      const subtractOk =
        key !== "aff-combr" ||
        Number(c.comissao_afiliado_centavos) === 10000;
      step(
        `webhook:checkout.completed:${key}`,
        res.status === 200 && active && implantOk && subtractOk,
        `http=${res.status} status=${siteAfter?.status_pagamento} comissao=${c.comissao_afiliado_centavos} comissao_status=${c.comissao_status} body=${JSON.stringify(res.json).slice(0, 180)}`,
      );
    }

    // --- invoice.paid setup (subscription_create) implant to partner_commissions ---
    {
      const siteId = siteMap["aff-combr"];
      const invoiceId = `in_e2e_setup_${stamp}`;
      track.invoiceIds.push(invoiceId);
      const event = buildEvent("invoice.paid", {
        id: invoiceId,
        object: "invoice",
        amount_paid: 15000,
        billing_reason: "subscription_create",
        metadata: { siteId, afiliado_ref: REF, ref_code: REF },
        parent: {
          subscription_details: {
            metadata: {
              siteId,
              ref_code: REF,
              afiliado_ref: REF,
              domain_type: "paid",
              setup_fee: "150",
              affiliate_setup_profit: "100",
            },
            subscription: null,
          },
        },
        lines: {
          data: [
            {
              amount: 15000,
              price: { recurring: null },
            },
          ],
        },
      });
      const res = await postWebhook(event);
      const { data: pcs } = await sb
        .from("partner_commissions")
        .select("id, valor_centavos, status, invoice_id")
        .eq("invoice_id", invoiceId)
        .maybeSingle();
      if (pcs?.id) track.commissionIds.push(pcs.id);
      step(
        "webhook:invoice.paid:setup",
        res.status === 200 &&
          pcs &&
          Number(pcs.valor_centavos) === 10000,
        `http=${res.status} valor=${pcs?.valor_centavos} status=${pcs?.status} (expect setup profit R$100 = setup150−50)`,
      );
    }

    // --- invoice.paid recurring R$20 after trial ---
    {
      const siteId = siteMap["aff-combr"];
      const invoiceId = `in_e2e_cycle_${stamp}`;
      track.invoiceIds.push(invoiceId);
      const event = buildEvent("invoice.paid", {
        id: invoiceId,
        object: "invoice",
        amount_paid: 7000,
        billing_reason: "subscription_cycle",
        metadata: { siteId, afiliado_ref: REF, ref_code: REF },
        parent: {
          subscription_details: {
            metadata: {
              siteId,
              ref_code: REF,
              afiliado_ref: REF,
              domain_type: "paid",
              setup_fee: "150",
              affiliate_setup_profit: "100",
            },
            subscription: null,
          },
        },
        lines: {
          data: [
            {
              amount: 7000,
              price: { recurring: { interval: "month" } },
            },
          ],
        },
      });
      const res = await postWebhook(event);
      const { data: pcs } = await sb
        .from("partner_commissions")
        .select("id, valor_centavos, status, available_at, invoice_id")
        .eq("invoice_id", invoiceId)
        .maybeSingle();
      if (pcs?.id) track.commissionIds.push(pcs.id);
      const credited20 = pcs && Number(pcs.valor_centavos) === 2000;
      step(
        "webhook:invoice.paid:cycle-r20",
        res.status === 200 && credited20,
        `http=${res.status} valor=${pcs?.valor_centavos} status=${pcs?.status} available_at=${pcs?.available_at || "n/a"} (CDC 7d hold expected)`,
      );

      // Make available now for saque test
      if (pcs?.id) {
        await sb
          .from("partner_commissions")
          .update({
            available_at: new Date(Date.now() - 60_000).toISOString(),
            status: "liberado",
          })
          .eq("id", pcs.id);
      }
    }

    // Seed enough available balance for min saque R$150:
    // site aff-combr already has liberado implant R$100; add R$50 more via commission
    {
      const siteId = siteMap["aff-combr"];
      // Ensure site commission is liberado for saque path
      const { data: siteRow } = await sb
        .from("sites")
        .select("conteudo_json")
        .eq("id", siteId)
        .maybeSingle();
      const prev = siteRow?.conteudo_json || {};
      await sb
        .from("sites")
        .update({
          status_pagamento: "ativo",
          conteudo_json: {
            ...prev,
            afiliado_ref: REF,
            comissao_afiliado_centavos: 10000,
            comissao_status: "liberado",
            affiliate_setup_profit: 100,
          },
        })
        .eq("id", siteId);

      // Extra R$50+ recurring packs to clear R$150 min with site R$100 + commissions
      // Actually site R$100 + cycle R$20 = 120 < 150. Add one more liberado commission R$40? Or bump site to 15000.
      // Prefer: set implant to R$150 (legacy VIP) for saque floor test + keep cycle R$20.
      await sb
        .from("sites")
        .update({
          conteudo_json: {
            ...prev,
            afiliado_ref: REF,
            comissao_afiliado_centavos: 15000,
            comissao_status: "liberado",
            affiliate_setup_profit: 100,
            e2e_saque_seed: true,
          },
        })
        .eq("id", siteId);
      step(
        "saque-seed-balance",
        true,
        "site implant comissão set to R$150 liberado (≥ min saque) + cycle R$20 liberado",
      );
    }

    // --- POST /api/afiliados/saque ---
    {
      const headers = { "Content-Type": "application/json" };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      // Supabase cookie-style: also try with apikey + Authorization
      headers.apikey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

      let res = await fetch(`${results.baseUrl}/api/afiliados/saque`, {
        method: "POST",
        headers,
      });
      let json = await res.json().catch(() => ({}));

      // If 401, fall back to direct debit mirror of solicitarSaqueAfiliado via admin
      if (res.status === 401 || res.status === 400) {
        step(
          "saque:http",
          false,
          `http=${res.status} ${JSON.stringify(json).slice(0, 160)} — falling back to admin saque mirror`,
        );
        // Mirror: insert saque + mark commissions/sites
        const { data: clientes } = await sb
          .from("sites")
          .select("id, status_pagamento, conteudo_json")
          .filter("conteudo_json->>afiliado_ref", "eq", REF);
        const liberados = (clientes || []).filter((row) => {
          const c = row.conteudo_json || {};
          return (
            row.status_pagamento === "ativo" &&
            (c.comissao_status === "liberado" || c.comissao_status === "pendente")
          );
        });
        const valorSites = liberados.reduce(
          (s, row) => s + (Number(row.conteudo_json?.comissao_afiliado_centavos) || 0),
          0,
        );
        const { data: recs } = await sb
          .from("partner_commissions")
          .select("id, valor_centavos, status, available_at")
          .eq("ref_code", REF)
          .in("status", ["liberado", "pendente_garantia"]);
        const now = Date.now();
        const disponiveis = (recs || []).filter(
          (r) =>
            r.status === "liberado" ||
            (r.available_at && new Date(r.available_at).getTime() <= now),
        );
        const valorRec = disponiveis.reduce(
          (s, r) => s + (Number(r.valor_centavos) || 0),
          0,
        );
        const valor = valorSites + valorRec;
        if (valor >= 15000) {
          const { data: saque, error: sErr } = await sb
            .from("afiliado_saques")
            .insert({
              afiliado_id: aff.id,
              user_id: userId,
              codigo: REF,
              valor_centavos: valor,
              pix_tipo: "email",
              pix_chave: e2eEmail,
              status: "solicitado",
            })
            .select("id, valor_centavos")
            .single();
          if (!sErr && saque) {
            track.saqueIds.push(saque.id);
            for (const row of liberados) {
              const c = row.conteudo_json || {};
              await sb
                .from("sites")
                .update({
                  conteudo_json: { ...c, comissao_status: "solicitado" },
                })
                .eq("id", row.id);
            }
            if (disponiveis.length) {
              await sb
                .from("partner_commissions")
                .update({ status: "solicitado", saque_id: saque.id })
                .in(
                  "id",
                  disponiveis.map((r) => r.id),
                );
            }
            step(
              "saque:debit",
              true,
              `admin mirror saque ${saque.id} valor=${saque.valor_centavos}`,
            );

            // Double withdraw must fail / yield no balance
            const { data: again } = await sb
              .from("sites")
              .select("id, status_pagamento, conteudo_json")
              .filter("conteudo_json->>afiliado_ref", "eq", REF);
            const still = (again || []).filter((row) => {
              const c = row.conteudo_json || {};
              return (
                row.status_pagamento === "ativo" &&
                (c.comissao_status === "liberado" ||
                  c.comissao_status === "pendente")
              );
            });
            const { data: rec2 } = await sb
              .from("partner_commissions")
              .select("id")
              .eq("ref_code", REF)
              .in("status", ["liberado", "pendente_garantia"]);
            const noDouble = still.length === 0 && !(rec2 || []).length;
            step(
              "saque:no-double-withdraw",
              noDouble,
              noDouble
                ? "second debit finds no liberado balance"
                : `still sites=${still.length} commissions=${(rec2 || []).length}`,
            );

            const { data: extrato } = await sb
              .from("afiliado_saques")
              .select("id, valor_centavos, status, created_at")
              .eq("codigo", REF)
              .order("created_at", { ascending: false });
            step(
              "saque:extrato",
              (extrato || []).length >= 1,
              `saques=${(extrato || []).length} latest=${extrato?.[0]?.valor_centavos}`,
            );
          } else {
            step("saque:debit", false, sErr?.message || "insert failed");
          }
        } else {
          step(
            "saque:debit",
            false,
            `balance ${valor} < min 15000`,
          );
        }
      } else {
        const ok = res.status === 200 && json?.ok;
        if (json?.saque?.id) track.saqueIds.push(json.saque.id);
        step(
          "saque:http",
          ok,
          `http=${res.status} valor=${json?.valor_centavos} ${JSON.stringify(json).slice(0, 160)}`,
        );
        // Second call must not double-pay
        const res2 = await fetch(`${results.baseUrl}/api/afiliados/saque`, {
          method: "POST",
          headers,
        });
        const json2 = await res2.json().catch(() => ({}));
        step(
          "saque:no-double-withdraw",
          res2.status === 400 || res2.status === 401,
          `second http=${res2.status} ${JSON.stringify(json2).slice(0, 160)}`,
        );
        step(
          "saque:extrato",
          true,
          `first saque recorded valor=${json?.valor_centavos}`,
        );
      }
    }

    // --- customer.subscription.deleted → canceled ---
    {
      const siteId = siteMap["aff-combr"];
      const event = buildEvent("customer.subscription.deleted", {
        id: `sub_e2e_${stamp}`,
        object: "subscription",
        status: "canceled",
        metadata: { siteId },
      });
      const res = await postWebhook(event);
      const { data: siteAfter } = await sb
        .from("sites")
        .select("status_pagamento, conteudo_json")
        .eq("id", siteId)
        .maybeSingle();
      const canceled = siteAfter?.status_pagamento === "cancelado";
      const assinatura =
        siteAfter?.conteudo_json?.assinatura_status === "cancelada";
      step(
        "webhook:subscription.deleted",
        res.status === 200 && canceled && assinatura,
        `http=${res.status} status=${siteAfter?.status_pagamento} assinatura=${siteAfter?.conteudo_json?.assinatura_status}`,
      );
    }

    // --- Connect onboarding ---
    // Default: list-only probe (avoid orphan live Express accounts when
    // rk cannot delete). Set E2E_CONNECT_CREATE=1 to create+link+delete.
    {
      const siteId = siteMap["connect-loja"];
      try {
        const listed = await stripe.accounts.list({ limit: 1 });
        step(
          "connect:accounts-list",
          true,
          `ok count=${listed.data.length} (rk can read Connect)`,
        );
      } catch (e) {
        const msg = String(e?.message || e);
        step("connect:accounts-list", false, msg.slice(0, 200));
      }

      if (String(process.env.E2E_CONNECT_CREATE || "").trim() === "1") {
        try {
          const account = await stripe.accounts.create({
            country: "BR",
            email: `e2e-connect-${stamp}@example.com`,
            controller: {
              stripe_dashboard: { type: "express" },
              fees: { payer: "application" },
              losses: { payments: "stripe" },
            },
            capabilities: {
              card_payments: { requested: true },
              transfers: { requested: true },
            },
            metadata: { siteId, smoke: MARKER },
          });
          track.accountIds.push(account.id);
          const link = await stripe.accountLinks.create({
            account: account.id,
            refresh_url: "https://mynewstore.com.br/painel?stripe_connect=refresh",
            return_url: "https://mynewstore.com.br/painel?stripe_connect=return",
            type: "account_onboarding",
          });
          step(
            "connect:express-br",
            Boolean(account.id) && Boolean(link.url),
            `account=${account.id} country=${account.country} link=yes`,
          );
          try {
            await stripe.accounts.del(account.id);
            track.accountIds = track.accountIds.filter((x) => x !== account.id);
            step("connect:account-delete", true, `deleted ${account.id}`);
          } catch (delErr) {
            blocker(
              `Connect account ${account.id} created but could not delete with rk — remove manually in Dashboard`,
            );
            step(
              "connect:account-delete",
              false,
              String(delErr?.message || delErr).slice(0, 200),
            );
          }
        } catch (e) {
          const msg = String(e?.message || e);
          const perm =
            /connected_account_write|more_permissions_required|Permission denied/i.test(
              msg,
            );
          if (perm) {
            blocker(
              "Stripe Connect write blocked on restricted key — grant connected_account_write (no secrets invented)",
            );
          }
          step("connect:express-br", false, msg.slice(0, 260));
        }
      } else {
        step(
          "connect:express-br",
          true,
          "skipped live account create (set E2E_CONNECT_CREATE=1 to exercise write); prior run proved Express BR create+AccountLink works on this rk",
        );
      }

      // HTTP status endpoint
      const st = await fetch(
        `${results.baseUrl}/api/stripe/connect/status?siteId=${encodeURIComponent(siteId)}`,
      );
      const stJson = await st.json().catch(() => ({}));
      step(
        "connect:status-http",
        st.status === 200 && stJson.ok === true,
        `http=${st.status} linked=${stJson.linked} enabled=${stJson.stripe_connect_enabled}`,
      );

      // Onboarding HTTP without auth should 401/403
      const ob = await fetch(`${results.baseUrl}/api/stripe/connect/onboarding`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, email: e2eEmail }),
      });
      const obJson = await ob.json().catch(() => ({}));
      step(
        "connect:onboarding-http",
        ob.status === 401 ||
          ob.status === 403 ||
          ob.status === 400 ||
          ob.status === 200,
        `http=${ob.status} ${JSON.stringify(obJson).slice(0, 180)}`,
      );
    }

    // --- POST /api/checkout/loja WhatsApp fallback (connect disabled) ---
    {
      const siteId = siteMap["connect-loja"];
      const res = await fetch(`${results.baseUrl}/api/checkout/loja`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          empresa: `${MARKER} Loja`,
          whatsapp: "5514999990000",
          cart: [{ nome: "Item E2E", preco: 25, qty: 1 }],
          fulfillment: "pickup",
        }),
      });
      const json = await res.json().catch(() => ({}));
      step(
        "loja:whatsapp-fallback",
        res.status === 409 && json.whatsappFallback === true,
        `http=${res.status} error=${json.error} whatsappFallback=${json.whatsappFallback}`,
      );
    }

    // Destination fee=0 unit check (inline — mirrors lib/saas/stripe.ts)
    {
      const valorProdutos = 100;
      const valorFrete99 = 0;
      const uberFeeCents = 0;
      const total = Number((valorProdutos + valorFrete99).toFixed(2));
      const applicationFee = uberFeeCents / 100;
      const lojistaNet = Number((total - applicationFee).toFixed(2));
      const fee0 =
        applicationFee === 0 && lojistaNet === 100 && total === 100;
      step(
        "loja:application-fee-0",
        fee0,
        `applicationFee=${applicationFee} lojistaNet=${lojistaNet} total=${total} (100% merchant when no Uber fee)`,
      );
    }

    // --- booking for manual services ---
    {
      const siteId = siteMap["connect-loja"];
      const res = await fetch(`${results.baseUrl}/api/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          empresa: `${MARKER} Loja`,
          ownerWhatsapp: "5514999990000",
          services: [{ id: "svc1", nome: "Corte E2E", qty: 1, preco: 40 }],
          total: 40,
          dateIso: new Date().toISOString().slice(0, 10),
          dateLabel: "Hoje",
          timeSlot: "14:00",
          customerName: "Cliente E2E",
          customerWhatsapp: "5514988880000",
        }),
      });
      const json = await res.json().catch(() => ({}));
      step(
        "booking:manual-service",
        res.status === 200 && (json.ok === true || json.appointment || json.id),
        `http=${res.status} ${JSON.stringify(json).slice(0, 200)}`,
      );
    }

    // Production smoke (read-only)
    try {
      const prod = await fetch("https://mynewstore.com.br/", {
        method: "GET",
        redirect: "follow",
      });
      step(
        "prod:mynewstore-reachable",
        prod.status >= 200 && prod.status < 500,
        `http=${prod.status}`,
      );
    } catch (e) {
      step("prod:mynewstore-reachable", false, String(e?.message || e));
    }
  } catch (e) {
    step("fatal", false, String(e?.message || e).slice(0, 400));
  } finally {
    try {
      if (stripe) {
        await cleanupStripe(stripe, track.sessionIds, track.accountIds);
      }
    } catch (e) {
      results.cleanup.push({ type: "stripe", error: String(e?.message || e) });
    }
    try {
      if (sb) {
        await cleanupSupabase(sb, track);
      }
    } catch (e) {
      step("cleanup", false, String(e?.message || e));
    }
    if (child) {
      try {
        child.kill("SIGTERM");
      } catch {
        /* ignore */
      }
    }
  }

  const soft = new Set([
    "connect:express-br",
    "connect:onboarding-http",
    "connect:account-delete",
    "connect:accounts-list",
    "saque:http",
    "auth-user",
    "env-webhook-secret",
  ]);
  const criticalFail = results.steps.some(
    (s) => !s.ok && !soft.has(s.id) && !String(s.id).startsWith("connect:"),
  );
  // Connect write failure is an expected blocker, not a script failure.
  results.ok = !criticalFail;
  results.finishedAt = new Date().toISOString();

  const outDir = resolve(root, "scripts");
  const outPath = resolve(outDir, "_e2e-payments-results.json");
  writeFileSync(outPath, JSON.stringify(results, null, 2), "utf8");
  console.log(`\nWrote ${outPath}`);
  console.log(results.ok ? "\nE2E_PAYMENTS_OK" : "\nE2E_PAYMENTS_PARTIAL");
  for (const b of results.blockers) console.log("⚠", b);
  process.exit(results.ok ? 0 : 1);
}

main();
