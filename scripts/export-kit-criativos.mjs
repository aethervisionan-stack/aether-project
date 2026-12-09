/**
 * FORCE-clear Desktop\escri mystore and export 6 Reels + 6 fotos HD.
 * Usage: node scripts/export-kit-criativos.mjs
 */
import { spawn } from "node:child_process";
import {
  mkdir,
  readdir,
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
    scenes: [
      "Smash, bacon e milkshake em HD",
      "Brava Smash Burger — delivery próprio",
      "0% por pedido · Pix direto · Uber ou sua equipe",
      "Link da bio · mynewstore.com.br",
    ],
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
    scenes: [
      "Calabresa, margherita e quatro queijos",
      "Bella Massa Forneria — vitrine HD",
      "Cardápio próprio · 0% comissão · Pix",
      "Link da bio · mynewstore.com.br",
    ],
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
    scenes: [
      "Nigiri, hot roll e sashimi em 4K",
      "Kuro Sushi House — oriental HD",
      "Sem taxa por pedido · Pix · entrega",
      "Link da bio · mynewstore.com.br",
    ],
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
    scenes: [
      "Copo Ninho & Morango e bowls tropicais",
      "Roxo Nativo Açaí — loja digital",
      "Fotos 4K · Pix · 0% por pedido",
      "Link da bio · mynewstore.com.br",
    ],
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
    scenes: [
      "Corte, cor e estética com vitrine HD",
      "Atelier Lumière Beleza — agenda digital",
      "Sem taxa por serviço · WhatsApp · Pix",
      "Link da bio · mynewstore.com.br",
    ],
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
    scenes: [
      "Manicure, gel e nail art em catálogo",
      "Vibe Nails Studio — vitrine digital",
      "Catálogo 4K · WhatsApp · 0% taxa",
      "Link da bio · mynewstore.com.br",
    ],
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
const TOTAL_SEC = SCENE_SEC * 4;

function escDraw(text) {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/%/g, " por cento")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\u2019")
    .replace(/·/g, "-")
    .replace(/\n/g, " ")
    .replace(/[\[\]]/g, "");
}

async function forceClearDir(dir) {
  await mkdir(dir, { recursive: true });
  const entries = await readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    await rm(full, { recursive: true, force: true });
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

async function composeStill(item, photoBuf, logoBuf) {
  const base = sharp(photoBuf)
    .rotate()
    .resize(W, H, { fit: "cover", position: "centre" })
    .modulate({ brightness: 0.92, saturation: 1.08 });

  const overlaySvg = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000" stop-opacity="0.45"/>
      <stop offset="35%" stop-color="#000" stop-opacity="0.12"/>
      <stop offset="62%" stop-color="#000" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#08080A" stop-opacity="0.94"/>
    </linearGradient>
    <radialGradient id="v" cx="50%" cy="42%" r="72%">
      <stop offset="0%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0.55"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <rect width="100%" height="100%" fill="url(#v)"/>
  <rect x="64" y="72" rx="28" ry="28" width="420" height="56" fill="rgba(255,255,255,0.14)"/>
  <text x="92" y="108" fill="#FAFAFA" font-size="26" font-family="Segoe UI, Arial, sans-serif" font-weight="600">MyNewStore · Prévia HD</text>
  <circle cx="${W - 64 - 84}" cy="${64 + 84}" r="84" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="6"/>
  <text x="64" y="${H - 520}" fill="${item.secondary}" font-size="22" font-family="Segoe UI, Arial, sans-serif" font-weight="700">CENA 2 / 4</text>
  <text x="64" y="${H - 430}" fill="#FAFAFA" font-size="58" font-family="Georgia, Times New Roman, serif" font-weight="700">${escapeXml(item.store)}</text>
  <text x="64" y="${H - 350}" fill="rgba(250,250,250,0.88)" font-size="34" font-family="Segoe UI, Arial, sans-serif" font-weight="500">${escapeXml(item.scenes[1])}</text>
  <rect x="64" y="${H - 250}" rx="36" ry="36" width="420" height="72" fill="${item.color}"/>
  <text x="100" y="${H - 203}" fill="#FFFFFF" font-size="32" font-family="Segoe UI, Arial, sans-serif" font-weight="700">mynewstore.com.br</text>
  <text x="64" y="${H - 140}" fill="rgba(255,255,255,0.7)" font-size="24" font-family="Segoe UI, Arial, sans-serif">CTA · link da bio</text>
</svg>`);

  const logoPng = await sharp(logoBuf)
    .resize(168, 168, { fit: "cover" })
    .png()
    .toBuffer();

  // circular mask for logo
  const circle = Buffer.from(
    `<svg width="168" height="168"><circle cx="84" cy="84" r="84" fill="#fff"/></svg>`,
  );
  const logoRound = await sharp(logoPng)
    .composite([{ input: circle, blend: "dest-in" }])
    .png()
    .toBuffer();

  return base
    .composite([
      { input: overlaySvg, top: 0, left: 0 },
      { input: logoRound, top: 64, left: W - 64 - 168 },
    ])
    .png()
    .toBuffer();
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function makeVideo(item, stillPath, _motionPath, outMp4) {
  // Ken Burns on cinematic still + timed scene/CTA titles (4 scenes)
  const frames = Math.round(TOTAL_SEC * 30);
  const vf = [
    `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1`,
    `zoompan=z='min(1.08+on*0.00035,1.18)':x='iw/2-(iw/zoom/2)+50*sin(on/40)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=30`,
    `drawtext=text='${escDraw("CENA 1 · " + item.hook)}':fontsize=40:fontcolor=white:x=64:y=h-280:enable='between(t,0,${SCENE_SEC})':shadowcolor=black@0.65:shadowx=2:shadowy=2`,
    `drawtext=text='${escDraw("CENA 2 · " + item.store)}':fontsize=40:fontcolor=white:x=64:y=h-280:enable='between(t,${SCENE_SEC},${SCENE_SEC * 2})':shadowcolor=black@0.65:shadowx=2:shadowy=2`,
    `drawtext=text='${escDraw("CENA 3 · " + item.scenes[2])}':fontsize=34:fontcolor=white:x=64:y=h-280:enable='between(t,${SCENE_SEC * 2},${SCENE_SEC * 3})':shadowcolor=black@0.65:shadowx=2:shadowy=2`,
    `drawtext=text='${escDraw("CTA · Link da bio · mynewstore.com.br")}':fontsize=38:fontcolor=white:x=64:y=h-280:enable='gte(t,${SCENE_SEC * 3})':shadowcolor=black@0.65:shadowx=2:shadowy=2`,
    "format=yuv420p",
  ].join(",");

  await run("ffmpeg", [
    "-y",
    "-loop",
    "1",
    "-i",
    stillPath,
    "-vf",
    vf,
    "-t",
    String(TOTAL_SEC),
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
  if (!OUT_DIR || OUT_DIR.endsWith(path.join("Desktop", "escri mystore")) === false) {
    // still ok if USERPROFILE set
  }
  console.log("OUT_DIR:", OUT_DIR);
  await forceClearDir(OUT_DIR);
  console.log("Cleared:", OUT_DIR);

  const { readFile } = await import("node:fs/promises");
  const written = [];

  for (const item of KIT) {
    console.log(`\n=== ${item.short} ===`);
    const photoBuf = await fetchBuffer(item.photo);
    const logoBuf = await readFile(item.logo);
    const stillBuf = await composeStill(item, photoBuf, logoBuf);
    const stillPath = path.join(OUT_DIR, `${item.stem}-foto-1080x1920.png`);
    await writeFile(stillPath, stillBuf);
    written.push(stillPath);
    console.log("foto:", stillPath);

    const videoPath = path.join(OUT_DIR, `${item.stem}-reel-1080x1920.mp4`);
    await makeVideo(item, stillPath, null, videoPath);
    written.push(videoPath);
    console.log("reel:", videoPath);
  }

  console.log("\nDone. Files:");
  for (const f of written.sort()) console.log(" -", path.basename(f));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
