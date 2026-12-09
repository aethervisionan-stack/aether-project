/**
 * Diagnose STRIPE_SECRET_KEY for Stripe Connect Express (BR).
 * Tries accounts.list + accounts.create; never prints full secrets.
 *
 * Usage: node scripts/diagnose-stripe-connect.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    const p = resolve(process.cwd(), f);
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

const CONNECT_SETTINGS = "https://dashboard.stripe.com/settings/connect";
const CONNECT_ACTIVATION = "https://stripe.com/connect";

function maskKey(key) {
  const k = String(key || "");
  if (k.length < 12) return "(curta/ausente)";
  return `${k.slice(0, 10)}…${k.slice(-4)} (len=${k.length})`;
}

function printPtConnectDisabled(reason) {
  console.log("");
  console.log("═══════════════════════════════════════════════════════════");
  console.log("❌ Stripe Connect NÃO está habilitado / chave sem permissão");
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`Motivo: ${reason}`);
  console.log("");
  console.log("O que fazer (PT):");
  console.log("1) Abra o painel Connect:");
  console.log(`   ${CONNECT_SETTINGS}`);
  console.log("   (ou ative em https://stripe.com/connect → Get started)");
  console.log("2) Ative Connect na conta da plataforma (MyNewStore).");
  console.log("3) Se usar Restricted Key (rk_live_/rk_test_):");
  console.log("   Developers → API keys → Restricted key →");
  console.log("   habilite 'Connected account write' (connected_account_write)");
  console.log("   e permissões de Checkout / PaymentIntents.");
  console.log("4) Ou use uma secret key completa sk_live_ / sk_test_.");
  console.log("5) Reinicie o app após atualizar STRIPE_SECRET_KEY no .env.local / Vercel.");
  console.log("");
}

async function main() {
  const key = String(process.env.STRIPE_SECRET_KEY || "")
    .trim()
    .replace(/^['"]|['"]$/g, "");

  console.log("=== diagnose-stripe-connect ===");
  console.log("STRIPE_SECRET_KEY:", maskKey(key));

  if (
    !key ||
    /placeholder|xxx|sua_chave|your_/i.test(key)
  ) {
    console.log("connect_enabled: false");
    printPtConnectDisabled("STRIPE_SECRET_KEY ausente ou placeholder.");
    process.exitCode = 2;
    return;
  }

  const livemode = key.includes("_live_");
  console.log("mode:", livemode ? "live" : "test");

  const stripe = new Stripe(key, {
    apiVersion: "2025-02-24.acacia",
  });

  let listOk = false;
  try {
    const listed = await stripe.accounts.list({ limit: 1 });
    listOk = true;
    console.log(
      "accounts.list: OK",
      `(has_more=${Boolean(listed.has_more)}, sample=${listed.data[0]?.id || "none"})`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log("accounts.list: FAIL", msg.slice(0, 240));
    const connectOff =
      /connect|signed.?up|not.?enabled|platform|more_permissions|connected_account/i.test(
        msg,
      );
    console.log("connect_enabled: false");
    printPtConnectDisabled(
      connectOff
        ? msg.slice(0, 300)
        : `Falha ao listar contas Connect: ${msg.slice(0, 200)}`,
    );
    process.exitCode = 2;
    return;
  }

  let createdId = "";
  try {
    const account = await stripe.accounts.create({
      country: "BR",
      email: "connect-diagnose@mynewstore.local",
      controller: {
        stripe_dashboard: { type: "express" },
        fees: { payer: "application" },
        losses: { payments: "stripe" },
      },
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: "individual",
      metadata: {
        origem: "diagnose_stripe_connect",
        disposable: "true",
      },
    });
    createdId = account.id;
    console.log("accounts.create (Express BR): OK", createdId);

    try {
      const link = await stripe.accountLinks.create({
        account: createdId,
        refresh_url: "https://example.com/refresh",
        return_url: "https://example.com/return",
        type: "account_onboarding",
      });
      console.log(
        "accountLinks.create: OK",
        Boolean(link.url) ? "url_present" : "url_missing",
      );
    } catch (linkErr) {
      const msg = linkErr instanceof Error ? linkErr.message : String(linkErr);
      console.log("accountLinks.create: FAIL", msg.slice(0, 240));
    }

    // Best-effort cleanup of diagnose account
    try {
      await stripe.accounts.del(createdId);
      console.log("accounts.del (cleanup): OK", createdId);
    } catch {
      console.log(
        "accounts.del (cleanup): skipped — delete manually if needed:",
        createdId,
      );
    }

    console.log("connect_enabled: true");
    console.log("");
    console.log("✅ Stripe Connect habilitado e chave com permissão de escrita.");
    process.exitCode = 0;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log("accounts.create: FAIL", msg.slice(0, 320));
    console.log("connect_enabled: false");
    console.log("accounts.list_ok:", listOk);
    printPtConnectDisabled(msg.slice(0, 400));
    if (typeof process !== "undefined") {
      // Open Connect settings on Windows when possible
      try {
        const { execFileSync } = await import("node:child_process");
        if (process.platform === "win32") {
          execFileSync("cmd", ["/c", "start", "", CONNECT_SETTINGS], {
            stdio: "ignore",
          });
          console.log("Abrindo no navegador:", CONNECT_SETTINGS);
        }
      } catch {
        /* ignore */
      }
    }
    process.exitCode = 2;
  }
}

main().catch((err) => {
  console.error("diagnose crashed", err);
  process.exit(1);
});
