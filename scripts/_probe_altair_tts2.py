#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import urllib.request

UA = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml",
}


def get(url: str, headers: dict | None = None) -> bytes:
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def main() -> None:
    html = get("https://groktexttospeech.com/voices/altair/").decode("utf-8", "replace")
    print("altair page", len(html))
    # Next.js build chunks
    chunks = sorted(set(re.findall(r"/_next/static/[^\"']+\.js", html)))
    print("chunks", len(chunks))
    for c in chunks[:25]:
        print(" ", c)
    # Also look for inline fetch strings
    for pat in [
        r'["\']/api/[^"\']+["\']',
        r'fetch\(["\']([^"\']+)["\']',
        r'["\'](https?://[^"\']*tts[^"\']*)["\']',
        r'["\'](https?://[^"\']*fal[^"\']*)["\']',
        r'["\'](https?://[^"\']*x\.ai[^"\']*)["\']',
        r'generatePreview|freePreview|previewTts|textToSpeech',
    ]:
        hits = re.findall(pat, html, re.I)
        if hits:
            print("html", pat, hits[:20])

    # Download JS bundles that look app-related
    interesting = [c for c in chunks if any(x in c for x in ("app", "page", "main", "chunk"))]
    if not interesting:
        interesting = chunks[:15]
    found_endpoints: set[str] = set()
    for c in interesting[:20]:
        url = "https://groktexttospeech.com" + c
        try:
            js = get(url).decode("utf-8", "replace")
        except Exception as e:
            print("fail", c, e)
            continue
        for m in re.findall(r'["\'](/api/[a-zA-Z0-9_./-]*)["\']', js):
            found_endpoints.add(m)
        for m in re.findall(r'["\'](https?://[^"\']{8,120})["\']', js):
            if any(k in m.lower() for k in ("tts", "fal", "x.ai", "spiral", "generate", "preview")):
                found_endpoints.add(m)
        if "altair" in js.lower() and "tts" in js.lower():
            print("bundle mentions altair+tts", c, len(js))
            # extract nearby strings around /api/
            for m in re.finditer(r".{0,40}/api/[a-zA-Z0-9_./-]*.{0,40}", js):
                print("  ctx", m.group(0)[:120])
    print("endpoints", sorted(found_endpoints))

    # Try /api/seen (found earlier) and OPTIONS on /api/tts
    for method, url, data in [
        ("GET", "https://groktexttospeech.com/api/seen", None),
        (
            "POST",
            "https://groktexttospeech.com/api/tts",
            {
                "text": "Bagunça sem comando? Você assume o leme.",
                "voice": "altair",
                "language": "pt-BR",
            },
        ),
    ]:
        body = json.dumps(data).encode() if data else None
        headers = {
            **UA,
            "Accept": "application/json,audio/*,*/*",
            "Origin": "https://groktexttospeech.com",
            "Referer": "https://groktexttospeech.com/voices/altair/",
        }
        if body:
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(url, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                raw = resp.read()
                print(method, url, resp.status, resp.headers.get("content-type"), raw[:200])
        except Exception as e:
            raw = b""
            code = getattr(e, "code", None)
            if hasattr(e, "read"):
                try:
                    raw = e.read()[:300]
                except Exception:
                    pass
            print(method, url, "ERR", code, raw or e)


if __name__ == "__main__":
    main()
