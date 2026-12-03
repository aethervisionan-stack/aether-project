# TestLineQi ad generator

Isolated from the Next.js app. Nothing here is imported by `app/` or `src/`. Output and `node_modules` stay out of git.

Needs a dev server on port 3010 (`npm run dev` in the repo) or the live site. Do not start a second `next dev` in this worktree if 3010 is already running.

From the repo root:

```
npm install --prefix scripts/ad-generator
npx --prefix scripts/ad-generator playwright install chromium
npx tsx scripts/ad-generator/generate-voice.ts
npx tsx scripts/ad-generator/render-ad.ts
```

`generate-voice.ts` reads `voiceover.txt`. It prefers the Edge neural voice already used by `scripts/generate-tiktok-archetype-videos.py`: `pt-BR-ThalitaMultilingualNeural` via `python -m edge_tts` (no API key). If that fails and `ELEVENLABS_API_KEY` is set, it uses `eleven_multilingual_v2` (stability 0.35, similarity_boost 0.80, style 0.45, language `pt`). Optional `ELEVENLABS_VOICE_ID`. If that is missing too and `OPENAI_API_KEY` is set, it uses `gpt-4o-mini-tts`, then `tts-1-hd`. Keys are not printed.

`render-ad.ts` opens Playwright Chromium (not the installed Chrome) at 390×844, device scale 3, on `https://linetestqi.company/?lang=pt`. Override with `AD_BASE_URL`. FFmpeg writes `scripts/ad-generator/output/testlineqi-ad-br-v2.mp4` (1080×1920, 30 fps, H.264 + AAC). The picture is trimmed to the voice duration, with no frozen tail. Captions are 3–5 words, centered in the TikTok/Reels safe area.

`ffmpeg` must be on `PATH`.
