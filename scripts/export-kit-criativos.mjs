/**
 * FORCE-clear Desktop\escri mystore and export 6 Reels + 6 fotos HD
 * as realistic phone mockups (device frame + status bar + storefront UI).
 * Usage: node scripts/export-kit-criativos.mjs
 */
import { spawn } from "node:child_process";
import {
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(
  process.env.USERPROFILE || process.env.HOME || "",
  "Desktop",
  "escri mystore",
);

const M = (id) => `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`;
const U4K = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2560&q=92&fm=jpg`;

const KIT = [
  {
    short: "Brava",
    stem: "01-brava-smash-burger",
    store: "Brava Smash Burger",
    niche: "Cardápio Digital HD",
    hook: "Smash no ponto. Pedido no Pix.",
    eta: "25–40 min",
    rating: "4,9",
    items: [
      ["Combo Smash", "R$ 32"],
      ["X-Bacon", "R$ 28"],
      ["Milkshake", "R$ 18"],
    ],
    benefits: ["0% por pedido", "Pix direto", "Entrega flex"],
    sticky: "Pedir agora · Pix",
    color: "#B91C1C",
    secondary: "#F59E0B",
    photo: U4K("photo-1553979459-d2229ba7433b"),
    logo: path.join(ROOT, "public/demos/logos/brava-smash-burger.svg"),
    motion: M(47159),
  },
  {
    short: "Bella",
    stem: "02-bella-massa-forneria",
    store: "Bella Massa Forneria",
    niche: "Cardápio Digital HD",
    hook: "Forno quente. Pedido no site.",
    eta: "30–45 min",
    rating: "4,8",
    items: [
      ["Calabresa", "R$ 49"],
      ["Quatro Queijos", "R$ 54"],
      ["Margherita", "R$ 42"],
    ],
    benefits: ["0% comissão", "Pix direto", "Entrega flex"],
    sticky: "Pedir agora · Pix",
    color: "#C2410C",
    secondary: "#EAB308",
    photo: U4K("photo-1513104890138-7c749659a591"),
    logo: path.join(ROOT, "public/demos/logos/bella-massa-forneria.svg"),
    motion: M(1669),
  },
  {
    short: "Kuro",
    stem: "03-kuro-sushi-house",
    store: "Kuro Sushi House",
    niche: "Cardápio Digital HD",
    hook: "Combinados frescos. Canal próprio.",
    eta: "35–50 min",
    rating: "4,9",
    items: [
      ["Combinado", "R$ 68"],
      ["Hot Roll", "R$ 36"],
      ["Sashimi", "R$ 42"],
    ],
    benefits: ["0% por pedido", "Pix direto", "Entrega flex"],
    sticky: "Pedir agora · Pix",
    color: "#0F766E",
    secondary: "#0F172A",
    photo: U4K("photo-1579871494447-9811cf80d66c"),
    logo: path.join(ROOT, "public/demos/logos/kuro-sushi-house.svg"),
    motion: M(5761),
  },
  {
    short: "Roxo",
    stem: "04-roxo-nativo-acai",
    store: "Roxo Nativo Açaí",
    niche: "Cardápio Digital HD",
    hook: "Açaí tropical. Pedido na bio.",
    eta: "20–35 min",
    rating: "4,8",
    items: [
      ["Bowl Tropical", "R$ 24"],
      ["Ninho & Morango", "R$ 28"],
      ["Milkshake 400ml", "R$ 18"],
    ],
    benefits: ["0% por pedido", "Pix direto", "Entrega flex"],
    sticky: "Pedir agora · Pix",
    color: "#6B21A8",
    secondary: "#DB2777",
    photo: U4K("photo-1654923064926-be7e64267a31"),
    logo: path.join(ROOT, "public/demos/logos/roxo-nativo-acai.svg"),
    motion: M(988),
  },
  {
    short: "Atelier",
    stem: "05-atelier-lumiere-beleza",
    store: "Atelier Lumière Beleza",
    niche: "Vitrine Digital HD",
    hook: "Agenda visual. WhatsApp sem taxa.",
    eta: "Sob agendamento",
    rating: "5,0",
    items: [
      ["Corte e Finalização", "R$ 90"],
      ["Coloração", "R$ 180"],
      ["Design de Sobrancelha", "R$ 55"],
    ],
    benefits: ["0% taxa", "WhatsApp", "Agenda"],
    sticky: "Agendar · WhatsApp",
    color: "#BE185D",
    secondary: "#D4AF37",
    photo: U4K("photo-1560066984-138dadb4c035"),
    logo: path.join(ROOT, "public/demos/logos/atelier-lumiere-beleza.svg"),
    motion: M(49556),
  },
  {
    short: "Vibe",
    stem: "06-vibe-nails-studio",
    store: "Vibe Nails Studio",
    niche: "Vitrine Digital HD",
    hook: "Nail art em HD. Reserva na bio.",
    eta: "Sob agendamento",
    rating: "4,9",
    items: [
      ["Manicure Completa", "R$ 70"],
      ["Alongamento em Gel", "R$ 120"],
      ["Nail Art", "R$ 95"],
    ],
    benefits: ["0% taxa", "WhatsApp", "Catálogo"],
    sticky: "Agendar · WhatsApp",
    color: "#EC4899",
    secondary: "#BE185D",
    photo: U4K("photo-1604654894610-df63bc536371"),
    logo: path.join(ROOT, "public/demos/logos/vibe-nails-studio.svg"),
    motion: M(7167),
  },
];

const W = 1080;
const H = 1920;
const SCENE_SEC = 2.2;
const FX = 168;
const FY = 148;
const FW = 744;
const FH = 1584;
const BEZEL = 16;
const OUTER_R = 72;
const INNER_R = 56;
const STATUS_H = 52;
const SX = FX + BEZEL;
const SY = FY + BEZEL;
const SW = FW - BEZEL * 2;
const SH = FH - BEZEL * 2;

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function forceClearDir(dir) {
  await mkdir(dir, { recursive: true });
  const entries = await readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    await rm(path.join(dir, ent.name), { recursive: true, force: true });
  }
}

async function fetchBuffer(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "MyNewStoreKitExport/1.0" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    child.stderr.on("data", (d) => {
      err += d.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited ${code}\n${err.slice(-2000)}`));
    });
  });
}

async function roundLogo(logoBuf, size = 156) {
  const logoPng = await sharp(logoBuf)
    .resize(size, size, { fit: "cover" })
    .png()
    .toBuffer();
  const circle = Buffer.from(
    `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  );
  return sharp(logoPng)
    .composite([{ input: circle, blend: "dest-in" }])
    .png()
    .toBuffer();
}

function storeUiSvg(item, scene, heroHref, thumbHrefs, logoHref) {
  const scroll =
    scene === 0 ? 0 : scene === 1 ? 140 : scene === 2 ? 300 : 90;
  const section =
    item.niche.includes("Vitrine") ? "Serviços em destaque" : "Cardápio em destaque";
  const y0 = STATUS_H - scroll;

  const itemRows = item.items
    .map((row, i) => {
      const [label, price] = row;
      const cy = y0 + 420 + i * 118;
      const th = thumbHrefs[i] || thumbHrefs[0];
      return `
      <rect x="20" y="${cy}" width="${SW - 40}" height="104" rx="18" fill="#FFFFFF" stroke="rgba(0,0,0,0.06)"/>
      <image href="${th}" x="36" y="${cy + 16}" width="72" height="72" preserveAspectRatio="xMidYMid slice"/>
      <rect x="36" y="${cy + 16}" width="72" height="72" rx="14" fill="none" stroke="rgba(0,0,0,0.06)"/>
      <text x="126" y="${cy + 44}" fill="#18181B" font-size="22" font-family="Segoe UI, Arial, sans-serif" font-weight="600">${escapeXml(label)}</text>
      <text x="126" y="${cy + 78}" fill="${item.color}" font-size="20" font-family="Segoe UI, Arial, sans-serif" font-weight="700">${escapeXml(price)}</text>`;
    })
    .join("");

  const benefitsY = y0 + 420 + item.items.length * 118 + 24;
  const benefitCells = item.benefits
    .map((b, i) => {
      const bx = 36 + i * ((SW - 72) / 3);
      return `
      <circle cx="${bx + 18}" cy="${benefitsY + 36}" r="8" fill="${item.secondary}"/>
      <text x="${bx}" y="${benefitsY + 72}" fill="#18181B" font-size="17" font-family="Segoe UI, Arial, sans-serif" font-weight="600">${escapeXml(b)}</text>`;
    })
    .join("");

  const stickyY = SH - 76 - 18;
  const ctaOverlay =
    scene === 3
      ? `
    <rect x="0" y="0" width="${SW}" height="${SH}" fill="rgba(8,8,12,0.62)"/>
    <rect x="28" y="${(SH - 280) / 2}" width="${SW - 56}" height="280" rx="24" fill="#FFFFFF"/>
    <text x="56" y="${(SH - 280) / 2 + 48}" fill="${item.color}" font-size="18" font-family="Segoe UI, Arial, sans-serif" font-weight="700">CTA · LINK DA BIO</text>
    <text x="56" y="${(SH - 280) / 2 + 110}" fill="#18181B" font-size="36" font-family="Georgia, Times New Roman, serif" font-weight="700">Ative sua loja agora</text>
    <rect x="56" y="${(SH - 280) / 2 + 140}" width="${SW - 112}" height="56" rx="16" fill="${item.color}"/>
    <text x="${SW / 2}" y="${(SH - 280) / 2 + 176}" text-anchor="middle" fill="#FFFFFF" font-size="24" font-family="Segoe UI, Arial, sans-serif" font-weight="700">mynewstore.com.br</text>
    <text x="56" y="${(SH - 280) / 2 + 248}" fill="#71717A" font-size="18" font-family="Segoe UI, Arial, sans-serif">Link da bio · mynewstore.com.br</text>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${SW}" height="${SH}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <clipPath id="screen"><rect width="${SW}" height="${SH}" rx="${INNER_R}"/></clipPath>
    <linearGradient id="heroFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F4F4F5" stop-opacity="0"/>
      <stop offset="100%" stop-color="#F4F4F5" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#screen)">
    <rect width="${SW}" height="${SH}" fill="#F4F4F5"/>
    <image href="${heroHref}" x="0" y="${y0}" width="${SW}" height="320" preserveAspectRatio="xMidYMid slice"/>
    <rect x="0" y="${y0 + 220}" width="${SW}" height="100" fill="url(#heroFade)"/>
    <image href="${logoHref}" x="28" y="${y0 + 272}" width="78" height="78"/>
    <circle cx="67" cy="${y0 + 311}" r="39" fill="none" stroke="rgba(0,0,0,0.08)" stroke-width="2"/>
    <text x="28" y="${y0 + 390}" fill="#18181B" font-size="32" font-family="Segoe UI, Arial, sans-serif" font-weight="700">${escapeXml(item.store)}</text>
    <text x="28" y="${y0 + 424}" fill="#71717A" font-size="18" font-family="Segoe UI, Arial, sans-serif" font-weight="500">★ ${escapeXml(item.rating)}  ·  ${escapeXml(item.eta)}  ·  ${escapeXml(item.niche)}</text>
    <rect x="28" y="${y0 + 444}" width="${SW - 56}" height="44" rx="14" fill="${item.color}" fill-opacity="0.12"/>
    <text x="44" y="${y0 + 472}" fill="${item.color}" font-size="18" font-family="Segoe UI, Arial, sans-serif" font-weight="600">${escapeXml(item.hook)}</text>
    <text x="28" y="${y0 + 520}" fill="#18181B" font-size="22" font-family="Segoe UI, Arial, sans-serif" font-weight="700">${escapeXml(section)}</text>
    ${itemRows}
    <rect x="20" y="${benefitsY}" width="${SW - 40}" height="120" rx="18" fill="#FFFFFF"/>
    ${benefitCells}
    <rect x="0" y="${stickyY - 8}" width="${SW}" height="92" fill="rgba(244,244,245,0.94)"/>
    <rect x="24" y="${stickyY}" width="${SW - 48}" height="56" rx="16" fill="${item.color}"/>
    <text x="${SW / 2}" y="${stickyY + 36}" text-anchor="middle" fill="#FFFFFF" font-size="22" font-family="Segoe UI, Arial, sans-serif" font-weight="700">${escapeXml(item.sticky)}</text>
    <!-- status bar -->
    <rect x="0" y="0" width="${SW}" height="${STATUS_H}" fill="rgba(244,244,245,0.96)"/>
    <text x="28" y="34" fill="#18181B" font-size="22" font-family="Segoe UI, Arial, sans-serif" font-weight="600">9:41</text>
    <rect x="${(SW - 128) / 2}" y="10" width="128" height="34" rx="17" fill="#000"/>
    <circle cx="${(SW - 128) / 2 + 100}" cy="27" r="5" fill="#1a1a1a"/>
    <rect x="${SW - 74}" y="18" width="34" height="18" rx="4" fill="#18181B"/>
    <rect x="${SW - 38}" y="23" width="4" height="8" rx="1" fill="rgba(24,24,27,0.45)"/>
    ${[0, 1, 2, 3]
      .map((i) => {
        const bh = 6 + i * 4;
        return `<rect x="${SW - 110 + i * 7}" y="${34 - bh}" width="5" height="${bh}" fill="#18181B"/>`;
      })
      .join("")}
    <rect x="${SW / 2 - 60}" y="${SH - 18}" width="120" height="5" rx="3" fill="rgba(0,0,0,0.28)"/>
    ${ctaOverlay}
  </g>
</svg>`;
}

function chromeSvg(item, scene) {
  const bottom =
    scene === 3
      ? `<text x="64" y="${H - 56}" fill="#FAFAFA" font-size="28" font-family="Segoe UI, Arial, sans-serif" font-weight="700">mynewstore.com.br</text>
         <text x="64" y="${H - 28}" fill="rgba(250,250,250,0.65)" font-size="20" font-family="Segoe UI, Arial, sans-serif">CTA · link da bio</text>`
      : `<text x="64" y="${H - 40}" fill="rgba(250,250,250,0.55)" font-size="18" font-family="Segoe UI, Arial, sans-serif">${escapeXml(item.store)}</text>`;

  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="atm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#08080C" stop-opacity="0.55"/>
      <stop offset="45%" stop-color="#08080C" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#08080C" stop-opacity="0.78"/>
    </linearGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3F3F46"/>
      <stop offset="35%" stop-color="#18181B"/>
      <stop offset="70%" stop-color="#27272A"/>
      <stop offset="100%" stop-color="#09090B"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-10%" width="140%" height="130%">
      <feDropShadow dx="0" dy="28" stdDeviation="24" flood-color="#000" flood-opacity="0.55"/>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#atm)"/>
  <text x="64" y="96" fill="rgba(255,255,255,0.78)" font-size="22" font-family="Segoe UI, Arial, sans-serif" font-weight="600">Prévia no celular · CENA ${scene + 1} / 4</text>
  <rect x="${FX}" y="${FY}" width="${FW}" height="${FH}" rx="${OUTER_R}" fill="url(#metal)" filter="url(#shadow)"/>
  <rect x="${FX + 1.5}" y="${FY + 1.5}" width="${FW - 3}" height="${FH - 3}" rx="${OUTER_R - 1}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
  <rect x="${FX + FW - 3}" y="${FY + 280}" width="5" height="110" rx="2" fill="#27272A"/>
  <rect x="${FX - 2}" y="${FY + 260}" width="5" height="70" rx="2" fill="#27272A"/>
  <rect x="${FX - 2}" y="${FY + 350}" width="5" height="110" rx="2" fill="#27272A"/>
  ${bottom}
</svg>`);
}

async function composeScene(item, scene, photoBuf, logoRound) {
  const blurred = await sharp(photoBuf)
    .rotate()
    .resize(W, H, { fit: "cover", position: "centre" })
    .modulate({ brightness: 0.72, saturation: 1.05 })
    .blur(18)
    .png()
    .toBuffer();

  const hero = await sharp(photoBuf)
    .rotate()
    .resize(SW * 2, 640, { fit: "cover", position: "centre" })
    .jpeg({ quality: 90 })
    .toBuffer();

  const meta = await sharp(photoBuf).rotate().metadata();
  const pw = meta.width || 800;
  const ph = meta.height || 800;
  const thumbs = [];
  for (let i = 0; i < 3; i++) {
    const left = Math.max(0, Math.min(Math.floor(pw * (0.08 + i * 0.18)), pw - 200));
    const top = Math.max(0, Math.min(40 + i * 48, ph - 200));
    const t = await sharp(photoBuf)
      .rotate()
      .extract({ left, top, width: Math.min(200, pw), height: Math.min(200, ph) })
      .resize(144, 144)
      .jpeg({ quality: 88 })
      .toBuffer()
      .catch(async () =>
        sharp(photoBuf).resize(144, 144, { fit: "cover" }).jpeg({ quality: 88 }).toBuffer(),
      );
    thumbs.push(t);
  }

  // Embed images as data URIs inside screen SVG
  const heroHref = `data:image/jpeg;base64,${hero.toString("base64")}`;
  const thumbHrefs = thumbs.map(
    (t) => `data:image/jpeg;base64,${t.toString("base64")}`,
  );
  const logoHref = `data:image/png;base64,${logoRound.toString("base64")}`;

  const screenSvg = Buffer.from(
    storeUiSvg(item, scene, heroHref, thumbHrefs, logoHref),
  );
  const screenPng = await sharp(screenSvg).png().toBuffer();
  const chrome = chromeSvg(item, scene);

  return sharp(blurred)
    .composite([
      { input: chrome, top: 0, left: 0 },
      { input: screenPng, top: SY, left: SX },
    ])
    .png()
    .toBuffer();
}

async function makeVideo(scenePaths, outMp4) {
  // Concat 4 scenes with short crossfade via filter_complex
  const inputs = [];
  for (const p of scenePaths) {
    inputs.push("-loop", "1", "-t", String(SCENE_SEC), "-i", p);
  }
  // Simple concat (no xfade — reliable on Win ffmpeg)
  const n = scenePaths.length;
  const filter = `${scenePaths.map((_, i) => `[${i}:v]`).join("")}concat=n=${n}:v=1:a=0,format=yuv420p,fps=30[v]`;
  await run("ffmpeg", [
    "-y",
    ...inputs,
    "-filter_complex",
    filter,
    "-map",
    "[v]",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-preset",
    "veryfast",
    "-crf",
    "20",
    "-movflags",
    "+faststart",
    outMp4,
  ]);
}

async function main() {
  console.log("OUT_DIR:", OUT_DIR);
  await forceClearDir(OUT_DIR);
  console.log("Cleared:", OUT_DIR);

  const written = [];
  const tmp = path.join(OUT_DIR, ".tmp");
  await mkdir(tmp, { recursive: true });

  for (const item of KIT) {
    console.log(`\n=== ${item.short} ===`);
    const photoBuf = await fetchBuffer(item.photo);
    const logoBuf = await readFile(item.logo);
    const logoRound = await roundLogo(logoBuf, 156);

    const scenePaths = [];
    for (let scene = 0; scene < 4; scene++) {
      const buf = await composeScene(item, scene, photoBuf, logoRound);
      const p = path.join(tmp, `${item.stem}-scene-${scene}.png`);
      await writeFile(p, buf);
      scenePaths.push(p);
      console.log(`  scene ${scene + 1}/4`);
    }

    // Foto = scene 1 (storefront reveal) — mid browsing
    const stillPath = path.join(OUT_DIR, `${item.stem}-foto-1080x1920.png`);
    await writeFile(stillPath, await readFile(scenePaths[1]));
    written.push(stillPath);
    console.log("foto:", stillPath);

    const videoPath = path.join(OUT_DIR, `${item.stem}-reel-1080x1920.mp4`);
    await makeVideo(scenePaths, videoPath);
    written.push(videoPath);
    console.log("reel:", videoPath);
  }

  await rm(tmp, { recursive: true, force: true });

  console.log("\nDone. Files:");
  for (const f of written.sort()) console.log(" -", path.basename(f));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
