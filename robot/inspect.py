#!/usr/bin/env python3
"""HBCL · Diagnostic : débit de l'archive Twitch et image pleine résolution de l'overlay (imprimée en base64 dans le journal)."""
import base64, io, json, subprocess, sys
vid, t = sys.argv[1], sys.argv[2]
info = json.loads(subprocess.run(["yt-dlp", "-J", f"https://www.twitch.tv/videos/{vid}"], capture_output=True, text=True).stdout)
for f in info.get("formats", []):
    print("format", f.get("format_id"), f.get("width"), f.get("height"), f.get("fps"), "tbr", f.get("tbr"))
subprocess.run(["yt-dlp", "-q", "-f", "best[height<=1080]", "--download-sections", f"*{t}-{int(t)+6}", "-o", "clip.mp4", f"https://www.twitch.tv/videos/{vid}"], check=True)
print(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,width,height,bit_rate,r_frame_rate:format=bit_rate", "-of", "compact", "clip.mp4"], capture_output=True, text=True).stdout)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "2", "-i", "clip.mp4", "-frames:v", "1", "full.png"], check=True)
from PIL import Image
im = Image.open("full.png"); print("frame", im.size)
for name, box in (("haut", (0, 0, 960, 200)), ("milieu", (480, 380, 1440, 700))):
    buf = io.BytesIO(); im.crop(box).save(buf, "PNG", optimize=True)
    print(f"IMG-{name}-DEBUT\n" + base64.b64encode(buf.getvalue()).decode() + f"\nIMG-{name}-FIN", flush=True)
