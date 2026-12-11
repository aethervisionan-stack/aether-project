/**
 * Contract test for the three live flows:
 * 1. Merchant: checkout → /painel, welcome, Connect verify, clean link.
 * 2. Customer: active storefront hides prévia/edit chrome.
 * 3. Affiliate: 10% bank fee and 7-day CDC hold.
 *
 * Usage: npx tsx scripts/e2e-flows-loja-oficial.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  aplicarTaxaStripeCentavos,
  availableAtFromCreatedAt,
  COMISSAO_GARANTIA_DIAS,
  comissaoEstaEmLiberacao,
} from "../lib/saas/afiliados";
import { connectAccountReadyFlags } from "../lib/saas/stripe";
import {
  customerStoreUrlIsClean,
  isOfficialPublishedStore,
  officialCustomerStoreUrl,
  publicStorefrontChrome,
  STRIPE_CONNECT_VERIFIED_BADGE,
  STRIPE_CONNECT_VERIFIED_BODY,
  STRIPE_CONNECT_VERIFIED_TITLE,
  WELCOME_LOJA_ATIVA,
} from "../lib/saas/storefront-public";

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

function source(rel: string) {
  return readFileSync(resolve(root, rel), "utf8");
}

const checkout = source("app/api/stripe/checkout/route.ts");
const painel = source("components/saas/PainelGerenciarClient.tsx");
const preview = source("components/saas/PreviewClient.tsx");
const generated = source("components/saas/GeneratedSite.tsx");
const callback = source("app/api/stripe/connect/callback/route.ts");
const sync = source("lib/saas/stripe-connect-sync.ts");
const activate = source("lib/saas/activate-site.ts");
const verify = source("app/api/stripe/verify-session/route.ts");
const webhook = source("app/api/webhooks/stripe/route.ts");
const connectPost = source("lib/saas/stripe-connect-handler.ts");

assert(
  checkout.includes(
    "/painel?ativado=1&slug=${encodeURIComponent(storeSlug)}&session_id={CHECKOUT_SESSION_ID}",
  ),
  "lojista: checkout success_url abre /painel com slug e session_id",
);
assert(
  verify.includes("activateSiteAfterPayment"),
  "lojista: leitura imediata da sessão ativa a loja",
);
assert(
  webhook.includes("checkout.session.completed") &&
    webhook.includes("activateSiteAfterPayment"),
  "lojista: webhook checkout.session.completed ativa a loja",
);
assert(
  activate.includes("is_previa: false") &&
    activate.includes('status_pagamento: "ativo"'),
  "lojista: ativação grava status ativo e tira a flag de prévia",
);
assert(
  painel.includes("WELCOME_LOJA_ATIVA") &&
    WELCOME_LOJA_ATIVA.startsWith("🎉 Sua loja oficial está ativa!"),
  "lojista: banner de boas-vindas no painel",
);
assert(
  connectPost.includes("/api/stripe/connect/callback?siteId="),
  "lojista: retorno do Connect passa pelo callback",
);
assert(
  callback.includes("syncStripeConnectStatus") &&
    callback.includes('stripe_connected", "1"'),
  "lojista: callback verifica e redireciona com stripe_connected=1",
);
assert(
  sync.includes("repairConnectTransferCapability") &&
    sync.includes("charges_enabled") &&
    sync.includes("details_submitted") &&
    sync.includes("stripe_connect_enabled"),
  "lojista: retrieve da conta Stripe persiste stripe_connect_enabled",
);
assert(
  painel.includes("stripe_connected") &&
    painel.includes("StripeConnectVerifiedCard") &&
    painel.includes("bg-emerald-50") &&
    painel.includes("border-emerald-500") &&
    painel.includes("text-emerald-950") &&
    STRIPE_CONNECT_VERIFIED_BADGE ===
      "✅ CONTA BANCÁRIA CONECTADA E VERIFICADA" &&
    STRIPE_CONNECT_VERIFIED_TITLE ===
      "Recebimento automático via Stripe Connect ativo" &&
    STRIPE_CONNECT_VERIFIED_BODY.includes("0% de comissão da M Y N"),
  "lojista: card verde confirmado no painel",
);
assert(
  !connectAccountReadyFlags({
    details_submitted: true,
    charges_enabled: false,
    capabilities: { transfers: "active" },
  }).stripe_connect_enabled &&
    !connectAccountReadyFlags({
      details_submitted: true,
      charges_enabled: true,
      capabilities: { transfers: "pending" },
    }).stripe_connect_enabled &&
    connectAccountReadyFlags({
      details_submitted: true,
      charges_enabled: true,
      capabilities: { transfers: "active" },
    }).stripe_connect_enabled,
  "lojista: conta conectada só com charges_enabled e transfers active",
);
assert(
  painel.includes("📋 Copiar Link da Minha Loja") &&
    painel.includes("Copiado!") &&
    painel.includes("📲 Compartilhar no WhatsApp") &&
    painel.includes("👁️ Abrir Loja como Cliente ↗") &&
    painel.includes("officialCustomerStoreUrl"),
  "lojista: card do link oficial limpo",
);

const liveChrome = publicStorefrontChrome("ativo");
const previaChrome = publicStorefrontChrome("previa");
assert(
  isOfficialPublishedStore("ativo") &&
    !liveChrome.showPreviewBar &&
    !liveChrome.showDeviceSimulator &&
    !liveChrome.showEconomiaSimulator &&
    !liveChrome.showEditFab &&
    !liveChrome.showTerms &&
    !liveChrome.showPublishCta,
  "consumidor: loja ativa sem barra, simulador, termos ou edição",
);
assert(
  !isOfficialPublishedStore("previa") &&
    previaChrome.showPreviewBar &&
    previaChrome.showEditFab &&
    previaChrome.showPublishCta,
  "consumidor: prévia não ativada continua com os CTAs de edição",
);
assert(
  preview.includes("isOfficialPublishedStore") &&
    preview.includes("if (isOfficialPublishedStore(site.status_pagamento))"),
  "consumidor: /loja e subdomínio renderizam só a vitrine quando ativa",
);
assert(
  generated.includes("Powered by M Y N"),
  "consumidor: assinatura discreta Powered by M Y N",
);

const freeUrl = officialCustomerStoreUrl({
  slug: "hamburgueria-centro",
  dominio: "hamburgueria-centro.mynewstore.com.br",
  tipoDominio: "subdominio_gratis",
});
const ownUrl = officialCustomerStoreUrl({
  slug: "pizzaria",
  dominio: "pizzariadajoana.com.br",
  tipoDominio: "dominio_proprio",
});
assert(
  freeUrl === "https://hamburgueria-centro.mynewstore.com.br" &&
    customerStoreUrlIsClean(freeUrl),
  "consumidor: subdomínio oficial sem /previa",
);
assert(
  ownUrl === "https://pizzariadajoana.com.br" && customerStoreUrlIsClean(ownUrl),
  "consumidor: domínio próprio oficial sem /previa",
);

const fee = aplicarTaxaStripeCentavos(1000);
assert(
  fee.bruto === 1000 && fee.taxa === 100 && fee.liquido === 900,
  "afiliado: R$ 10,00 vira R$ 9,00 (10% taxa bancária)",
);
const created = new Date("2026-12-11T15:00:00.000Z");
const available = availableAtFromCreatedAt(created, COMISSAO_GARANTIA_DIAS);
const duringHold = new Date(created.getTime() + 3 * 24 * 60 * 60 * 1000);
const afterHold = new Date(available.getTime() + 60 * 1000);
assert(
  comissaoEstaEmLiberacao({
    status: "em_liberacao",
    disponivelEm: available.toISOString(),
    now: duringHold,
  }),
  "afiliado: comissão fica em liberação dentro dos 7 dias",
);
assert(
  !comissaoEstaEmLiberacao({
    status: "liberado",
    disponivelEm: available.toISOString(),
    now: afterHold,
  }),
  "afiliado: depois dos 7 dias a comissão liberada sai da trava",
);
assert(
  activate.includes('"em_liberacao"') &&
    activate.includes("comissao_disponivel_em"),
  "afiliado: ativação grava em_liberacao e a data de liberação",
);

if (failed > 0) {
  console.error(`\n${failed} verificação(ões) falharam.`);
  process.exit(1);
}
console.log("\nTrês fluxos conferidos.");
