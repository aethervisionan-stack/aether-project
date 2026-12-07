/**
 * E2E smoke: 15 niche templates HD/4K + AI photo route shape + Fila Turbo + Stripe pricing.
 * Run: npx tsx scripts/templates-hd-ai-e2e.ts
 */
import fs from "node:fs";
import assert from "node:assert/strict";
import {
  NICHOS_PREVIA,
  buildPreviaConteudo,
  makePreviaSlug,
} from "../lib/saas/previas";
import {
  getNichePhotoPack,
  isBeautyServiceNiche,
  isFoodNiche,
  photosForPreviaNicho,
} from "../lib/saas/niche-photos";

const results: { id: string; ok: boolean; detail: string }[] = [];

function pass(id: string, detail: string) {
  results.push({ id, ok: true, detail });
  console.log(`✅ ${id} — ${detail}`);
}
function fail(id: string, detail: string) {
  results.push({ id, ok: false, detail });
  console.error(`❌ ${id} — ${detail}`);
}

// N1: all curated niches have unique HD packs
{
  const ids = NICHOS_PREVIA.map((n) => n.id);
  assert.ok(ids.length >= 15, `expected ≥15 niches, got ${ids.length}`);
  let ok = true;
  for (const id of ids) {
    const pack = getNichePhotoPack(id);
    const photos = photosForPreviaNicho(id);
    if (!/w=(2400|2560)/.test(pack.heroUrl)) {
      ok = false;
      fail("N1", `${id} hero not HD w=2400/2560`);
      break;
    }
    if (photos.items.length < 4) {
      ok = false;
      fail("N1", `${id} has <4 unique items`);
      break;
    }
    if (isBeautyServiceNiche(id) && isFoodNiche(id)) {
      ok = false;
      fail("N1", `${id} marked both beauty and food`);
      break;
    }
  }
  if (ok) pass("N1", `${ids.length} niches with HD packs (≥4 items each)`);
}

// N2: beauty niches are services
{
  const beauty = ["salao", "unhas", "sobrancelha", "barbearia", "clinica"] as const;
  let ok = true;
  for (const id of beauty) {
    if (!isBeautyServiceNiche(id)) {
      ok = false;
      fail("N2", `${id} not beauty service`);
      break;
    }
    if (isFoodNiche(id)) {
      ok = false;
      fail("N2", `${id} wrongly food`);
      break;
    }
    const pack = getNichePhotoPack(id);
    const foodWords = /pizza|burger|sushi|açaí|marmita|prato/i;
    for (const item of pack.items) {
      if (foodWords.test(item.label) || foodWords.test(item.descricao)) {
        ok = false;
        fail("N2", `${id} item looks like food: ${item.label}`);
        break;
      }
    }
    if (!ok) break;
  }
  if (ok) pass("N2", "Beauty niches = services (not food)");
}

// N3: buildPreviaConteudo stamps nicho + catalog photos
{
  let ok = true;
  for (const n of NICHOS_PREVIA.slice(0, 15)) {
    const built = buildPreviaConteudo({
      nomeEmpresa: `Demo ${n.label}`,
      nichoId: n.id,
      afiliadoRef: "TEST",
      afiliadoId: "test-id",
      comissaoCentavos: 2000,
      previaSlug: makePreviaSlug(`demo-${n.id}`),
      cidade: "Campinas",
      setupFee: 0,
    });
    if (!built.heroUrl.includes("unsplash") && !built.heroUrl.startsWith("data:")) {
      ok = false;
      fail("N3", `${n.id} missing hero`);
      break;
    }
    if ((built.conteudo.catalogo || []).length < 4) {
      ok = false;
      fail("N3", `${n.id} catalog <4`);
      break;
    }
  }
  if (ok) pass("N3", "buildPreviaConteudo OK for 15 niches");
}

// N4: scrape modes obsolete — route module exists as template-only
{
  const route = fs.readFileSync(
    "app/api/afiliados/clonar-concorrente/route.ts",
    "utf8",
  );
  if (
    route.includes("Clone por URL/texto/HTML foi desativado") &&
    route.includes("createPreviaRapida")
  ) {
    pass("N4", "clonar-concorrente → niche template only");
  } else {
    fail("N4", "clonar route still scrapes or missing guard");
  }
}

// N5: editor is upload-only (no 4K AI generate/transform UI)
{
  const editor = fs.readFileSync("components/saas/TestDriveEditor.tsx", "utf8");
  const organizer = fs.readFileSync(
    "components/saas/CategoryOrganizer.tsx",
    "utf8",
  );
  if (
    !editor.includes("MelhorarFotoStudio") &&
    !editor.includes("Gerar Foto 4K") &&
    !organizer.includes("MelhorarFotoStudio") &&
    editor.includes("catalogoImagem_")
  ) {
    pass("N5", "Test Drive / organizer: upload-only photos (no 4K AI UI)");
  } else {
    fail("N5", "4K AI photo UI still present in editor");
  }
}

// N6: Fila Turbo no clone import
{
  const route = fs.readFileSync("app/api/afiliados/fila-turbo/route.ts", "utf8");
  if (!route.includes("clonarConcorrente") && route.includes("createHunterPrevia")) {
    pass("N6", "Fila Turbo uses niche templates only");
  } else {
    fail("N6", "Fila Turbo still references clonarConcorrente");
  }
}

// N7: Stripe trial / day-0 setup
{
  const checkout = fs.readFileSync("app/api/stripe/checkout/route.ts", "utf8");
  if (
    checkout.includes("trial_period_days") &&
    checkout.includes("só a criação do site")
  ) {
    pass("N7", "Stripe day-0 setup + trial_period_days");
  } else {
    fail("N7", "Stripe checkout missing trial/setup-only copy");
  }
}

// N8: WA scripts mention 30 days
{
  const fila = fs.readFileSync("lib/saas/fila-turbo.ts", "utf8");
  if (fila.includes("após 30 dias") || fila.includes("depois de 30 dias")) {
    pass("N8", "WA Fila Turbo scripts cite 30-day deferral");
  } else {
    fail("N8", "WA scripts missing 30-day copy");
  }
}

// N9: parceiros UI opens edit mode + text-only niches
{
  const ui = fs.readFileSync("components/saas/AfiliadosClient.tsx", "utf8");
  const chips = fs.readFileSync("lib/saas/nicho-chips.ts", "utf8");
  if (
    ui.includes("Criar Site Modelo") &&
    ui.includes("Editar Cardápio") &&
    ui.includes("withEditarParam") &&
    ui.includes("Modelos por nicho") &&
    chips.includes("NICHO_CHIP_GROUP_ORDER") &&
    !chips.includes("🍔") &&
    !ui.includes("Ctrl+A") &&
    !ui.includes("Ctrl+U") &&
    !ui.includes("Clonar URL")
  ) {
    pass("N9", "parceiros UI: edit mode + text niches, no scrape");
  } else {
    fail("N9", "parceiros UI missing edit/nicho polish or still scrapes");
  }
}

const failed = results.filter((r) => !r.ok);
console.log("\n---");
console.log(`PASS=${results.filter((r) => r.ok).length}/${results.length}`);
if (failed.length) {
  process.exitCode = 1;
}
