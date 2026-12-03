/**
 * Record the TestLineQi mobile flow and mux the PT voiceover.
 * Not imported by the Next.js app. Uses Playwright's Chromium, not Chrome.
 *
 * Run from the repo root, after generate-voice.ts:
 *   npx tsx scripts/ad-generator/render-ad.ts
 */
import { execFile } from "node:child_process";
import { Resolver } from "node:dns/promises";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const dir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(dir, "output");
const voicePath = path.join(outputDir, "voiceover.mp3");
const subtitlePath = path.join(outputDir, "voiceover.vtt");
const finalPath = path.join(outputDir, "testlineqi-ad-br-v2.mp4");
const require = createRequire(import.meta.url);

type Cue = { start: number; end: number; text: string };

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

async function record(url: string, contentSeconds: number): Promise<{ webm: string; leadIn: number }> {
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
  let leadIn = 0;
  try {
    const openedAt = Date.now();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await waitForText(page, "Descubra como você pensa", 20_000);
    leadIn = (Date.now() - openedAt) / 1000;
    const lang = String(await page.evaluate(() => document.documentElement.lang));
    if (lang !== "pt-BR") {
      throw new Error(`Expected pt-BR after ?lang=pt, got ${lang || "(empty)"}`);
    }
    const heroSeen = Date.now();
    await scrollBy(page, 220, 1400);
    await page.locator('#iq-mode-cards button:has-text("Figuras Geométricas")').click({
      timeout: 12_000,
    });
    await waitForText(page, "Mini-exemplo", 12_000);
    for (const label of ["A", "B", "C", "D", "E", "F", "G", "H"]) {
      if ((await page.locator("text=Correto — pode iniciar").count()) > 0) break;
      const option = page.locator(`[aria-label="Opção ${label}"]`);
      if ((await option.count()) === 0) break;
      await option.first().click({ timeout: 4_000 });
      await page.waitForTimeout(90);
    }
    const startOfficial = page.getByRole("button", { name: "Iniciar Avaliação Oficial" });
    await startOfficial.click({ timeout: 10_000 });
    const started = Date.now();
    while (Date.now() - started < 8_000 && (await startOfficial.count()) > 0) {
      await page.waitForTimeout(80);
    }
    if ((await startOfficial.count()) > 0) {
      throw new Error("Official test did not start. The tutorial answer may be wrong.");
    }
    while ((Date.now() - heroSeen) / 1000 < contentSeconds) {
      const finishing = page.getByRole("button", { name: "Ver resultados" });
      if ((await finishing.count()) > 0) {
        await scrollBy(page, 140, 450);
        continue;
      }
      const option = page.locator('[aria-label^="Opção"]').first();
      if ((await option.count()) > 0) {
        try {
          await option.click({ timeout: 1_500 });
        } catch {
          await page.waitForTimeout(120);
        }
      }
      const next = page.getByRole("button", { name: "Próxima" });
      if ((await next.count()) > 0) {
        try {
          await next.click({ timeout: 1_500 });
        } catch {
          await scrollBy(page, 80, 300);
        }
      } else {
        await scrollBy(page, 100, 350);
      }
      await page.waitForTimeout(180);
    }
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
  return { webm: recorded, leadIn };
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

function clockToSeconds(value: string): number {
  const parts = value.trim().split(":");
  const seconds = Number((parts.pop() ?? "0").replace(",", "."));
  const minutes = Number(parts.pop() ?? 0);
  const hours = Number(parts.pop() ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

function captionCues(raw: string): Cue[] {
  const words: { word: string; start: number; end: number }[] = [];
  for (const block of raw.replace(/\r/g, "").split(/\n\n+/)) {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    const timeIndex = lines.findIndex((line) => line.includes("-->"));
    if (timeIndex < 0) continue;
    const [from, to] = lines[timeIndex].split("-->");
    const text = lines
      .slice(timeIndex + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    const pieces = text.split(/\s+/).filter(Boolean);
    if (pieces.length === 0 || !from || !to) continue;
    const start = clockToSeconds(from);
    const end = clockToSeconds(to);
    const span = Math.max(0.08, end - start);
    pieces.forEach((word, index) => {
      words.push({
        word,
        start: start + (span * index) / pieces.length,
        end: start + (span * (index + 1)) / pieces.length,
      });
    });
  }
  const cues: Cue[] = [];
  let index = 0;
  while (index < words.length) {
    const remain = words.length - index;
    let size = remain <= 5 ? remain : remain === 6 ? 3 : 4;
    const window = words.slice(index, index + size);
    let cut = window.length;
    for (let mark = 2; mark < window.length - 1; mark += 1) {
      if (/[.?!]$/.test(window[mark].word) && window.length - mark >= 3) {
        cut = mark + 1;
        break;
      }
    }
    const group = window.slice(0, cut);
    if (group.length < 3 && cues.length > 0) {
      const previous = cues[cues.length - 1];
      const previousWords = previous.text.split(/\s+/).length;
      if (previousWords + group.length <= 5) {
        previous.end = group[group.length - 1].end;
        previous.text = `${previous.text} ${group.map((item) => item.word).join(" ")}`;
        index += group.length;
        continue;
      }
    }
    cues.push({
      start: group[0].start,
      end: group[group.length - 1].end,
      text: group.map((item) => item.word).join(" "),
    });
    index += group.length;
  }
  for (const cue of cues) {
    const count = cue.text.split(/\s+/).length;
    if (count < 3 || count > 5) {
      throw new Error(`Caption must be 3–5 words: “${cue.text}”`);
    }
    if (/R\$|\bum real\b|gratuit|\bpago\b|\bpix\b/i.test(cue.text)) {
      throw new Error(`Caption includes a forbidden word: “${cue.text}”`);
    }
  }
  return cues;
}

async function mux(videoPath: string, audioPath: string, leadIn: number) {
  const captionDir = path.join(outputDir, "captions");
  await mkdir(captionDir, { recursive: true });
  await copyFile("C:/Windows/Fonts/arialbd.ttf", path.join(outputDir, "arialbd.ttf"));
  const audioSeconds = await durationSeconds(audioPath);
  const videoSeconds = await durationSeconds(videoPath);
  const usable = videoSeconds - leadIn;
  if (usable < audioSeconds - 0.05) {
    throw new Error(
      `Screen recording is ${usable.toFixed(2)}s after the hero, shorter than the ${audioSeconds.toFixed(2)}s voice. Refusing to freeze the last frame.`,
    );
  }
  const cues = captionCues(await readFile(subtitlePath, "utf8"));
  const draws: string[] = [];
  for (let i = 0; i < cues.length; i += 1) {
    const cue = cues[i];
    const textFile = path.join("captions", `cue-${i}.txt`);
    await writeFile(path.join(outputDir, textFile), cue.text, "utf8");
    const end = Math.min(cue.end, audioSeconds);
    if (end <= cue.start) continue;
    draws.push(
      [
        "drawtext=fontfile=arialbd.ttf",
        `textfile=${textFile.replace(/\\/g, "/")}`,
        "fontsize=42",
        "fontcolor=white",
        "box=1",
        "boxcolor=black@0.55",
        "boxborderw=16",
        "x=(w-text_w)/2-56",
        "y=(h*0.44-text_h/2)",
        `enable='between(t,${cue.start.toFixed(3)},${end.toFixed(3)})'`,
      ].join(":"),
    );
  }
  const duration = audioSeconds.toFixed(3);
  const filter = [
    `trim=start=${leadIn.toFixed(3)}:duration=${duration}`,
    "setpts=PTS-STARTPTS",
    "scale=1080:1920:force_original_aspect_ratio=increase",
    "crop=1080:1920",
    "fps=30",
    ...draws,
    "format=yuv420p",
  ].join(",");
  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-i",
      videoPath,
      "-i",
      audioPath,
      "-filter_complex",
      `[0:v]${filter}[v];[1:a]atrim=duration=${duration},asetpts=PTS-STARTPTS[a]`,
      "-map",
      "[v]",
      "-map",
      "[a]",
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
      "-t",
      duration,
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
    await access(subtitlePath);
  } catch {
    throw new Error(`Missing ${voicePath} or ${subtitlePath}. Run generate-voice.ts first.`);
  }
  await mkdir(outputDir, { recursive: true });
  const audioSeconds = await durationSeconds(voicePath);
  const target = process.env.AD_BASE_URL?.trim() || "https://linetestqi.company/?lang=pt";
  console.log(`Recording ${target} for ${audioSeconds.toFixed(2)}s of voice`);
  const recorded = await record(target, audioSeconds + 1.2);
  console.log(`Recorded ${recorded.webm} (hero at ${recorded.leadIn.toFixed(2)}s)`);
  await mux(recorded.webm, voicePath, recorded.leadIn);
  console.log(`Wrote ${finalPath}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
