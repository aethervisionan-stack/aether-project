/**
 * Regression guard for published-store routing.
 * Fails the build if a subdomain or /loja/{slug} lookup can 404 again.
 *
 * Usage: npx tsx scripts/verify-store-routing.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { extractVitrineappSubdomainSlug } from "../lib/saas/domain";
import {
  quotePostgrestValue,
  storefrontLookupKeys,
  storefrontRewritePath,
} from "../lib/saas/storefront-routing";

const root = resolve(import.meta.dirname, "..");
let failed = 0;

function assert(ok: boolean, label: string) {
  if (ok) {
    console.log(`✅ ${label}`);
    return;
  }
  failed += 1;
  console.error(`❌ ${label}`);
}

const middleware = readFileSync(resolve(root, "middleware.ts"), "utf8");
const page = readFileSync(resolve(root, "app/loja/[slug]/page.tsx"), "utf8");

assert(
  middleware.includes("storefrontRewritePath"),
  "middleware reescreve pelo helper compartilhado",
);
assert(
  middleware.includes("x-forwarded-host"),
  "middleware lê x-forwarded-host antes do host",
);
assert(
  page.includes("loadSiteByStorefrontSlug"),
  "/loja/[slug] resolve a loja sem sessão do visitante",
);

assert(
  extractVitrineappSubdomainSlug(
    "testandoagora.mynewstore.com.br, testandoagora.mynewstore.com.br",
  ) === "testandoagora",
  "host com lista da Vercel ainda vira o slug testandoagora",
);
assert(
  extractVitrineappSubdomainSlug("TESTANDOAGORA.mynewstore.com.br") ===
    "testandoagora",
  "subdomínio é case-insensitive",
);
assert(
  storefrontRewritePath("testandoagora.mynewstore.com.br", "/") ===
    "/loja/testandoagora",
  "https://testandoagora.mynewstore.com.br reescreve para /loja/testandoagora",
);
assert(
  storefrontRewritePath("www.mynewstore.com.br", "/loja/testandoagora") ===
    null,
  "www.mynewstore.com.br/loja/testandoagora não é reescrito de novo",
);
assert(
  storefrontRewritePath("mynewstore.com.br", "/") === null,
  "o apex da plataforma continua a home",
);
assert(
  storefrontRewritePath("pizzariajoana.com.br", "/") ===
    "/loja/pizzariajoana.com.br",
  "domínio próprio vinculado reescreve para /loja/{host}",
);
assert(
  storefrontRewritePath("testandoagora.mynewstore.com.br", "/api/orders") ===
    null,
  "API no subdomínio da loja não vira página de loja",
);

const keys = storefrontLookupKeys("testandoagora");
const filter = keys.dominios
  .map((host) => `dominio.eq.${quotePostgrestValue(host)}`)
  .join(",");
assert(
  keys.slug === "testandoagora" &&
    keys.dominios.includes("testandoagora.mynewstore.com.br"),
  "a busca cobre slug e subdomínio",
);
assert(
  filter.includes('dominio.eq."testandoagora.mynewstore.com.br"'),
  "FQDN com ponto vai entre aspas para o PostgREST não quebrar o filtro",
);

const custom = storefrontLookupKeys("PizzariaJoana.com.br");
assert(
  custom.dominios.includes("pizzariajoana.com.br") &&
    custom.slug === "pizzariajoana",
  "domínio próprio entra na busca mesmo com maiúsculas",
);

const stripeLib = readFileSync(resolve(root, "lib/saas/stripe.ts"), "utf8");
const createStart = stripeLib.indexOf("accounts.create");
const createEnd = stripeLib.indexOf("accountLinks.create", createStart);
const createBlock = stripeLib.slice(createStart, createEnd);
assert(
  createBlock.includes("transfers: { requested: true }") &&
    createBlock.includes("card_payments: { requested: true }"),
  "criação da conta Connect pede card_payments e transfers",
);
assert(
  stripeLib.includes('transfers === "active"') &&
    stripeLib.includes("charges_enabled && transfers === \"active\""),
  "Connect só fica ativo com charges_enabled e transfers active",
);

if (failed > 0) {
  console.error(`\n${failed} verificação(ões) de roteamento falharam.`);
  process.exit(1);
}
console.log("\nRoteamento de loja publicada conferido.");
