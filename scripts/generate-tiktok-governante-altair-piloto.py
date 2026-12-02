#!/usr/bin/env python3
"""
Piloto único — O Governante com gancho narrado pela voz Altair (Cursor TTS).

Layout = positivos aprovados: carta + música, Cormorant no topo,
forças → revelação do nome → CTA quiz. Só o punch/gancho tem VO Altair.

Uso:
  python scripts/generate-tiktok-governante-altair-piloto.py
  python scripts/generate-tiktok-governante-altair-piloto.py --serve 3011
"""
from __future__ import annotations

import argparse
import http.server
import importlib.util
import socketserver
import subprocess
import sys
import threading
import webbrowser
from functools import partial
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent

_POS5 = SCRIPT_DIR / "generate-tiktok-positivos-5.py"
_spec = importlib.util.spec_from_file_location("positivos5", _POS5)
if _spec is None or _spec.loader is None:
    raise SystemExit(f"Não carreguei {_POS5}")
p5 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(p5)

_ALT = SCRIPT_DIR / "cursor_altair_tts.py"
_aspec = importlib.util.spec_from_file_location("cursor_altair_tts", _ALT)
if _aspec is None or _aspec.loader is None:
    raise SystemExit(f"Não carreguei {_ALT}")
altair = importlib.util.module_from_spec(_aspec)
_aspec.loader.exec_module(altair)

pipe = p5.pipe

HOOK = "Bagunça sem comando? Você assume o leme."
LINES = (
    "Bagunça sem comando? Você assume o leme.",
    "Organiza as prioridades.",
    "Coloca ordem.",
)
REVEAL = "Isso é o arquétipo do Governante."
CARD = "governante.jpg"
OUT_DIR = Path(
    r"C:\Users\Next\Desktop\projeto quiz medieval\editado\piloto"
)
OUT_COPY_DIR = Path(
    r"C:\Users\Next\Desktop\projeto quiz medieval\editado\videos-36-positivos-12dias\Dia12-Governante"
)
TEMP_ROOT = Path(r"D:\tiktok-temp\governante-altair-piloto")
DURATION = 14.0
VOICE_VOLUME = 1.05
MUSIC_VOLUME = 0.10
FADE_OUT_SEC = 1.4


def write_ass_synced(
    path: Path,
    *,
    punch: str,
    lines: tuple[str, ...],
    reveal: str,
    cta: str,
    duration: float,
    punch_end: float,
    text_rgb: tuple[int, int, int],
    accent_rgb: tuple[int, int, int],
    font: str,
) -> None:
    """Same positivos layout; punch window synced to Altair VO length."""
    stroke = pipe.rgb_to_ass((10, 8, 6), alpha=0)
    shadow = pipe.rgb_to_ass((0, 0, 0), alpha=0x60)
    hook_fill = pipe.lighten_for_text(text_rgb, min_v=0.93)
    reveal_fill = pipe.lighten_for_text(accent_rgb, min_v=0.94)
    if pipe.contrast_ratio(reveal_fill, (18, 16, 14)) < 3.0:
        reveal_fill = pipe.lighten_for_text(accent_rgb, min_v=0.97)
    cta_fill = pipe.lighten_for_text(accent_rgb, min_v=0.88)
    if pipe.contrast_ratio(cta_fill, (18, 16, 14)) < 3.0:
        cta_fill = pipe.lighten_for_text(accent_rgb, min_v=0.94)

    punch_text = p5.ass_escape(punch)
    hook_text = p5.ass_escape("\n".join(lines))
    reveal_text = p5.ass_escape(reveal)
    cta_text = p5.ass_escape(cta)

    forcas_end = min(6.8, duration * 0.48)
    if forcas_end <= punch_end + 0.4:
        forcas_end = min(duration * 0.55, punch_end + 3.2)
    reveal_start = forcas_end
    reveal_end = min(9.6, duration * 0.68)
    if reveal_end <= reveal_start + 0.8:
        reveal_end = min(duration - 3.0, reveal_start + 2.8)
    cta_start = reveal_end

    stroke_tag = pipe.ass_color_no_alpha((10, 8, 6))
    shadow_tag = pipe.ass_color_no_alpha((0, 0, 0))
    tags = (
        f"{{\\bord{p5.OUTLINE}\\shad{p5.SHADOW}"
        f"\\3c{stroke_tag}\\4c{shadow_tag}}}"
    )
    header = f"""[Script Info]
Title: governante-altair-piloto
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
PlayResX: {p5.WIDTH}
PlayResY: {p5.HEIGHT}
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Punch,{font},{p5.PUNCH_FONT},{pipe.rgb_to_ass(hook_fill)},{pipe.rgb_to_ass(accent_rgb)},{stroke},{shadow},0,0,0,0,100,100,0.6,0,1,{p5.OUTLINE},{p5.SHADOW},8,{p5.MARGIN_LR},{p5.MARGIN_LR},{p5.TOP_MARGIN_V},1
Style: Hook,{font},{p5.HOOK_FONT},{pipe.rgb_to_ass(hook_fill)},{pipe.rgb_to_ass(accent_rgb)},{stroke},{shadow},0,0,0,0,100,100,0.65,0,1,{p5.OUTLINE},{p5.SHADOW},8,{p5.MARGIN_LR},{p5.MARGIN_LR},{p5.TOP_MARGIN_V},1
Style: Reveal,{font},{p5.REVEAL_FONT},{pipe.rgb_to_ass(reveal_fill)},{pipe.rgb_to_ass(accent_rgb)},{stroke},{shadow},0,0,0,0,100,100,0.7,0,1,{p5.OUTLINE},{p5.SHADOW},8,{p5.MARGIN_LR},{p5.MARGIN_LR},{p5.TOP_MARGIN_V},1
Style: CTA,{font},{p5.CTA_FONT},{pipe.rgb_to_ass(cta_fill)},{pipe.rgb_to_ass(accent_rgb)},{stroke},{shadow},0,0,0,0,100,100,0.75,0,1,{p5.OUTLINE},{p5.SHADOW},8,{p5.MARGIN_LR},{p5.MARGIN_LR},{p5.TOP_MARGIN_V},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = [
        (
            f"Dialogue: 0,{pipe.ass_timestamp(0.05)},{pipe.ass_timestamp(punch_end)},"
            f"Punch,,0,0,0,,{tags}{punch_text}"
        ),
        (
            f"Dialogue: 0,{pipe.ass_timestamp(punch_end)},{pipe.ass_timestamp(forcas_end)},"
            f"Hook,,0,0,0,,{tags}{hook_text}"
        ),
        (
            f"Dialogue: 0,{pipe.ass_timestamp(reveal_start)},{pipe.ass_timestamp(reveal_end)},"
            f"Reveal,,0,0,0,,{tags}{reveal_text}"
        ),
        (
            f"Dialogue: 0,{pipe.ass_timestamp(cta_start)},{pipe.ass_timestamp(duration)},"
            f"CTA,,0,0,0,,{tags}{cta_text}"
        ),
    ]
    path.write_text(header + "\n".join(events) + "\n", encoding="utf-8")


def render(out_path: Path, voice_mp3: Path, duration: float) -> Path:
    card = p5.CARDS_DIR / CARD
    if not card.is_file():
        raise SystemExit(f"Carta não encontrada: {card}")
    if not p5.AUDIO_PATH.is_file():
        raise SystemExit(f"Trilha não encontrada: {p5.AUDIO_PATH}")

    ffmpeg = pipe.find_ffmpeg()
    ffprobe = pipe.find_ffprobe()
    voice_dur = pipe.probe_duration(ffprobe, voice_mp3)
    punch_end = max(voice_dur + 0.12, 2.2)
    print(f"Altair VO {voice_dur:.2f}s → punch_end={punch_end:.2f}s")

    palette = pipe.extract_palette(card)
    work = TEMP_ROOT / "render"
    work.mkdir(parents=True, exist_ok=True)
    font_name, fonts_dir = p5.pick_positivo_font(work_root=TEMP_ROOT)
    ass_path = work / "governante-altair.ass"
    write_ass_synced(
        ass_path,
        punch=HOOK,
        lines=LINES,
        reveal=REVEAL,
        cta=p5.CTA_SCREEN,
        duration=duration,
        punch_end=punch_end,
        text_rgb=palette["text"],
        accent_rgb=palette["accent"],
        font=font_name,
    )

    frames = max(int(round(duration * p5.FPS)), p5.FPS)
    zoom_end = 1.12
    zoom_expr = f"1+({zoom_end}-1)*on/{max(frames - 1, 1)}"
    fade_start = max(0.0, duration - FADE_OUT_SEC)
    ass_escaped = str(ass_path.resolve()).replace("\\", "/").replace(":", "\\:")
    if fonts_dir is not None:
        fonts_escaped = str(fonts_dir.resolve()).replace("\\", "/").replace(":", "\\:")
        ass_filter = f"ass='{ass_escaped}':fontsdir='{fonts_escaped}'"
    else:
        ass_filter = f"ass='{ass_escaped}'"
    vf = (
        f"scale={p5.WIDTH}:{p5.HEIGHT}:force_original_aspect_ratio=increase,"
        f"crop={p5.WIDTH}:{p5.HEIGHT},"
        f"scale=8000:-1,"
        f"zoompan=z='{zoom_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
        f":d={frames}:s={p5.WIDTH}x{p5.HEIGHT}:fps={p5.FPS},"
        + ass_filter
    )
    af = (
        f"[1:a]volume={VOICE_VOLUME},"
        f"aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,"
        f"apad=whole_dur={duration:.3f},atrim=0:{duration:.3f},asetpts=PTS-STARTPTS,"
        f"asplit=2[voice][sc];"
        f"[2:a]volume={MUSIC_VOLUME},"
        f"afade=t=out:st={fade_start:.3f}:d={FADE_OUT_SEC},"
        f"aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,"
        f"atrim=0:{duration:.3f},asetpts=PTS-STARTPTS[music];"
        f"[music][sc]sidechaincompress="
        f"threshold=0.02:ratio=6:attack=40:release=350:makeup=1:mix=0.85[ducked];"
        f"[voice][ducked]amix=inputs=2:duration=first:dropout_transition=0:"
        f"normalize=0[aout]"
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg,
        "-y",
        "-loop",
        "1",
        "-i",
        str(card),
        "-i",
        str(voice_mp3),
        "-i",
        str(p5.AUDIO_PATH),
        "-vf",
        vf,
        "-filter_complex",
        af,
        "-map",
        "0:v",
        "-map",
        "[aout]",
        "-t",
        f"{duration:.3f}",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "medium",
        "-crf",
        "19",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "48000",
        "-movflags",
        "+faststart",
        str(out_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr[-4000:] if proc.stderr else "ffmpeg failed\n")
        raise SystemExit(f"ffmpeg exit {proc.returncode}")
    if not out_path.is_file() or out_path.stat().st_size < 10_000:
        raise SystemExit(f"Saída inválida: {out_path}")
    real = pipe.probe_duration(ffprobe, out_path)
    print(f"OK {out_path}  {out_path.stat().st_size / 1e6:.2f} MB  {real:.2f}s")
    return out_path


def write_viewer_html(dir_path: Path, mp4_name: str) -> Path:
    html = f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Governante · Altair piloto</title>
<style>
  :root {{ color-scheme: dark; }}
  body {{
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    background: radial-gradient(ellipse at 30% 20%, #2a2218, #0c0b09 70%);
    font-family: Georgia, "Times New Roman", serif; color: #f3ebe0;
  }}
  main {{ width: min(420px, 92vw); }}
  h1 {{ font-weight: 400; font-size: 1.15rem; letter-spacing: .04em; margin: 0 0 .4rem; }}
  p {{ margin: 0 0 1rem; opacity: .75; font-size: .92rem; }}
  video {{
    width: 100%; aspect-ratio: 9/16; background: #000; border: 0;
    box-shadow: 0 20px 60px rgba(0,0,0,.45);
  }}
  code {{ font-family: ui-monospace, Consolas, monospace; font-size: .8rem; opacity: .8; }}
</style>
</head>
<body>
<main>
  <h1>O Governante — gancho Altair</h1>
  <p>Hook: {HOOK}</p>
  <video controls autoplay playsinline src="{mp4_name}"></video>
  <p style="margin-top:1rem"><code>{mp4_name}</code></p>
</main>
</body>
</html>
"""
    path = dir_path / "index.html"
    path.write_text(html, encoding="utf-8")
    return path


def serve(directory: Path, port: int, open_browser: bool = True) -> None:
    handler = partial(http.server.SimpleHTTPRequestHandler, directory=str(directory))
    httpd = socketserver.TCPServer(("127.0.0.1", port), handler)
    url = f"http://127.0.0.1:{port}/"
    print(f"Serving {directory}")
    print(f"URL {url}")
    print(f"MP4 {url}governante-altair-piloto.mp4")
    if open_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


def main() -> None:
    ap = argparse.ArgumentParser(description="Piloto Governante + Altair VO")
    ap.add_argument("--duration", type=float, default=DURATION)
    ap.add_argument("--serve", type=int, default=0, help="Porta HTTP (ex: 3011)")
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--skip-tts", action="store_true", help="Reusa MP3 Altair já gerado")
    args = ap.parse_args()

    TEMP_ROOT.mkdir(parents=True, exist_ok=True)
    voice_mp3 = TEMP_ROOT / "hook-altair.mp3"
    if args.skip_tts and voice_mp3.is_file():
        print(f"Reusando VO {voice_mp3}")
    else:
        print(f"TTS Altair (Cursor AiService): {HOOK!r}")
        altair.synthesize_altair(HOOK, voice_mp3, language="pt-BR", voice_id="altair")
        print(f"VO OK {voice_mp3.stat().st_size} bytes")

    out_path = OUT_DIR / "governante-altair-piloto.mp4"
    render(out_path, voice_mp3, args.duration)

    OUT_COPY_DIR.mkdir(parents=True, exist_ok=True)
    copy_path = OUT_COPY_DIR / "Dia12-Governante-Altair-piloto.mp4"
    copy_path.write_bytes(out_path.read_bytes())
    print(f"Cópia {copy_path}")

    # Also expose under repo public for optional Next serving
    public_dir = REPO_ROOT / "public" / "piloto-videos"
    public_dir.mkdir(parents=True, exist_ok=True)
    public_mp4 = public_dir / "governante-altair-piloto.mp4"
    public_mp4.write_bytes(out_path.read_bytes())
    write_viewer_html(OUT_DIR, out_path.name)
    write_viewer_html(public_dir, public_mp4.name)

    print("---")
    print(f"HOOK: {HOOK}")
    print(f"MP4:  {out_path}")
    print("VOICE: Cursor Altair (aiserver.v1.AiService.TextToSpeech)")

    if args.serve:
        serve(OUT_DIR, args.serve, open_browser=not args.no_browser)


if __name__ == "__main__":
    main()
