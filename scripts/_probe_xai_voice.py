#!/usr/bin/env python3
import urllib.request
import urllib.error

urls = [
    "https://x.ai/api/voice",
    "https://api.x.ai/v1/tts/voices",
    "https://console.x.ai/",
]
for url in urls:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read(300)
            print(url, resp.status, resp.headers.get("content-type"), raw[:120])
    except urllib.error.HTTPError as e:
        print(url, e.code, e.read()[:200])
    except Exception as e:
        print(url, type(e).__name__, e)
