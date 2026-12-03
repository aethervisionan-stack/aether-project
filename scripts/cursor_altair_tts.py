#!/usr/bin/env python3
"""
Synthesize speech with Cursor's built-in Altair voice (Grok / xAI via AiService.TextToSpeech).

Uses the signed-in Cursor session token from local state (DPAPI + AES-GCM).
Never logs raw tokens.
"""
from __future__ import annotations

import base64
import json
import os
import sqlite3
import time
import urllib.error
import urllib.request
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import win32crypt

SAFE_PREFIX = "cursor-safe-storage:v1:"
DEFAULT_BACKEND = "https://api2.cursor.sh"


def _get_item(key: str):
    db = Path(os.environ["APPDATA"]) / "Cursor" / "User" / "globalStorage" / "state.vscdb"
    con = sqlite3.connect(f"file:{db.as_posix()}?mode=ro", uri=True)
    try:
        row = con.execute("SELECT value FROM ItemTable WHERE key=?", (key,)).fetchone()
    finally:
        con.close()
    return None if not row else row[0]


def _os_crypt_key() -> bytes:
    local_state = json.loads(
        (Path(os.environ["APPDATA"]) / "Cursor" / "Local State").read_text(encoding="utf-8")
    )
    enc = base64.b64decode(local_state["os_crypt"]["encrypted_key"])
    if not enc.startswith(b"DPAPI"):
        raise RuntimeError("Cursor Local State os_crypt key is not DPAPI-wrapped")
    return win32crypt.CryptUnprotectData(enc[5:], None, None, None, 0)[1]


def _decrypt_safe_token(token: str, key: bytes) -> str:
    if not token.startswith(SAFE_PREFIX):
        return token
    blob = base64.b64decode(token[len(SAFE_PREFIX) :])
    if not (blob.startswith(b"v10") or blob.startswith(b"v11")):
        raise RuntimeError("Unexpected Cursor token cipher prefix")
    plain = AESGCM(key).decrypt(blob[3:15], blob[15:], None)
    return plain.decode("utf-8")


def get_cursor_access_token() -> str:
    enc = _get_item("cursorAuth/accessToken")
    if not enc or not isinstance(enc, str):
        raise RuntimeError("cursorAuth/accessToken not found — sign in to Cursor")
    return _decrypt_safe_token(enc, _os_crypt_key())


def machine_id() -> str:
    for rel in ("Cursor/machineid", "Cursor/User/machineid"):
        p = Path(os.environ["APPDATA"]) / rel
        if p.is_file():
            return p.read_text(encoding="utf-8").strip()
    storage = Path(os.environ["APPDATA"]) / "Cursor" / "User" / "globalStorage" / "storage.json"
    if storage.is_file():
        data = json.loads(storage.read_text(encoding="utf-8"))
        for k in ("telemetry.machineId", "storage.serviceMachineId"):
            if data.get(k):
                return str(data[k])
    return "0" * 64


def cursor_checksum(mid: str) -> str:
    t = int(time.time() * 1000) // 1_000_000
    arr = bytearray(
        [(t >> 40) & 255, (t >> 32) & 255, (t >> 24) & 255, (t >> 16) & 255, (t >> 8) & 255, t & 255]
    )
    seed = 165
    for i in range(len(arr)):
        arr[i] = ((arr[i] ^ seed) + (i % 256)) & 255
        seed = arr[i]
    return base64.b64encode(bytes(arr)).decode("ascii") + mid


def synthesize_altair(
    text: str,
    out_path: Path,
    *,
    language: str = "pt-BR",
    speed: float = 1.0,
    voice_id: str = "altair",
) -> Path:
    """Call Cursor AiService.TextToSpeech and write audio file. Returns out_path."""
    token = get_cursor_access_token()
    backend = (_get_item("cursorAuth/storedServerBackendUrl") or DEFAULT_BACKEND).rstrip("/")
    url = f"{backend}/aiserver.v1.AiService/TextToSpeech"
    body = {
        "text": text,
        "voice_id": voice_id,
        "language": language,
        "speed": speed,
    }
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Cursor",
        "x-cursor-client-version": "2.2.20",
        "x-cursor-client-type": "ide",
        "x-cursor-checksum": cursor_checksum(machine_id()),
        "x-ghost-mode": "false",
    }
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            raw = resp.read()
    except urllib.error.HTTPError as e:
        detail = e.read()[:300].decode("utf-8", "replace")
        raise RuntimeError(f"Cursor TextToSpeech HTTP {e.code}: {detail}") from e

    data = json.loads(raw)
    audio_field = data.get("audio")
    if audio_field is None:
        raise RuntimeError(f"TextToSpeech response missing audio: {list(data.keys())}")
    if isinstance(audio_field, str):
        audio = base64.b64decode(audio_field)
    elif isinstance(audio_field, dict) and "data" in audio_field:
        audio = bytes(audio_field["data"])
    else:
        raise RuntimeError(f"Unexpected audio payload type: {type(audio_field)}")

    mime = data.get("mimeType") or data.get("mime_type") or "audio/mpeg"
    if out_path.suffix.lower() not in {".mp3", ".wav", ".m4a", ".ogg"}:
        out_path = out_path.with_suffix(".wav" if "wav" in mime else ".mp3")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(audio)
    meta = {
        "voice_id": voice_id,
        "language": language,
        "speed": speed,
        "mime": mime,
        "bytes": len(audio),
        "synthesis_time_ms": data.get("synthesisTimeMs") or data.get("synthesis_time_ms"),
        "engine": "cursor.aiserver.v1.AiService.TextToSpeech",
        "text": text,
    }
    out_path.with_suffix(out_path.suffix + ".meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return out_path


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser(description="Cursor Altair TTS")
    ap.add_argument("text")
    ap.add_argument("-o", "--out", type=Path, required=True)
    ap.add_argument("--language", default="pt-BR")
    ap.add_argument("--voice", default="altair")
    args = ap.parse_args()
    path = synthesize_altair(args.text, args.out, language=args.language, voice_id=args.voice)
    print(f"OK {path} ({path.stat().st_size} bytes) voice={args.voice}")
