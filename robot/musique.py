"""HBCL · Musique des résumés (la même que sur le résumé de Mons), fabriquée à la volée à la bonne durée.

Morceau électro 128 BPM (Do – Sol – La m – Fa), libre de droits puisque synthétisé ici :
- intro calme pendant l'écran titre, montée (roulement + souffle) et le « drop » tombe pile sur le 1er but ;
- refrains / respirations pendant les buts ;
- fin plus posée sous la feuille de stats, puis fondu.
"""
import numpy as np
import scipy.io.wavfile as wavfile
import scipy.signal as sg

SR = 48000
BPM = 128
BEAT = 60 / BPM
BAR = 4 * BEAT          # 1,875 s


def synth(dur, out, intro_bars=6, outro_bars=8, seed=3):
    """Écrit un WAV stéréo 48 kHz de `dur` secondes. Intro = intro_bars mesures, fin = outro_bars mesures."""
    N = int(SR * dur)
    L = np.zeros(N, np.float32); R = np.zeros(N, np.float32)
    rng = np.random.default_rng(seed)

    def add(sig, t, g=1.0, pan=0.0):
        i = int(t * SR)
        if i >= N or i < 0: return
        s = sig[:N - i] * g
        L[i:i + len(s)] += s * (1 - pan) * 0.5; R[i:i + len(s)] += s * (1 + pan) * 0.5

    def env(n, a=0.003, d=0.2):
        t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)

    def lp(x, fc): b, a = sg.butter(2, fc / (SR / 2)); return sg.lfilter(b, a, x)
    def hp(x, fc): b, a = sg.butter(2, fc / (SR / 2), "high"); return sg.lfilter(b, a, x)
    def bp(x, lo, hi): b, a = sg.butter(2, [lo / (SR / 2), hi / (SR / 2)], "band"); return sg.lfilter(b, a, x)
    def note(m): return 440 * 2 ** ((m - 69) / 12)

    def saw(f, n, det=0.0):
        t = np.arange(n) / SR
        o = sum(2 * ((t * f * (1 + d)) % 1) - 1 for d in ([0] if det == 0 else [-det, 0, det]))
        return o / (1 if det == 0 else 3)

    def sq(f, n): t = np.arange(n) / SR; return np.sign(np.sin(2 * np.pi * f * t))

    # batterie
    n = int(0.4 * SR); t = np.arange(n) / SR
    K = (np.sin(2 * np.pi * np.cumsum(42 + 150 * np.exp(-t * 35)) / SR) * np.exp(-t * 8) + 0.3 * np.exp(-t * 200) * rng.standard_normal(n) * 0.2).astype(np.float32)
    n = int(0.25 * SR); t = np.arange(n) / SR
    CL = (bp(rng.standard_normal(n), 900, 6000) * np.exp(-t * 16) * 0.6).astype(np.float32)
    SN = (bp(rng.standard_normal(n), 1500, 9000) * np.exp(-t * 20) * 0.5 + 0.3 * np.sin(2 * np.pi * 200 * t) * np.exp(-t * 30)).astype(np.float32)
    n = int(0.05 * SR); t = np.arange(n) / SR
    H = (hp(rng.standard_normal(n), 8000) * np.exp(-t * 70) * 0.22).astype(np.float32)
    n = int(0.3 * SR); t = np.arange(n) / SR
    HO = (hp(rng.standard_normal(n), 7000) * np.exp(-t * 9) * 0.2).astype(np.float32)

    prog = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]; bassn = [36, 43, 45, 41]   # Do Sol La m Fa
    hooks = [[72, 74, 76, 79, 76, 74, 72], [71, 72, 74, 79, 74, 72, 71], [72, 74, 76, 81, 79, 76, 74], [69, 72, 74, 77, 76, 74, 72]]
    times = [0, 0.5, 1, 1.5, 2.5, 3, 3.5]; lens = [0.45, 0.45, 0.45, 0.9, 0.45, 0.45, 0.45]
    nb = int(dur / BAR) + 1
    out_start = max(intro_bars + 1, int((dur - outro_bars * BAR) / BAR + 0.5))   # 1re mesure de la feuille de stats

    def section(b):
        if b < intro_bars: return "intro"
        if b >= out_start: return "fin" if b >= out_start + outro_bars // 2 else "outro"
        k = (b - intro_bars) % 10
        return "break" if k >= 8 else "drop"

    side = np.ones(N, np.float32)
    for b in range(nb):
        t0 = b * BAR; sec = section(b); ch = prog[b % 4]
        n = int(BAR * SR)
        pad = sum(saw(note(m), n, 0.005) for m in ch + [ch[0] + 12]) / 4
        pad = lp(pad, 2600 if sec == "drop" else 1200) * (0.16 if sec not in ("break", "fin") else 0.22)
        e = np.minimum(1, np.arange(n) / (0.03 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.03 * SR))
        if sec == "intro" and b < 2: e = e * np.linspace(0.5 if b else 0, 1 if b else 0.5, n)   # le son monte doucement
        add((pad * e).astype(np.float32), t0, 1, -0.25); add((pad * e).astype(np.float32), t0, 1, 0.25)
        # arpège
        if sec != "intro" or b >= 2:
            arp = ch + [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[0] + 12, ch[1]]
            for s16 in range(16):
                n2 = int(BEAT / 4 * SR); a = lp(sq(note(arp[s16 % 8] + 12), n2), 4000) * env(n2, 0.002, 0.06)
                add((a * (0.07 if sec == "drop" else 0.1)).astype(np.float32), t0 + s16 * BEAT / 4, 1, 0.4 if s16 % 2 else -0.4)
        if sec in ("drop", "outro"):
            for q in range(4):
                tb = t0 + q * BEAT; add(K, tb, 1.0); i = int(tb * SR); dl = min(int(0.22 * SR), N - i)
                if dl > 0: side[i:i + dl] = np.minimum(side[i:i + dl], 0.3 + 0.7 * np.linspace(0, 1, dl) ** 0.7)
                if q in (1, 3): add(CL, tb, 0.8, 0.05); add(SN, tb, 0.5)
                for s in range(4): add(H, tb + s * BEAT / 4, 0.9 if s == 2 else 0.5, 0.3)
                add(HO, tb + BEAT / 2, 0.6, -0.2)
            for e8 in range(8):
                n2 = int(BEAT / 2 * SR * 0.85); m = bassn[b % 4] + (12 if e8 % 2 else 0)
                bs = lp(saw(note(m), n2) + 0.5 * sq(note(m) / 2, n2), 900) * env(n2, 0.003, 0.15)
                add((bs * 0.42).astype(np.float32), t0 + e8 * BEAT / 2)
            if sec == "drop":   # mélodie
                hk = hooks[b % 4]
                for tt, ll, m in zip(times, lens, hk):
                    n2 = int(ll * BEAT * SR); ld = lp(saw(note(m), n2, 0.006) + 0.4 * saw(note(m + 12), n2), 5000) * env(n2, 0.005, 0.35)
                    add((ld * 0.11).astype(np.float32), t0 + tt * BEAT, 1, -0.1); add((ld * 0.08).astype(np.float32), t0 + tt * BEAT + 0.012, 1, 0.3)
        else:
            for q in range(4): add(H, t0 + q * BEAT + BEAT / 2, 0.5 if sec != "intro" else 0.2 + 0.07 * b)
            if sec == "break": add(K, t0, 0.7)
        # roulement + souffle avant un drop
        if section(b + 1) == "drop" and sec != "drop":
            for s in range(16): add(SN, t0 + s * BAR / 16, 0.15 + 0.5 * s / 16)
            n2 = int(BAR * SR); tt = np.arange(n2) / SR
            add((hp(rng.standard_normal(n2), 2000) * (tt / BAR) ** 2 * 0.25).astype(np.float32), t0)
        if sec in ("drop", "outro") and section(b - 1) not in ("drop", "outro"):   # cymbale à l'arrivée
            n2 = int(1.8 * SR); tt = np.arange(n2) / SR
            add((hp(rng.standard_normal(n2), 4500) * np.exp(-tt * 2) * 0.3).astype(np.float32), t0)
    L *= 0.55 + 0.45 * side; R *= 0.55 + 0.45 * side
    mx = np.stack([L, R], 1)
    fo = min(N, int(3.5 * SR)); mx[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
    mx = np.tanh(mx / (np.abs(mx).max() + 1e-9) * 1.6) / np.tanh(1.6)
    wavfile.write(str(out), SR, (mx * 0.95 * 32767).astype(np.int16))
    return out


def lire(f):
    sr, x = wavfile.read(str(f))
    x = x.astype(np.float32) / 32768
    if x.ndim == 1: x = np.stack([x, x], 1)
    return sr, x


def mixer(voix_wav, musique_wav, out, zones, forcer=(), intro=0.0):
    """Mixage façon Mons : quand ça s'anime dans les commentaires (voix, cris, but), le son du live remonte
    et la musique baisse ; quand c'est calme, le live redescend et la musique reprend le dessus.
    zones : [(début, fin)] des extraits de match ; forcer : [(début, fin)] où le live doit être fort (les buts)."""
    sr, v = lire(voix_wav); _, m = lire(musique_wav)
    n = min(len(v), len(m)); v, m = v[:n], m[:n]
    hop = sr // 20                                    # trames de 50 ms
    nf = n // hop + 1
    mono = v.mean(1)
    b, a = sg.butter(2, [250 / (sr / 2), 3500 / (sr / 2)], "band")   # bande de la voix et des cris
    vb = sg.lfilter(b, a, mono)
    rms = np.sqrt(np.add.reduceat(vb ** 2, np.arange(0, n, hop))[:nf] / hop + 1e-12)
    db = 20 * np.log10(rms + 1e-9)
    db = np.convolve(db, np.ones(6) / 6, "same")     # lissage 300 ms
    inclip = np.zeros(nf, bool)
    for a_, b_ in zones: inclip[int(a_ * 20):int(b_ * 20)] = True
    ref = db[inclip] if inclip.any() else db
    thr = np.percentile(ref, 66)                      # au-dessus : ça s'anime
    anim = (db > thr) & inclip
    hold = 16                                         # on garde 0,8 s pour ne pas hacher la parole
    k = np.convolve(anim.astype(float), np.ones(hold), "full")[:nf] > 0
    anim = k & inclip
    for a_, b_ in forcer: anim[max(0, int(a_ * 20)):int(b_ * 20)] = True
    anim &= inclip
    # courbes de gain (attaque rapide, retour plus lent)
    def lisse(x, up, down):
        y = np.empty_like(x); c = x[0]
        for i, xi in enumerate(x):
            c += (xi - c) * (up if xi > c else down); y[i] = c
        return y
    voix = np.where(inclip, np.where(anim, 1.0, 0.16), 0.0)
    voix = lisse(voix, 0.45, 0.09)
    # niveau des commentaires : on vise le même volume d'un match à l'autre
    vr = np.sqrt(np.mean((v[np.repeat(anim, hop)[:n]] ** 2))) if anim.any() else np.sqrt(np.mean(v ** 2))
    gv = min(8.0, 0.17 / (vr + 1e-6))
    mr = np.sqrt(np.mean(m ** 2)) + 1e-6
    full, calme, sous = 0.15 / mr, 0.10 / mr, 0.04 / mr   # musique : écran titre/fin, live calme, live animé
    mus = np.where(inclip, np.where(anim, sous, calme), full)
    mus[:int(intro * 20)] *= 1.35                     # l'intro est plus clairsemée : on la pousse un peu
    mus = lisse(mus, 0.25, 0.06)
    t_f = np.arange(nf) * hop
    gvs = np.interp(np.arange(n), t_f, voix)[:, None] * gv
    gms = np.interp(np.arange(n), t_f, mus)[:, None]
    x = v * gvs + m * gms
    x = np.tanh(x * 1.1) / np.tanh(1.1) * 0.97         # limiteur doux
    wavfile.write(str(out), sr, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    return {"seuil_db": round(float(thr), 1), "anime_pct": round(100 * anim[inclip].mean(), 1) if inclip.any() else 0}
