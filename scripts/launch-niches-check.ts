/**
 * Build/validate all 15 official niches (no Stripe / no DB).
 * Run: npx tsx scripts/launch-niches-check.ts
 */
import {
  NICHOS_PREVIA,
  buildPreviaConteudo,
  makePreviaSlug,
  parseNichoPreviaId,
} from "../lib/saas/previas";
import {
  getNichePhotoPack,
  isBeautyServiceNiche,
  isFoodNiche,
  photosForPreviaNicho,
} from "../lib/saas/niche-photos";
import { NICHO_CHIPS } from "../lib/saas/nicho-chips";

const OFFICIAL = [
  "hamburgueria",
  "pizzaria",
  "acai",
  "restaurante",
  "marmitaria",
  "bebidas",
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
] as const;

let failed = 0;
for (const id of OFFICIAL) {
  const parsed = parseNichoPreviaId(id);
  const n = NICHOS_PREVIA.find((x) => x.id === parsed);
  const pack = getNichePhotoPack(id);
  const photos = photosForPreviaNicho(id);
  const beauty = isBeautyServiceNiche(id);
  const food = isFoodNiche(id);
  const built = buildPreviaConteudo({
    nomeEmpresa: `E2E Launch ${n?.label || id}`,
    nichoId: parsed,
    afiliadoRef: "LAUNCH-E2E",
    afiliadoId: "launch-e2e",
    comissaoCentavos: 2000,
    previaSlug: makePreviaSlug(`e2e-launch-${id}`),
    cidade: "Bauru",
    setupFee: 0,
  });
  const issues: string[] = [];
  if (!n) issues.push("missing NICHOS_PREVIA");
  if (!/w=(2400|2560)/.test(pack.heroUrl)) issues.push("hero not HD");
  if (photos.items.length < 4) issues.push("items < 4");
  if (beauty && food) issues.push("beauty+food");
  if ((built.conteudo.catalogo || []).length < 4) issues.push("catalog < 4");
  if (beauty) {
    const foodWords = /pizza|burger|sushi|açaí|marmita|prato|hot dog|espeto/i;
    for (const item of pack.items) {
      if (foodWords.test(item.label) || foodWords.test(item.descricao)) {
        issues.push("beauty food photo: " + item.label);
        break;
      }
    }
  }
  if (issues.length) {
    failed++;
    console.error(`❌ ${id} — ${issues.join("; ")}`);
  } else {
    console.log(
      `✅ ${id} — ${n?.label} · ${photos.items.length} photos · beauty=${beauty}`,
    );
  }
}

const chipIds = NICHO_CHIPS.filter((c) => c.id !== "outro").map((c) => c.id);
const missingChips = OFFICIAL.filter((id) => !chipIds.includes(id));
if (missingChips.length) {
  failed++;
  console.error(`❌ chips — missing: ${missingChips.join(", ")}`);
} else {
  console.log(`✅ chips — all ${OFFICIAL.length} official niches present (text-only)`);
}

const emoji = NICHO_CHIPS.filter((c) =>
  /\p{Extended_Pictographic}/u.test(c.label),
);
if (emoji.length) {
  failed++;
  console.error(`❌ emoji — ${emoji.map((c) => c.id).join(", ")}`);
} else {
  console.log("✅ emoji — none on niche chips");
}

console.log(failed ? `FAIL=${failed}` : "PASS");
process.exit(failed ? 1 : 0);
