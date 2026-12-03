/**
 * Record the TestLineQi mobile flow and mux the PT voiceover.
 * Not imported by the Next.js app. Uses Playwright's Chromium, not Chrome.
 *
 * Run from the repo root, after generate-voice.ts:
 *   npx tsx scripts/ad-generator/render-ad.ts
 */
import { execFile } from "node:child_process";
import { Resolver } from "node:dns/promises";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const dir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(dir, "output");
const voicePath = path.join(outputDir, "voiceover.mp3");
const finalPath = path.join(outputDir, "testlineqi-ad-br.mp4");
const require = createRequire(import.meta.url);

const CAPTIONS: { start: number; end: number; text: string }[] = [
  { start: 0, end: 3, text: "Você se acha rápido de raciocínio?" },
  { start: 3, end: 9, text: "Matriz no estilo Raven" },
  { start: 9, end: 16, text: "Memória, espaço e lógica verbal" },
  { start: 16, end: 23, text: "Sem assinatura. Pix de R$ 1" },
  { start: 23, end: 40, text: "Saiba mais" },
];

type Locator = {
  click: (opts?: { timeout?: number }) => Promise<void>;
  count: () => Promise<number>;
  first: () => Locator;
  scrollIntoViewIfNeeded: () => Promise<void>;
};

type Page = {
  goto: (
    url: string,
    opts?: { waitUntil?: "load" | "domcontentloaded" | "networkidle"; timeout?: number },
  ) => Promise<unknown>;
  locator: (selector: string) => Locator;
  getByRole: (
    role: "button",
    opts: { name: string },
  ) => Locator;
  evaluate: (
    fn: (...args: never[]) => unknown,
    arg?: unknown,
  ) => Promise<unknown>;
  mouse: { wheel: (deltaX: number, deltaY: number) => Promise<void> };
  waitForTimeout: (ms: number) => Promise<void>;
  video: () => { path: () => Promise<string> } | null;
};

type BrowserContext = {
  addInitScript: (fn: string | (() => void)) => Promise<void>;
  newPage: () => Promise<Page>;
  close: () => Promise<void>;
};

type Browser = {
  newContext: (opts: Record<string, unknown>) => Promise<BrowserContext>;
  close: () => Promise<void>;
};

async function publicAddress(hostname: string): Promise<string | null> {
  const resolver = new Resolver();
  resolver.setServers(["1.1.1.1", "8.8.8.8"]);
  try {
    const ips = await resolver.resolve4(hostname);
    return ips[0] ?? null;
  } catch {
    return null;
  }
}

function loadChromium(): {
  launch: (opts: { headless: boolean; args?: string[] }) => Promise<Browser>;
} {
  let mod: {
    chromium?: { launch: (opts: { headless: boolean; args?: string[] }) => Promise<Browser> };
    default?: {
      chromium?: { launch: (opts: { headless: boolean; args?: string[] }) => Promise<Browser> };
    };
  };
  try {
    mod = require("playwright") as typeof mod;
  } catch {
    throw new Error(
      "Playwright is not installed. From the repo root: npm install --prefix scripts/ad-generator && npx --prefix scripts/ad-generator playwright install chromium",
    );
  }
  const chromium = mod.chromium ?? mod.default?.chromium;
  if (!chromium) {
    throw new Error("Playwright loaded without a chromium export.");
  }
  return chromium;
}

async function probe(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "GET", redirect: "manual" });
    return res.status < 500;
  } catch {
    return false;
  }
}

async function resolveTarget(): Promise<string> {
  const fromEnv = process.env.AD_BASE_URL?.trim();
  if (fromEnv) return fromEnv;
  const local = "http://127.0.0.1:3010/teste-qi?lang=pt";
  if (await probe(local)) return local;
  return "https://linetestqi.company/?lang=pt";
}

async function waitForText(page: Page, text: string, timeoutMs: number) {
  const start = Date.now();
  const locator = page.locator(`text=${text}`).first();
  while (Date.now() - start < timeoutMs) {
    if ((await locator.count()) > 0) {
      try {
        await locator.scrollIntoViewIfNeeded();
        return;
      } catch {
        // The screen is still swapping. Try again.
      }
    }
    await page.waitForTimeout(200);
  }
  throw new Error(`Timed out waiting for “${text}”.`);
}

async function scrollBy(page: Page, pixels: number, ms: number) {
  const steps = 24;
  const dy = pixels / steps;
  const pause = Math.max(16, Math.round(ms / steps));
  for (let i = 0; i < steps; i += 1) {
    const t = (i + 1) / steps;
    const eased = 1 - (1 - t) ** 3;
    const prev = 1 - (1 - i / steps) ** 3;
    await page.mouse.wheel(0, pixels * (eased - prev) || dy);
    await page.waitForTimeout(pause);
  }
}

async function record(url: string): Promise<string> {
  const chromium = loadChromium();
  const host = new URL(url).hostname;
  const args: string[] = [];
  if (host === "linetestqi.company" || host === "www.linetestqi.company") {
    const ip = await publicAddress(host);
    if (ip) {
      args.push(
        `--host-resolver-rules=MAP linetestqi.company ${ip}, MAP www.linetestqi.company ${ip}`,
      );
    }
  }
  const browser = await chromium.launch({ headless: true, args });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: "pt-BR",
    recordVideo: {
      dir: outputDir,
      size: { width: 390, height: 844 },
    },
  });
  await context.addInitScript(`(() => {
    const drop = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith("professional-iq-test")) drop.push(key);
    }
    for (const key of drop) localStorage.removeItem(key);
  })();`);
  const page = await context.newPage();
  const video = page.video();
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 45_000 });
    await page.locator("text=Descubra como você pensa").first().scrollIntoViewIfNeeded();
    const lang = String(await page.evaluate(() => document.documentElement.lang));
    if (lang !== "pt-BR") {
      throw new Error(`Expected pt-BR after ?lang=pt, got ${lang || "(empty)"}`);
    }
    await page.waitForTimeout(2500);
    await scrollBy(page, 900, 4500);
    await page.waitForTimeout(800);
    await page.locator('#iq-mode-cards button:has-text("Figuras Geométricas")').click({
      timeout: 15_000,
    });
    await waitForText(page, "Mini-exemplo", 12_000);
    await page.waitForTimeout(600);
    for (const label of ["A", "B", "C", "D", "E", "F", "G", "H"]) {
      const ready = await page.locator("text=Correto — pode iniciar").count();
      if (ready > 0) break;
      const option = page.locator(`[aria-label="Opção ${label}"]`);
      if ((await option.count()) === 0) break;
      await option.first().click({ timeout: 5_000 });
      await page.waitForTimeout(280);
    }
    await page.waitForTimeout(1800);
    const startOfficial = page.getByRole("button", { name: "Iniciar Avaliação Oficial" });
    await startOfficial.click({ timeout: 10_000 });
    const started = Date.now();
    while (Date.now() - started < 12_000) {
      if ((await startOfficial.count()) === 0) break;
      await page.waitForTimeout(200);
    }
    if ((await startOfficial.count()) > 0) {
      throw new Error("Official test did not start. The tutorial answer may be wrong.");
    }
    await page.waitForTimeout(7000);
  } catch (error) {
    await context.close();
    await browser.close();
    throw error;
  }
  await context.close();
  if (!video) {
    await browser.close();
    throw new Error("Playwright did not attach a video to the page.");
  }
  const recorded = await video.path();
  await browser.close();
  return recorded;
}

async function durationSeconds(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  const seconds = Number(stdout.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error(`Could not read duration of ${filePath}`);
  }
  return seconds;
}

async function mux(videoPath: string, audioPath: string) {
  const captionDir = path.join(outputDir, "captions");
  await mkdir(captionDir, { recursive: true });
  await copyFile("C:/Windows/Fonts/arialbd.ttf", path.join(outputDir, "arialbd.ttf"));
  const draws: string[] = [];
  for (let i = 0; i < CAPTIONS.length; i += 1) {
    const cue = CAPTIONS[i];
    const textFile = path.join("captions", `cue-${i}.txt`);
    await writeFile(path.join(outputDir, textFile), cue.text, "utf8");
    draws.push(
      `drawtext=fontfile=arialbd.ttf:textfile=${textFile.replace(/\\/g, "/")}:fontsize=46:fontcolor=white:borderw=4:bordercolor=black@0.85:x=(w-text_w)/2:y=h*0.82:enable='between(t,${cue.start},${cue.end})'`,
    );
  }
  const audioSeconds = await durationSeconds(audioPath);
  const videoSeconds = await durationSeconds(videoPath);
  const pad = Math.max(0, audioSeconds - videoSeconds + 0.4);
  const filter = [
    `scale=1080:1920:force_original_aspect_ratio=increase`,
    `crop=1080:1920`,
    `fps=30`,
    ...draws,
    `tpad=stop_mode=clone:stop_duration=${pad.toFixed(2)}`,
    `format=yuv420p`,
  ].join(",");
  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-i",
      videoPath,
      "-i",
      audioPath,
      "-filter:v",
      filter,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-r",
      "30",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-shortest",
      "-movflags",
      "+faststart",
      finalPath,
    ],
    { cwd: outputDir, maxBuffer: 16 * 1024 * 1024 },
  );
}

async function main() {
  try {
    await execFileAsync("ffmpeg", ["-version"]);
  } catch {
    throw new Error("ffmpeg is not on PATH. Install it, then rerun render-ad.ts.");
  }
  const { access } = await import("node:fs/promises");
  try {
    await access(voicePath);
  } catch {
    throw new Error(
      `Missing ${voicePath}. Run generate-voice.ts first.`,
    );
  }
  await mkdir(outputDir, { recursive: true });
  const target = await resolveTarget();
  console.log(`Recording ${target}`);
  const webm = await record(target);
  console.log(`Recorded ${webm}`);
  await mux(webm, voicePath);
  console.log(`Wrote ${finalPath}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
