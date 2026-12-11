/**
 * Assert Área do Cliente + Área do Parceiro still expose the full feature set.
 * Usage: node scripts/verify-panels-features.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  const p = resolve(root, rel);
  if (!existsSync(p)) throw new Error(`missing ${rel}`);
  return readFileSync(p, "utf8");
}

const checks = [
  {
    file: "components/saas/AfiliadosClient.tsx",
    must: [
      "Fila Turbo",
      "Hunter Concorrência",
      "Hunter Global",
      "LowTicketPricingConfigurator",
      "Minhas Prévias",
      "Estúdio IA",
      "Treinamento",
      "KitCriativosParceiros",
      "Ranking Top",
      "Indique Parceiros",
      "Meus Ganhos",
      "DASH_TABS",
    ],
  },
  {
    file: "components/saas/PainelGerenciarClient.tsx",
    must: [
      "Plano Inteligente de Migração",
      "−17%",
      "−10%",
      "−5%",
      "Stripe Connect",
      "Conexão Bancária",
      "Edição Completa",
      "PedidosEntregaPanel",
      "appointments",
      "VitrineShellHeader",
    ],
  },
  {
    file: "components/saas/PedidosEntregaPanel.tsx",
    must: ["Central de Pedidos"],
  },
  {
    file: "components/saas/VitrineShell.tsx",
    must: [
      'href: "/painel"',
      'href: "/parceiros"',
      "Área do Cliente",
      "Área do Parceiro",
      'href="/criar"',
    ],
  },
  {
    file: "app/painel/page.tsx",
    must: ["PainelLoginClient", "Área do Cliente"],
  },
  {
    file: "app/painel/gerenciar/page.tsx",
    must: ["PainelGerenciarClient"],
  },
  {
    file: "app/parceiros/page.tsx",
    must: ["AfiliadosClient"],
  },
  {
    file: "lib/saas/afiliados.ts",
    must: [
      "SETUP_FLOOR_FREE_REAIS = 0",
      "SETUP_FLOOR_PAID_REAIS",
      "DOMAIN_SETUP_FEE_REAIS = 50",
      "PLATFORM_FLOOR_MENSAL_REAIS",
    ],
  },
];

let failed = 0;
for (const row of checks) {
  const src = read(row.file);
  for (const needle of row.must) {
    const ok = src.includes(needle);
    console.log(`${ok ? "✅" : "❌"} ${row.file} :: ${needle}`);
    if (!ok) failed += 1;
  }
}

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nAll panel feature checks passed.");
