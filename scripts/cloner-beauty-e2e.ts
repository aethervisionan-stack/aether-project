/**
 * E2E: beauty + delivery manuals; text 40+ items; HTML with imgs.
 * Usage: npx tsx scripts/cloner-beauty-e2e.ts
 * Env: HOMOLOG_BASE (default http://localhost:3000), SAAS_HOMOLOG_SECRET
 */
import {
  chunkMenuText,
  stripUiNoiseFromMenuText,
} from "../lib/saas/clonar-concorrente";
import {
  isBeautyServiceNiche,
  resolveNichePhotoPackId,
} from "../lib/saas/niche-photos";
import { NICHO_CHIPS } from "../lib/saas/nicho-chips";
import { parseNichoPreviaId } from "../lib/saas/previas";

const base = process.env.HOMOLOG_BASE || "http://localhost:3000";
const homolog =
  process.env.SAAS_HOMOLOG_SECRET || "homolog-e2e-vitrine-70";

type Row = {
  id: string;
  name: string;
  ok: boolean;
  ms: number;
  summary: string;
};

const results: Row[] = [];

function add(
  id: string,
  name: string,
  ok: boolean,
  ms: number,
  summary: string,
) {
  results.push({ id, name, ok: Boolean(ok), ms: Math.round(ms), summary });
  console.log(
    `${ok ? "✅" : "❌"} [${id}] ${name} ${Math.round(ms)}ms — ${summary}`,
  );
}

async function jsonPost(
  path: string,
  body: Record<string, unknown>,
  timeoutMs = 180_000,
) {
  const sw = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${homolog}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      /* ignore */
    }
    return {
      ok: res.ok,
      status: res.status,
      ms: Date.now() - sw,
      data,
      text,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      ms: Date.now() - sw,
      data: null as Record<string, unknown> | null,
      text: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

function buildTextMenu40() {
  const lines = [
    "Entrar",
    "Carrinho",
    "Baixe o app",
    "Cookie policy Aceitar cookies",
    "Burger House Cardápio",
    "Combos",
  ];
  for (let i = 1; i <= 42; i++) {
    lines.push(`Item Especial ${i}`);
    lines.push(`R$ ${(19 + (i % 20) + i * 0.1).toFixed(2).replace(".", ",")}`);
    lines.push(`Categoria ${((i - 1) % 6) + 1}`);
  }
  lines.push("Privacidade", "Termos de uso");
  return lines.join("\n");
}

function buildHtmlWithImgs() {
  const items = [];
  for (let i = 1; i <= 8; i++) {
    items.push({
      "@type": "Product",
      name: `Serviço Unha ${i}`,
      description: `Manicure item ${i}`,
      offers: {
        "@type": "Offer",
        price: String(40 + i * 5),
        priceCurrency: "BRL",
      },
      image: `https://images.unsplash.com/photo-1604654894610-df63bc536371?w=800&q=80&i=${i}`,
    });
  }
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: items,
  };
  const nextData = {
    props: {
      pageProps: {
        menu: items.map((it) => ({
          nome: it.name,
          preco: Number(it.offers.price),
          foto: it.image,
        })),
      },
    },
  };
  return `<!DOCTYPE html><html><head>
<title>Nail Studio E2E</title>
<meta property="og:image" content="https://images.unsplash.com/photo-1604654894610-df63bc536371?w=1200" />
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script>
</head><body>
${items
  .map(
    (it) =>
      `<img src="${it.image}" alt="${it.name}" /><h3>${it.name}</h3><p>R$ ${it.offers.price}</p>`,
  )
  .join("\n")}
</body></html>`;
}

async function main() {
  console.log(`BASE=${base}`);
  console.log("=== UNIT: strip + chunk + beauty packs ===");

  {
    const sw = Date.now();
    const noisy =
      "Entrar\nCarrinho\nBaixe o app\nCombo Smash\nR$ 42,90\nPrivacidade\n";
    const cleaned = stripUiNoiseFromMenuText(noisy);
    const ok =
      !/Entrar|Carrinho|Baixe o app|Privacidade/i.test(cleaned) &&
      /Combo Smash/.test(cleaned);
    add("U1", "stripUiNoiseFromMenuText", ok, Date.now() - sw, `len=${cleaned.length}`);
  }

  {
    const sw = Date.now();
    const big = "x".repeat(9500);
    const chunks = chunkMenuText(big, 3000);
    const ok = chunks.length >= 3 && chunks.every((c) => c.length <= 3500);
    add("U2", "chunkMenuText ~3k", ok, Date.now() - sw, `chunks=${chunks.length}`);
  }

  {
    const sw = Date.now();
    const beautyOk =
      isBeautyServiceNiche("unhas") &&
      isBeautyServiceNiche("sobrancelha") &&
      isBeautyServiceNiche("salao") &&
      !isBeautyServiceNiche("hamburgueria") &&
      resolveNichePhotoPackId("nail designer") === "unhas" &&
      resolveNichePhotoPackId("brow") === "sobrancelha" &&
      parseNichoPreviaId("unhas") === "unhas" &&
      parseNichoPreviaId("sobrancelha") === "sobrancelha" &&
      NICHO_CHIPS.some((c) => c.id === "unhas") &&
      NICHO_CHIPS.some((c) => c.id === "outro");
    add(
      "U3",
      "beauty/nail/brow presets + chips",
      beautyOk,
      Date.now() - sw,
      "packs+chips",
    );
  }

  console.log("=== API: manual beauty + delivery ===");

  {
    const r = await jsonPost("/api/afiliados/previas", {
      nomeEmpresa: "Nail Studio E2E",
      cidade: "Bauru",
      nicho: "unhas",
      whatsapp: "14999990101",
    });
    const previa = (r.data?.previa || {}) as Record<string, unknown>;
    const slug = String(previa.slug || previa.previa_slug || previa.id || "");
    const ok = r.ok && Boolean(slug) && r.data?.ok !== false;
    add("E1", "Manual previa unhas", ok, r.ms, `status=${r.status} slug=${slug}`);
  }

  {
    const r = await jsonPost("/api/afiliados/previas", {
      nomeEmpresa: "Burger Delivery E2E",
      cidade: "Bauru",
      nicho: "delivery",
      whatsapp: "14999990102",
    });
    const previa = (r.data?.previa || {}) as Record<string, unknown>;
    const slug = String(previa.slug || previa.previa_slug || previa.id || "");
    const ok = r.ok && Boolean(slug);
    add(
      "E2",
      "Manual previa delivery",
      ok,
      r.ms,
      `status=${r.status} slug=${slug}`,
    );
  }

  {
    const r = await jsonPost("/api/afiliados/previas", {
      nomeEmpresa: "Brow Atelier E2E",
      cidade: "Campinas",
      nicho: "sobrancelha",
      whatsapp: "14999990103",
    });
    const previa = (r.data?.previa || {}) as Record<string, unknown>;
    const slug = String(previa.slug || previa.previa_slug || previa.id || "");
    const ok = r.ok && Boolean(slug);
    add(
      "E3",
      "Manual previa sobrancelha",
      ok,
      r.ms,
      `status=${r.status} slug=${slug}`,
    );
  }

  console.log("=== API: text mode 40+ items ===");

  {
    const menu = buildTextMenu40();
    const r = await jsonPost(
      "/api/afiliados/clonar-concorrente",
      {
        rawMenuText: menu,
        nome: "Loja Texto 40+",
        cidade: "Bauru",
        nicho: "hamburgueria",
        refCode: "HOMOLOG70",
      },
      240_000,
    );
    const count = Number(r.data?.itensExtraidosCount || 0);
    const summary = (r.data?.importSummary || {}) as Record<string, unknown>;
    const ok =
      (r.ok || r.status === 200) &&
      r.data?.ok === true &&
      count >= 40 &&
      Boolean(r.data?.previewUrl || r.data?.previaSlug);
    add(
      "E4",
      "Text Ctrl+A 40+ items",
      ok,
      r.ms,
      `status=${r.status} itens=${count} fonte=${summary.fonte}`,
    );
  }

  console.log("=== API: HTML mode with imgs ===");

  {
    const html = buildHtmlWithImgs();
    const r = await jsonPost(
      "/api/afiliados/clonar-concorrente",
      {
        rawHtml: html,
        nome: "Nail HTML Clone",
        cidade: "Bauru",
        nicho: "unhas",
        refCode: "HOMOLOG70",
        manterFotosReais: true,
      },
      240_000,
    );
    const count = Number(r.data?.itensExtraidosCount || 0);
    const summary = (r.data?.importSummary || {}) as Record<string, unknown>;
    const fotos = Number(summary.comFotoReal || 0);
    const ok =
      (r.ok || r.status === 200) &&
      r.data?.ok === true &&
      count >= 5 &&
      Boolean(r.data?.previewUrl || r.data?.previaSlug);
    add(
      "E5",
      "HTML Ctrl+U + imgs",
      ok,
      r.ms,
      `status=${r.status} itens=${count} fotosReais=${fotos} fonte=${summary.fonte}`,
    );
  }

  console.log("");
  console.log("=== CLONER BEAUTY E2E TABLE ===");
  for (const row of results) {
    console.log(
      `${row.ok ? "✅" : "❌"} | ${row.id.padEnd(4)} | ${String(row.ms).padStart(6)} ms | ${row.name} | ${row.summary}`,
    );
  }
  const pass = results.filter((r) => r.ok).length;
  console.log(`PASS=${pass}/${results.length}`);
  if (pass < results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
