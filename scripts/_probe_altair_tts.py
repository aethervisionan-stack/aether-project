#!/usr/bin/env python3
"""Probe free Altair TTS preview endpoints (no secrets printed)."""
from __future__ import annotations

import json
import re
import urllib.error
import urllib.request

UA = {"User-Agent": "Mozilla/5.0"}
TEXT = "Bagunça sem comando? Você assume o leme."


def fetch(url: str, data: dict | None = None, headers: dict | None = None) -> tuple[int, str, bytes]:
    hdrs = {**UA, **(headers or {})}
    body = None
    if data is not None:
        body = json.dumps(data).encode()
        hdrs.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=body, headers=hdrs, method="POST" if body else "GET")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, resp.headers.get("content-type", ""), resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get("content-type", "") if e.headers else "", e.read()


def main() -> None:
    status, ctype, raw = fetch("https://groktexttospeech.com/")
    html = raw.decode("utf-8", "replace")
    print("home", status, len(html))
    paths = sorted(set(re.findall(r'["\'](/[^"\']*(?:api|tts|generate|preview|speak)[^"\']*)["\']', html, re.I)))
    print("paths", paths[:40])
    next_data = re.findall(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if next_data:
        print("next_data_len", len(next_data[0]))
        for m in re.findall(r'https?://[^"\\]+', next_data[0])[:30]:
            if "api" in m.lower() or "tts" in m.lower() or "fal" in m.lower() or "x.ai" in m.lower():
                print("next_url", m)

    payloads = [
        {"text": TEXT, "voice": "altair", "language": "pt-BR"},
        {"text": TEXT, "voice_id": "altair", "language": "pt-BR"},
        {"prompt": TEXT, "voice": "altair", "lang": "pt-BR"},
        {"input": TEXT, "voice": "altair"},
    ]
    endpoints = [
        "https://groktexttospeech.com/api/tts",
        "https://groktexttospeech.com/api/generate",
        "https://groktexttospeech.com/api/preview",
        "https://groktexttospeech.com/api/v1/tts",
        "https://groktexttospeech.com/api/speak",
        "https://www.groktexttospeech.com/api/tts",
    ]
    for url in endpoints:
        for payload in payloads[:2]:
            code, ctype, body = fetch(url, payload)
            print(url, payload.keys(), code, ctype, body[:180])


if __name__ == "__main__":
    main()
