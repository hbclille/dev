#!/usr/bin/env python3
"""HBCL · Récupère les logos des clubs adverses listés dans robot/logos.json → img/clubs/<nom>.png
(fond blanc rendu transparent, recadré, 256 px max). Lancé à la main depuis GitHub (onglet Actions > Logos des clubs)."""
import io, json, sys
from collections import deque
from pathlib import Path
import requests
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
out = ROOT / "img" / "clubs"; out.mkdir(parents=True, exist_ok=True)
ok = 0
for key, url in json.loads((ROOT / "robot" / "logos.json").read_text()).items():
    try:
        r = requests.get(url, headers={"User-Agent": "Mozilla/5.0 (HBCL logos)"}, timeout=30); r.raise_for_status()
        im = Image.open(io.BytesIO(r.content)).convert("RGBA")
        w, h = im.size; px = im.load(); seen = set(); q = deque([(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)])
        while q:   # blanc relié aux bords → transparent
            x, y = q.popleft()
            if (x, y) in seen or not (0 <= x < w and 0 <= y < h): continue
            seen.add((x, y)); c = px[x, y]
            if c[3] < 20 or (c[0] > 235 and c[1] > 235 and c[2] > 235):
                px[x, y] = (255, 255, 255, 0); q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
        bb = im.getbbox()
        if bb: im = im.crop(bb)
        im.thumbnail((256, 256)); im.save(out / f"{key}.png"); ok += 1
        print("ok", key, im.size)
    except Exception as e:
        print("ÉCHEC", key, url, e)
print(ok, "logo(s)")
sys.exit(0 if ok else 1)
