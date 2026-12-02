#!/usr/bin/env python3
"""HBCL · Robot YouTube : publie un match terminé (match complet + résumé) à partir de l'archive du live Twitch.

Déroulé, pour chaque demande « ytjobs » en attente (bouton 🎬 du site, réservé aux admins et liveurs) :
  1. lit le match, ses actions (buts, arrêts…) et les joueurs dans la base Firebase ;
  2. retrouve sur Twitch l'archive du live qui couvre le match (ou les morceaux, si le live a coupé) ;
  3. télécharge, coupe le match complet (coup d'envoi − 1 min → fin + 1 min) ;
  4. monte le résumé : chaque but du club, de ~13 s avant sa saisie à ~2 s après (l'overlay change au même moment),
     (l'overlay du live affiche déjà « BUT ! » avec le buteur et le score), et une carte titre au début ;
  5. fabrique les miniatures (même modèle que celles faites à la main), écrit titres, description et chapitres ;
  6. envoie les deux vidéos sur YouTube (en privé : YouTube l'impose aux outils non audités, Jules les passe en public),
     puis range les liens dans le match (le site les affiche) et marque la demande « publiée ».

Mode essai (--dry-run ou DRY_RUN=1) : tout sauf l'envoi YouTube et l'écriture dans la base ; les fichiers restent dans out/.
Secrets attendus (GitHub > Settings > Secrets) : FIREBASE_SA (clé JSON du compte de service), YT_CLIENT_ID,
YT_CLIENT_SECRET, YT_REFRESH_TOKEN (autorisation de la chaîne YouTube du club). Rien n'est jamais écrit dans le code.
"""
import argparse, datetime as dt, json, math, os, re, subprocess, sys, time, unicodedata
from pathlib import Path
from zoneinfo import ZoneInfo

import requests
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(os.environ.get("OUT_DIR", ROOT / "out"))
PROJECT = os.environ.get("FIREBASE_PROJECT", "hbcl-stats-dev")
FALLBACK_PROJECT = os.environ.get("FALLBACK_PROJECT", "hbcl-stats")
SITE = os.environ.get("SITE_URL", "https://hbclille.github.io/dev/")
CLIP_BEFORE = float(os.environ.get("CLIP_BEFORE", 13))   # secondes avant la saisie du but
CLIP_AFTER = float(os.environ.get("CLIP_AFTER", 3))      # secondes après (l'overlay affiche « BUT ! » au moment de la saisie)
PARIS = ZoneInfo("Europe/Paris")
TEAMS = {"vaselille": "Vaselille", "lillicoptere": "Lill'icoptère"}
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
YELLOW, INK = (245, 196, 0), (20, 19, 15)


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def run(cmd, **kw):
    log("$", " ".join(str(c) for c in cmd)[:240])
    return subprocess.run([str(c) for c in cmd], check=True, **kw)


# ---------------------------------------------------------------- base de données
class Base:
    """Firebase : avec la clé du compte de service on lit et on écrit tout ; sans clé (mode essai), lecture publique seulement."""

    def __init__(self, dry=False):
        sa = "" if dry else os.environ.get("FIREBASE_SA", "").strip()   # mode essai : lecture publique seulement
        self.db = None
        if sa and not sa.startswith("{"):
            raise SystemExit("Le secret FIREBASE_SA doit contenir tout le fichier JSON de la clé (il commence par « { »)")
        if sa:
            import firebase_admin
            from firebase_admin import credentials, firestore
            info = json.loads(sa)
            firebase_admin.initialize_app(credentials.Certificate(info), {"projectId": info.get("project_id", PROJECT)})
            self.db = firestore.client()
            self.fs = firestore

    # lecture publique (REST) : matches, events, players, config sont lisibles par tous
    @staticmethod
    def _val(v):
        k, x = next(iter(v.items()))
        if k == "mapValue": return {a: Base._val(b) for a, b in x.get("fields", {}).items()}
        if k == "arrayValue": return [Base._val(b) for b in x.get("values", [])]
        if k in ("integerValue",): return int(x)
        if k == "doubleValue": return float(x)
        if k == "nullValue": return None
        return x

    @staticmethod
    def _rest_doc(_self, d):
        return {"id": d["name"].rsplit("/", 1)[1], **{k: Base._val(v) for k, v in d.get("fields", {}).items()}}

    def get(self, coll, id_):
        if self.db:
            s = self.db.collection(coll).document(id_).get()
            return {"id": s.id, **s.to_dict()} if s.exists else None
        r = requests.get(f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/{coll}/{id_}", timeout=30)
        return Base._rest_doc(None, r.json()) if r.ok else None

    def where(self, coll, field, value):
        if self.db:
            return [{"id": s.id, **s.to_dict()} for s in self.db.collection(coll).where(field, "==", value).stream()]
        q = {"structuredQuery": {"from": [{"collectionId": coll}], "where": {"fieldFilter": {"field": {"fieldPath": field}, "op": "EQUAL", "value": {"stringValue": value}}}}}
        r = requests.post(f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents:runQuery", json=q, timeout=60)
        r.raise_for_status()
        return [Base._rest_doc(None, x["document"]) for x in r.json() if "document" in x]

    def all(self, coll):
        if self.db:
            return [{"id": s.id, **s.to_dict()} for s in self.db.collection(coll).stream()]
        out, tok = [], None
        while True:
            r = requests.get(f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/{coll}", params={"pageSize": 300, **({"pageToken": tok} if tok else {})}, timeout=60)
            r.raise_for_status(); j = r.json()
            out += [Base._rest_doc(None, d) for d in j.get("documents", [])]
            tok = j.get("nextPageToken")
            if not tok: return out

    def update(self, coll, id_, data):
        if self.db: self.db.collection(coll).document(id_).set(data, merge=True)
        else: log("(essai) écriture ignorée", coll, id_, data)


# ---------------------------------------------------------------- le match
def fold(s):
    return unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()


def match_story(base, mid):
    m = base.get("matches", mid)
    if not m: raise SystemExit(f"Match {mid} introuvable")
    evs = sorted([e for e in base.where("events", "matchId", mid) if e.get("at")], key=lambda e: e["at"])
    players = {p["id"]: p for p in base.all("players")}
    # base de test : les joueurs créés depuis la copie n'y sont pas → on complète avec la fiche publique de la prod
    missing = {e.get("pid") for e in evs if e.get("pid") and e.get("pid") not in players}
    for pid in missing:
        try:
            r = requests.get(f"https://firestore.googleapis.com/v1/projects/{FALLBACK_PROJECT}/databases/(default)/documents/players/{pid}", timeout=20)
            if r.ok: players[pid] = Base._rest_doc(None, r.json())
        except Exception:
            pass
    dbl = m.get("femaleDouble") is not False
    us = them = 0
    goals, timeline = [], []
    for e in evs:
        if e.get("kind") == "tir" and e.get("res") == "but":
            fem = (players.get(e.get("pid"), {}).get("sex") == "F")
            us += 2 if (dbl and fem and not e.get("seven")) else 1
            name = players.get(e.get("pid"), {}).get("name", "?")
            g = {"at": e["at"], "who": name, "us": us, "them": them, "seven": bool(e.get("seven")), "half": e.get("half", 1)}
            goals.append(g); timeline.append({**g, "ours": True})
        elif e.get("kind") == "gb" and e.get("res") in ("but", "butF"):
            them += 2 if (e.get("res") == "butF" and dbl and not e.get("seven")) else 1
            timeline.append({"at": e["at"], "who": m.get("opponent", "Adversaire"), "us": us, "them": them, "ours": False, "half": e.get("half", 1)})
    score = m.get("score") or {"us": us, "them": them}
    scorers = {}
    for g in goals: scorers[g["who"]] = scorers.get(g["who"], 0) + 1
    summ = m.get("summary") or {}
    team = TEAMS.get(m.get("team"), "HBCL")
    home = "domicile" in fold(m.get("place"))
    opp = m.get("opponent") or "Adversaire"
    d = dt.date.fromisoformat(m["date"])
    date_txt = f"{JOURS[d.weekday()].capitalize()} {d.day if d.day > 1 else '1er'} {MOIS[d.month - 1]} {d.year}"
    venue = "Lille" if home else (m.get("place") or "Lille")
    venue = re.split(r",", venue)[0].strip()
    try:
        cl = json.loads((ROOT / "data" / "classement.json").read_text())
        comp = f"Championnat {cl.get('competition', '').split(' ')[0].lower()} – {cl.get('poule', '')}"
    except Exception:
        comp = "Championnat"
    res = "VICTOIRE" if score["us"] > score["them"] else "DÉFAITE" if score["us"] < score["them"] else "MATCH NUL"
    return {"m": m, "evs": evs, "goals": goals, "timeline": timeline, "score": score, "scorers": scorers, "summ": summ,
            "team": team, "opp": opp, "home": home, "date_txt": date_txt, "venue": venue, "comp": comp, "res": res,
            "first": evs[0]["at"] / 1000 if evs else None, "last": evs[-1]["at"] / 1000 if evs else None}


# ---------------------------------------------------------------- Twitch
def ytdlp_json(url, *extra):
    r = subprocess.run(["yt-dlp", "-J", "--no-warnings", *extra, url], capture_output=True, text=True, timeout=300)
    if r.returncode: raise RuntimeError(r.stderr[-800:])
    return json.loads(r.stdout)


def find_vods(channel, start, end):
    """Archives Twitch qui recouvrent [start, end] (secondes epoch), dans l'ordre."""
    lst = ytdlp_json(f"https://www.twitch.tv/{channel}/videos?filter=archives&sort=time", "--flat-playlist", "--playlist-end", "15")
    found = []
    for ent in lst.get("entries", []):
        vid = str(ent.get("id", "")).lstrip("v")
        try:
            info = ytdlp_json(f"https://www.twitch.tv/videos/{vid}")
        except Exception as e:
            log("archive illisible", vid, str(e)[:120]); continue
        ts, du = info.get("timestamp"), info.get("duration") or 0
        if not ts: continue
        log(f"archive {vid} : {dt.datetime.fromtimestamp(ts, PARIS):%d/%m %H:%M} · {du/60:.0f} min · {info.get('title')}")
        if ts < end and ts + du > start: found.append({"id": vid, "ts": ts, "dur": du, "title": info.get("title")})
        if ts + du < start - 86400: break
    return sorted(found, key=lambda v: v["ts"])


def download(v, height):
    f = OUT / f"vod_{v['id']}.mp4"
    if not f.exists():
        run(["yt-dlp", "--no-warnings", "-f", f"best[height<={height}]/best", "--concurrent-fragments", "8", "-o", f, f"https://www.twitch.tv/videos/{v['id']}"])
    return f


class Timeline:
    """Montage du match complet : morceaux d'archives mis bout à bout ; convertit une heure réelle en position dans la vidéo."""

    def __init__(self, parts):
        self.parts = parts  # [{file, ts, a, b}] : on garde la zone [a, b] (secondes dans l'archive), heure réelle = ts + t

    def pos(self, wall):
        acc = 0
        for p in self.parts:
            t = wall - p["ts"]
            if p["a"] <= t <= p["b"]: return acc + t - p["a"]
            acc += p["b"] - p["a"]
        return None

    def src(self, wall):
        for p in self.parts:
            t = wall - p["ts"]
            if p["a"] <= t <= p["b"]: return p["file"], t
        return None, None


# ---------------------------------------------------------------- vidéo
ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", os.environ.get("CRF", "21"), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-video_track_timescale", "90000"]


def probe(f):
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(f)], capture_output=True, text=True).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    num, den = (v.get("avg_frame_rate") or "30/1").split("/")
    return {"w": int(v["width"]), "h": int(v["height"]), "fps": round(float(num) / float(den or 1)) or 30, "dur": float(j["format"]["duration"])}


def build_full(tl, out):
    """Match complet : copie sans réencodage (rapide, qualité d'origine)."""
    pieces = []
    for i, p in enumerate(tl.parts):
        f = OUT / f"full_{i}.mp4"
        run(["ffmpeg", "-y", "-v", "error", "-ss", f"{p['a']:.2f}", "-i", p["file"], "-t", f"{p['b'] - p['a']:.2f}", "-c", "copy", "-avoid_negative_ts", "make_zero", f])
        pieces.append(f)
    if len(pieces) == 1:
        pieces[0].rename(out)
    else:
        lst = OUT / "full.txt"; lst.write_text("".join(f"file '{p.name}'\n" for p in pieces))
        run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", out])
    return out


def font(size, bold=True):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
              "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"]:
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()


FONT_FILE = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def build_summary(st, tl, card, out):
    """Résumé : carte titre (3 s) puis chaque but, avec buteur et score en bas à gauche."""
    goals = [g for g in st["goals"] if tl.src(g["at"] / 1000)[0]]
    if not goals: raise RuntimeError("Aucun but ne tombe dans l'archive Twitch : impossible de monter le résumé")
    info = probe(tl.parts[0]["file"])
    W, H, fps = info["w"], info["h"], min(info["fps"], 60)
    clips = []
    intro = OUT / "s_000.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-t", "3", "-i", card, "-f", "lavfi", "-t", "3", "-i", "anullsrc=r=48000:cl=stereo",
         "-vf", f"scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2,fps={fps},format=yuv420p", *ENC, "-shortest", intro])
    clips.append(intro)
    # fusionne les buts trop rapprochés pour éviter de revoir deux fois la même action
    wins = []
    for g in goals:
        a, b = g["at"] / 1000 - CLIP_BEFORE, g["at"] / 1000 + CLIP_AFTER
        if wins and a <= wins[-1]["b"]: wins[-1]["b"] = b; wins[-1]["gs"].append(g)
        else: wins.append({"a": a, "b": b, "gs": [g]})
    fs = max(22, H // 24)
    for i, w in enumerate(wins, 1):
        f, t = tl.src(w["a"] + CLIP_BEFORE)
        t0 = max(0, t - CLIP_BEFORE)
        label = "   ".join(f"⚽ {g['who']}{' (7 m)' if g['seven'] else ''} · {g['us']}-{g['them']}" for g in w["gs"])
        tf = OUT / f"lab_{i:03d}.txt"; tf.write_text(label.replace("⚽ ", ""))
        draw = (f"drawbox=x=0:y=ih-{int(fs*2.6)}:w=iw:h={int(fs*2.6)}:color=black@0.55:t=fill,"
                f"drawtext=fontfile={FONT_FILE}:textfile={tf}:fontcolor=0xF5C400:fontsize={fs}:x={fs}:y=h-{int(fs*1.8)}")
        o = OUT / f"s_{i:03d}.mp4"
        vf = f"scale={W}:{H},fps={fps}," + (draw + "," if os.environ.get("CAPTIONS") == "1" else "") + "format=yuv420p"   # l'overlay du live montre déjà buteur et score
        run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t0:.2f}", "-i", f, "-t", f"{w['b'] - w['a']:.2f}", "-vf", vf, *ENC, o])
        clips.append(o)
    lst = OUT / "summary.txt"; lst.write_text("".join(f"file '{c.name}'\n" for c in clips))
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", "-movflags", "+faststart", out])
    return out, len(goals)


def frame_at(f, t, out):
    run(["ffmpeg", "-y", "-v", "error", "-ss", f"{max(0, t):.2f}", "-i", f, "-frames:v", "1", "-q:v", "2", out])
    return out


# ---------------------------------------------------------------- miniatures
def circle_logo(path_or_text, d):
    img = Image.new("RGBA", (d, d), (0, 0, 0, 0))
    mask = Image.new("L", (d, d), 0); ImageDraw.Draw(mask).ellipse((0, 0, d - 1, d - 1), fill=255)
    bg = Image.new("RGBA", (d, d), (255, 255, 255, 255))
    if isinstance(path_or_text, Path) and path_or_text.exists():
        lg = Image.open(path_or_text).convert("RGBA"); lg.thumbnail((int(d * .86), int(d * .86)))
        bg.alpha_composite(lg, ((d - lg.width) // 2, (d - lg.height) // 2))
    else:
        dr = ImageDraw.Draw(bg); bg.paste((30, 29, 24, 255), (0, 0, d, d))
        txt = "".join(w[0] for w in re.split(r"[\s\-']+", str(path_or_text)) if w)[:3].upper() or "?"
        f = font(int(d * .34)); dr.text((d / 2, d / 2), txt, font=f, fill=YELLOW, anchor="mm")
    img.paste(bg, (0, 0), mask)
    ring = ImageDraw.Draw(img); ring.ellipse((2, 2, d - 3, d - 3), outline=(255, 255, 255, 255), width=4)
    return img


def thumbnail(st, bg_frame, pill, sub, out):
    W, H = 1280, 720
    im = Image.new("RGB", (W, H), (16, 15, 12))
    if bg_frame and Path(bg_frame).exists():
        b = Image.open(bg_frame).convert("RGB")
        r = max(W / b.width, H / b.height); b = b.resize((int(b.width * r) + 1, int(b.height * r) + 1))
        b = b.crop(((b.width - W) // 2, (b.height - H) // 2, (b.width - W) // 2 + W, (b.height - H) // 2 + H)).filter(ImageFilter.GaussianBlur(2))
        im.paste(b)
        im = Image.blend(im, Image.new("RGB", (W, H), (10, 10, 8)), .58)
    d = ImageDraw.Draw(im)
    # bandeau du bas
    d.rectangle((0, 548, W, H), fill=(14, 14, 12)); d.rectangle((0, 542, W, 548), fill=YELLOW)
    d.text((W / 2, 600), f"{st['date_txt']} · {st['venue']}", font=font(36), fill=(240, 240, 235), anchor="mm")
    d.text((W / 2, 650), sub, font=font(24), fill=YELLOW, anchor="mm")
    # pastille du haut
    f = font(34); tw = d.textlength(pill, font=f)
    d.rounded_rectangle((W / 2 - tw / 2 - 24, 32, W / 2 + tw / 2 + 24, 92), radius=12, fill=YELLOW)
    d.text((W / 2, 62), pill, font=f, fill=INK, anchor="mm")
    # logos et noms
    club = circle_logo(ROOT / "img" / "hbcl.png", 200)
    slug = re.sub(r"[^a-z0-9]+", "-", fold(st["opp"])).strip("-")
    logo = next((p for p in sorted((ROOT / "img" / "clubs").glob("*.png")) if f"-{p.stem}-" in f"-{slug}-"), None)   # ex. « La madeleine 1 » → madeleine.png
    opp = circle_logo(logo or st["opp"], 200)
    im.paste(club, (150, 140), club); im.paste(opp, (W - 350, 140), opp)
    for x, name in ((250, st["team"]), (W - 250, st["opp"])):
        d.text((x, 385), name.upper(), font=font(36), fill="white", anchor="mm", stroke_width=3, stroke_fill=(0, 0, 0))
    # score
    sc = f"{st['score']['us']}-{st['score']['them']}"
    d.text((W / 2, 245), sc, font=font(150), fill=YELLOW, anchor="mm", stroke_width=6, stroke_fill=(20, 18, 10))
    d.text((W / 2, 362), st["res"], font=font(36), fill="white", anchor="mm", stroke_width=3, stroke_fill=(0, 0, 0))
    im.save(out, "JPEG", quality=90)
    return out


def contact_sheet(st, tl, thumbs):
    """Mode essai : planche de contrôle (miniatures + 4 premiers buts à −13 s, −6 s, saisie, +2 s), imprimée en base64 dans le journal."""
    import base64, io
    tiles = [Image.open(t).convert("RGB").resize((640, 360)) for t in thumbs]
    rows = []
    for g in st["goals"][:4]:
        row = []
        for dtc in (-13, -6, 0, 2):
            f, t = tl.src(g["at"] / 1000)
            fr = OUT / f"cs_{len(rows)}_{dtc}.jpg"
            try: frame_at(f, t + dtc, fr); row.append(Image.open(fr).convert("RGB").resize((320, 180)))
            except Exception: row.append(Image.new("RGB", (320, 180)))
        rows.append(row)
    sheet = Image.new("RGB", (1280, 360 + 180 * len(rows)), "black")
    sheet.paste(tiles[0], (0, 0)); sheet.paste(tiles[1], (640, 0))
    for i, row in enumerate(rows):
        for j, im in enumerate(row): sheet.paste(im, (320 * j, 360 + 180 * i))
    buf = io.BytesIO(); sheet.save(buf, "JPEG", quality=70)
    print("PLANCHE-DEBUT\n" + base64.b64encode(buf.getvalue()).decode() + "\nPLANCHE-FIN", flush=True)


# ---------------------------------------------------------------- textes
def hms(s):
    s = int(max(0, s)); h, m, x = s // 3600, (s % 3600) // 60, s % 60
    return f"{h}:{m:02d}:{x:02d}" if h else f"{m:02d}:{x:02d}"


def texts(st, tl, kick, half2, summary_len, ngoals, mid):
    title_base = f"{st['team']} - {st['opp']}" if st["home"] else f"{st['opp']} - {st['team']}"
    top = sorted(st["scorers"].items(), key=lambda x: -x[1])
    gk = (st["summ"].get("gk") or {})
    head = [f"{st['team']} {st['score']['us']} – {st['score']['them']} {st['opp']} · {st['res'].capitalize()}",
            f"{st['date_txt']} · {st['venue']} · {st['comp']}", ""]
    if top: head.append("⚽ Buteurs : " + ", ".join(f"{n} {k}" for n, k in top))
    if gk.get("name"): head.append(f"🧤 Gardien : {gk['name']}" + (f" ({gk.get('arrets')} arrêts)" if gk.get("arrets") is not None else ""))
    head += [f"📊 Toutes les stats du match : {SITE}#stats-{mid}", ""]
    # chapitres du match complet (YouTube : 1er à 00:00, au moins 3, 10 s d'écart minimum)
    ch, last = [("00:00", "Avant-match")], -99
    def add(t, label):
        nonlocal last
        if t is None or t - last < 10 or t < 10: return
        ch.append((hms(t), label)); last = t
    add(tl.pos(kick), "Coup d'envoi")
    for g in st["timeline"]:
        if half2 and g["at"] / 1000 >= half2 and not any(c[1] == "2e mi-temps" for c in ch):
            add(tl.pos(half2) or None, "2e mi-temps")
        t = tl.pos(g["at"] / 1000)
        if t is not None:
            add(t - 10, (f"⚽ {g['us']}-{g['them']} {g['who']}" if g["ours"] else f"🥅 {g['us']}-{g['them']} {st['opp']}"))
    full_desc = "\n".join(head + ["Chapitres :"] + [f"{a} {b}" for a, b in ch] +
                          ["", "Handball Club de Lille · convivialité, mixité, sportivité", "#handball #lille #HBCL"])
    sum_desc = "\n".join(head + [f"Tous les buts du {st['team']} en {round(summary_len / 60)} min.", "",
                                 "Handball Club de Lille · convivialité, mixité, sportivité", "#handball #lille #HBCL"])
    return {"full": (title_base, full_desc), "summary": (f"{title_base} - Résumé", sum_desc)}


# ---------------------------------------------------------------- YouTube
def yt_token():
    r = requests.post("https://oauth2.googleapis.com/token", data={
        "client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
        "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"}, timeout=30)
    r.raise_for_status(); return r.json()["access_token"]


def yt_upload(tok, f, title, desc, thumb, recorded):
    meta = {"snippet": {"title": title[:100], "description": desc[:4900], "categoryId": "17", "defaultLanguage": "fr", "tags": ["handball", "Lille", "HBCL"]},
            "status": {"privacyStatus": "private", "selfDeclaredMadeForKids": False},
            "recordingDetails": {"recordingDate": recorded}}
    size = os.path.getsize(f)
    r = requests.post("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,recordingDetails",
                      headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json; charset=UTF-8",
                               "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)}, data=json.dumps(meta), timeout=60)
    r.raise_for_status(); up = r.headers["Location"]
    chunk, pos = 64 * 1024 * 1024, 0
    with open(f, "rb") as fh:
        while pos < size:
            data = fh.read(chunk); end = pos + len(data) - 1
            for attempt in range(5):
                try:
                    rr = requests.put(up, headers={"Authorization": f"Bearer {tok}", "Content-Range": f"bytes {pos}-{end}/{size}"}, data=data, timeout=600)
                    break
                except requests.RequestException as e:
                    log("envoi interrompu, nouvel essai", e); time.sleep(5 * (attempt + 1))
            else:
                raise RuntimeError("Envoi YouTube impossible")
            if rr.status_code in (200, 201): vid = rr.json()["id"]; break
            if rr.status_code != 308: raise RuntimeError(f"YouTube : {rr.status_code} {rr.text[:300]}")
            pos = end + 1
            log(f"envoi {f.name} : {pos * 100 // size} %")
    if thumb:
        with open(thumb, "rb") as th:
            t = requests.post(f"https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId={vid}",
                              headers={"Authorization": f"Bearer {tok}", "Content-Type": "image/jpeg"}, data=th.read(), timeout=120)
        if not t.ok: log("miniature refusée (chaîne non vérifiée ?)", t.status_code, t.text[:200])
    return vid


def yt_link_descriptions(tok, full_id, sum_id, texts_):
    """Ajoute dans chaque description le lien vers l'autre vidéo."""
    for vid, (title, desc), other, label in ((full_id, texts_["full"], sum_id, "▶️ Le résumé"), (sum_id, texts_["summary"], full_id, "▶️ Le match complet")):
        body = {"id": vid, "snippet": {"title": title[:100], "categoryId": "17", "description": f"{label} : https://youtu.be/{other}\n\n{desc}"[:4900]}}
        requests.put("https://www.googleapis.com/youtube/v3/videos?part=snippet", headers={"Authorization": f"Bearer {tok}"}, json=body, timeout=60)


# ---------------------------------------------------------------- un match
def process(base, mid, dry, height, job=None):
    def step(txt, **kw):
        log("—", txt)
        if job and not dry: base.update("ytjobs", job, {"step": txt, "updatedAt": int(time.time() * 1000), **kw})

    OUT.mkdir(parents=True, exist_ok=True)
    step("Lecture du match")
    st = match_story(base, mid)
    if not st["first"]: raise RuntimeError("Aucune action saisie sur ce match")
    cfg = base.get("config", "site") or {}
    channel = cfg.get("twitch") or "hbclille"
    # estimation du coup d'envoi : 1re action moins son temps de jeu
    e0 = st["evs"][0]
    kick = e0["at"] / 1000 - ((e0.get("sec") or 0) if e0.get("half", 1) == 1 else 0)   # sec = temps de jeu écoulé
    kick = min(kick, st["first"]) - 30
    e2 = next((e for e in st["evs"] if e.get("half") == 2), None)
    half2 = e2["at"] / 1000 - (e2.get("sec") or 0) if e2 else None
    end = st["last"] + 60
    step("Recherche de l'archive Twitch")
    vods = find_vods(channel, kick - 120, end)
    if not vods: raise RuntimeError(f"Aucune archive Twitch ne couvre le match sur twitch.tv/{channel} (archives activées ? moins de 7 jours ?)")
    step(f"Téléchargement de {len(vods)} archive(s) Twitch")
    parts = []
    for v in vods:
        f = download(v, height)
        a = max(0, kick - 60 - v["ts"]); b = min(probe(f)["dur"], end - v["ts"])
        if b - a > 5: parts.append({"file": f, "ts": v["ts"], "a": a, "b": b})
    tl = Timeline(parts)
    step("Montage du match complet")
    full = build_full(tl, OUT / "match_complet.mp4")
    step("Montage du résumé")
    # image de fond des miniatures : au milieu du match
    # fond des miniatures : une action de jeu (quelques secondes avant un but du milieu du match), pas la pause
    gs = [g for g in st["goals"] if tl.src(g["at"] / 1000 - 5)[0]]
    g = gs[len(gs) // 2] if gs else None
    bf, bt = tl.src(g["at"] / 1000 - 5) if g else (parts[0]["file"], (parts[0]["a"] + parts[0]["b"]) / 2)
    bgf = frame_at(bf, bt, OUT / "fond.jpg")
    th_card = thumbnail(st, bgf, "RÉSUMÉ", f"Tous les buts · Handball Club de Lille · {st['comp'].split('– ')[-1]}", OUT / "carte.jpg")
    summ, ng = build_summary(st, tl, th_card, OUT / "resume.mp4")
    slen = probe(summ)["dur"]
    th_full = thumbnail(st, bgf, "MATCH COMPLET", f"Handball Club de Lille · {st['comp']}", OUT / "miniature_match.jpg")
    th_sum = thumbnail(st, bgf, f"RÉSUMÉ · {max(1, round(slen / 60))} MIN", f"Tous les buts · Handball Club de Lille · {st['comp'].split('– ')[-1]}", OUT / "miniature_resume.jpg")
    T = texts(st, tl, kick + 30, half2, slen, ng, mid)
    (OUT / "textes.json").write_text(json.dumps(T, ensure_ascii=False, indent=2))
    log("Titre :", T["full"][0]); log(T["full"][1])
    if dry:
        contact_sheet(st, tl, [th_full, th_sum])
        step("Essai terminé (rien n'est envoyé)"); return None
    step("Envoi sur YouTube : match complet")
    tok = yt_token()
    rec = dt.datetime.fromtimestamp(st["first"], dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    full_id = yt_upload(tok, full, *T["full"], th_full, rec)
    step("Envoi sur YouTube : résumé", fullId=full_id)
    tok = yt_token()
    sum_id = yt_upload(tok, summ, *T["summary"], th_sum, rec)
    yt_link_descriptions(tok, full_id, sum_id, T)
    now = int(time.time() * 1000)
    vids = [v for v in (st["m"].get("videos") or []) if v.get("kind") not in ("full", "capsule")]
    vids += [{"title": "", "kind": "full", "url": f"https://youtu.be/{full_id}", "at": now},
             {"title": "", "kind": "capsule", "url": f"https://youtu.be/{sum_id}", "at": now}]
    base.update("matches", mid, {"videos": vids})
    step("Publié (en privé)", status="done", fullId=full_id, summaryId=sum_id, doneAt=now)
    return full_id, sum_id


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--match", help="identifiant du match (sinon : les demandes en attente)")
    ap.add_argument("--dry-run", action="store_true", default=os.environ.get("DRY_RUN") == "1")
    ap.add_argument("--height", type=int, default=int(os.environ.get("MAX_HEIGHT", 1080)))
    a = ap.parse_args()
    base = Base(dry=a.dry_run)
    if a.match:
        process(base, a.match, a.dry_run, a.height); return
    if not base.db:
        log("Pas de clé Firebase : rien à faire en dehors du mode essai"); return
    jobs = [j for j in base.all("ytjobs") if j.get("status") == "requested"]
    log(f"{len(jobs)} demande(s) en attente")
    for j in jobs[:1]:  # une à la fois (durée)
        base.update("ytjobs", j["id"], {"status": "running", "startedAt": int(time.time() * 1000), "step": "Démarrage"})
        try:
            process(base, j.get("matchId") or j["id"], False, a.height, job=j["id"])
        except Exception as e:
            log("ÉCHEC", e)
            base.update("ytjobs", j["id"], {"status": "error", "error": str(e)[:500], "updatedAt": int(time.time() * 1000)})
            raise


if __name__ == "__main__":
    main()
