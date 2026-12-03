/**
 * TestLineQi ad voiceover. Not imported by the Next.js app.
 *
 * Prefers the repo's existing Edge neural voice (pt-BR Thalita), then
 * ElevenLabs and OpenAI when those keys are already set.
 * Run from the repo root: npx tsx scripts/ad-generator/generate-voice.ts
 */
import { execFile } from "node:child_process";
import { config as loadEnv } from "dotenv";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);

const dir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(dir, "../..");
const voiceoverPath = path.join(dir, "voiceover.txt");
const outputDir = path.join(dir, "output");
const outputPath = path.join(outputDir, "voiceover.mp3");
const subtitlePath = path.join(outputDir, "voiceover.vtt");

/** Same neural voice the TikTok generator uses for a lighter PT-BR read. */
const EDGE_VOICE = "pt-BR-ThalitaMultilingualNeural";
const EDGE_RATE = "-8%";
const EDGE_PITCH = "+0Hz";

const ELEVEN_MODEL = "eleven_multilingual_v2";
const ELEVEN_SETTINGS = {
  stability: 0.35,
  similarity_boost: 0.8,
  style: 0.45,
} as const;

loadEnv({ path: path.join(repoRoot, ".env") });
loadEnv({ path: path.join(repoRoot, ".env.local") });

function redact(message: string): string {
  return message
    .replace(/sk-[A-Za-z0-9_-]+/g, "sk-…")
    .replace(/xi-[A-Za-z0-9_-]+/g, "xi-…")
    .slice(0, 240);
}

async function errorDetail(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const body = JSON.parse(text) as {
      detail?: { message?: string; status?: string } | string;
      error?: { message?: string };
    };
    if (typeof body.detail === "string") return redact(body.detail);
    if (body.detail && typeof body.detail === "object") {
      return redact(body.detail.message || body.detail.status || "request failed");
    }
    if (body.error?.message) return redact(body.error.message);
  } catch {
    // Not JSON.
  }
  return redact(text || res.statusText);
}

type ElevenVoice = {
  voice_id: string;
  name: string;
  labels?: Record<string, string>;
};

function voiceScore(voice: ElevenVoice): number {
  const blob = `${voice.name} ${Object.values(voice.labels ?? {}).join(" ")}`.toLowerCase();
  let score = 0;
  if (blob.includes("brazil") || blob.includes("brasil")) score += 5;
  if (blob.includes("pt-br") || blob.includes("pt_br")) score += 4;
  if (blob.includes("portuguese") || blob.includes("portugu")) score += 3;
  return score;
}

async function pickElevenVoice(apiKey: string): Promise<string> {
  const chosen = process.env.ELEVENLABS_VOICE_ID?.trim();
  if (chosen) return chosen;
  const res = await fetch("https://api.elevenlabs.io/v1/voices", {
    headers: { "xi-api-key": apiKey },
  });
  if (!res.ok) {
    throw new Error(`ElevenLabs voices HTTP ${res.status}: ${await errorDetail(res)}`);
  }
  const body = (await res.json()) as { voices?: ElevenVoice[] };
  const ranked = (body.voices ?? [])
    .map((voice) => ({ voice, score: voiceScore(voice) }))
    .sort((a, b) => b.score - a.score);
  const best = ranked.find((item) => item.score > 0)?.voice ?? ranked[0]?.voice;
  if (!best) throw new Error("ElevenLabs returned no voices.");
  console.log(`ElevenLabs voice: ${best.name}`);
  return best.voice_id;
}

async function elevenLabs(text: string, apiKey: string): Promise<Buffer> {
  const voiceId = await pickElevenVoice(apiKey);
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: ELEVEN_MODEL,
        language_code: "pt",
        voice_settings: ELEVEN_SETTINGS,
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`ElevenLabs TTS HTTP ${res.status}: ${await errorDetail(res)}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function openAiSpeech(
  text: string,
  apiKey: string,
  model: "gpt-4o-mini-tts" | "tts-1-hd",
): Promise<Buffer> {
  const payload: Record<string, string> = {
    model,
    voice: "nova",
    input: text,
    response_format: "mp3",
  };
  if (model === "gpt-4o-mini-tts") {
    payload.instructions =
      "Fale em português do Brasil, tom natural de conversa, ritmo de anúncio curto de cerca de 27 segundos, sem exagerar e sem sotaque de Portugal.";
  }
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`OpenAI ${model} HTTP ${res.status}: ${await errorDetail(res)}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function edgeNeural(): Promise<void> {
  await mkdir(outputDir, { recursive: true });
  await execFileAsync(
    "python",
    [
      "-m",
      "edge_tts",
      "--voice",
      EDGE_VOICE,
      "--rate",
      process.env.EDGE_TTS_RATE?.trim() || EDGE_RATE,
      "--pitch",
      process.env.EDGE_TTS_PITCH?.trim() || EDGE_PITCH,
      "--file",
      voiceoverPath,
      "--write-media",
      outputPath,
      "--write-subtitles",
      subtitlePath,
      "--no-progress",
    ],
    { cwd: repoRoot, timeout: 90_000 },
  );
  const info = await stat(outputPath);
  if (info.size < 1000) {
    throw new Error("edge-tts wrote an empty audio file.");
  }
}

async function openAi(text: string, apiKey: string): Promise<Buffer> {
  try {
    return await openAiSpeech(text, apiKey, "gpt-4o-mini-tts");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`gpt-4o-mini-tts failed (${message}). Trying tts-1-hd.`);
    return openAiSpeech(text, apiKey, "tts-1-hd");
  }
}

async function main() {
  const text = (await readFile(voiceoverPath, "utf8")).trim();
  if (!text) throw new Error(`Empty script: ${voiceoverPath}`);
  if (/R\$|\bum real\b|gratuit|\bpago\b|\bpix\b|preço|preco/i.test(text)) {
    throw new Error("Voiceover includes a forbidden price or payment word.");
  }

  const elevenKey = process.env.ELEVENLABS_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  try {
    await edgeNeural();
    console.log(
      `Voice source: edge-tts ${EDGE_VOICE} rate ${process.env.EDGE_TTS_RATE?.trim() || EDGE_RATE}`,
    );
    const info = await stat(outputPath);
    console.log(`Wrote ${outputPath} (${info.size} bytes)`);
    return;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`edge-tts failed (${message}).`);
  }

  let audio: Buffer | null = null;
  if (elevenKey) {
    try {
      audio = await elevenLabs(text, elevenKey);
      console.log("Voice source: ElevenLabs eleven_multilingual_v2");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`ElevenLabs failed (${message}).`);
    }
  }
  if (!audio && openAiKey) {
    audio = await openAi(text, openAiKey);
    console.log("Voice source: OpenAI TTS");
  }
  if (!audio) {
    throw new Error(
      "Voice generation failed. edge-tts is the configured PT-BR voice. ElevenLabs and OpenAI run only when ELEVENLABS_API_KEY or OPENAI_API_KEY is already set.",
    );
  }

  await mkdir(outputDir, { recursive: true });
  await writeFile(outputPath, audio);
  console.log(`Wrote ${outputPath} (${audio.length} bytes)`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
