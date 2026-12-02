#!/usr/bin/env python3
from pathlib import Path

for name in (".env", ".env.local", ".env.example"):
    p = Path(name)
    if not p.is_file():
        print(f"{name}: missing")
        continue
    print(f"=== {name} ===")
    for line in p.read_text(encoding="utf-8", errors="replace").splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        v = v.strip().strip('"').strip("'")
        print(f"{k.strip()}: {'empty' if not v else 'set:' + str(len(v))}")
