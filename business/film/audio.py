"""Metropol Business reklam filmi – özgün müzik, ses efektleri ve miks.
Tüm sesler burada sıfırdan sentezlenir; dışarıdan örnek/lisanslı ses kullanılmaz.
Kullanım:
  python3 audio.py music            -> music.wav, sfx.wav
  python3 audio.py mix vo.wav       -> mix.wav (seslendirmeye göre müzik kısılır)
"""
import sys, json, os
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
DUR = 30.0
N = int(SR * DUR)
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def t_(d): return np.arange(int(SR * d)) / SR
def place(buf, x, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= len(buf): return
    x = x[: len(buf) - i]
    if x.ndim == 1:
        l, r = np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)
        buf[i:i + len(x), 0] += x * gain * l * 1.414
        buf[i:i + len(x), 1] += x * gain * r * 1.414
    else:
        buf[i:i + len(x)] += x * gain
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)
def env(n, a, d, s=1.0, r=0.0):
    e = np.ones(n) * s
    A = int(a * SR); R = int(r * SR); D = int(d * SR)
    if A: e[:A] = np.linspace(0, 1, A)
    if D: e[A:A + D] = np.linspace(1, s, len(e[A:A + D]))
    if R: e[-R:] *= np.linspace(1, 0, R)
    return e
def saw(f, d, det=0.0):
    t = t_(d); y = np.zeros_like(t)
    for k in range(1, int(9000 / f)):
        y += np.sin(2 * np.pi * f * (1 + det) * k * t + k) / k
    return y * 0.6
def reverb(x, sec=2.6, mix=0.35, pre=0.02):
    n = int(sec * SR); tt = np.arange(n) / SR
    out = np.zeros((len(x) + n - 1, 2))
    for c in range(2):
        ir = rng.standard_normal(n) * np.exp(-tt * 6.9 / sec)
        ir = lp(ir, 6500); ir[: int(pre * SR)] = 0; ir /= np.sqrt(np.sum(ir ** 2))
        src = x[:, c] if x.ndim == 2 else x
        out[:, c] = signal.fftconvolve(src, ir)[: len(out)]
    dry = np.zeros_like(out); dry[: len(x)] = x if x.ndim == 2 else np.stack([x, x], 1)
    return dry * (1 - mix) + out * mix

# ---------------- MÜZİK ----------------
BPM = 96; BEAT = 60 / BPM; BAR = BEAT * 4
# Dm – Bb – F – C (i–VI–III–VII), sonda F majörde çözülüm
PROG = [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [41, 53, 57, 60, 65], [48, 55, 60, 64, 67]]
def chord_at(b): return PROG[b % 4]

def music():
    mus = np.zeros((N + SR * 4, 2))
    nb = int(np.ceil(DUR / BAR))
    for b in range(nb):
        t0 = b * BAR; ch = chord_at(b)
        if t0 >= 24.0: ch = [41, 48, 57, 60, 65, 69]
        # pad
        d = BAR + 0.6
        pad = sum(saw(hz(m), d, det) for m in ch[1:] for det in (-0.004, 0.004))
        cut = 900 + 2600 * min(1, t0 / 20)
        pad = lp(pad, cut) * env(len(pad), 0.5, 0.1, 1, 0.6)
        lvl = 0.05 if t0 < 5 else 0.065
        place(mus, pad, t0, lvl, pan=-0.2); place(mus, np.roll(pad, 400), t0, lvl, pan=0.2)
        # sub
        sub = np.sin(2 * np.pi * hz(ch[0] - 12) * t_(d)) * env(int(d * SR), 0.3, 0.1, 1, 0.5)
        place(mus, sub, t0, 0.16)
        if 4.6 <= t0 < 24.0 or (t0 < 24 and t0 + BAR > 5):
            # 8'lik bas
            for k in range(8):
                tt = t0 + k * BEAT / 2
                if tt < 5.0 or tt >= 24.0: continue
                d2 = BEAT / 2
                x = saw(hz(ch[0] - 12), d2) ; x = lp(x, 500 + 600 * (k % 2)) * env(int(d2 * SR), 0.004, d2 * 0.8, 0.0)
                place(mus, np.tanh(x * 2) * 0.5, tt, 0.22)
        # arpej (pluck) 10 sn'den sonra
        for k in range(16):
            tt = t0 + k * BEAT / 4
            if tt < 9.9 or tt >= 24.0: continue
            m = ch[1:][[0, 2, 1, 3, 2, 4, 1, 3][k % 8] % (len(ch) - 1)] + 12 + (12 if tt > 17 and k % 4 == 3 else 0)
            dd = 0.32; tt2 = t_(dd); f = hz(m)
            x = (np.sin(2 * np.pi * f * tt2) + 0.35 * np.sin(4 * np.pi * f * tt2) + 0.12 * np.sin(6 * np.pi * f * tt2)) * np.exp(-tt2 * 14)
            place(mus, x, tt, 0.055 + (0.02 if tt > 17 else 0), pan=0.45 if k % 2 else -0.45)
        # davul
        for k in range(4):
            tt = t0 + k * BEAT
            if 5.6 <= tt < 24.0:
                if k in (0, 2) or (tt > 17 and k == 3):
                    d3 = 0.4; t3 = t_(d3); fr = 45 + 90 * np.exp(-t3 * 30)
                    kick = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t3 * 9)
                    place(mus, kick, tt, 0.38)
                if k in (1, 3) and tt >= 10:
                    n3 = rng.standard_normal(int(0.25 * SR)); clap = bp(n3, 900, 5000) * np.exp(-t_(0.25) * 22)
                    place(mus, clap, tt, 0.12)
            # hi-hat 16'lık
            for s in range(4):
                th = tt + s * BEAT / 4
                if th >= 24.0: continue
                if th < 5 and s % 2: continue
                hh = hp(rng.standard_normal(int(0.05 * SR)), 7000) * np.exp(-t_(0.05) * 90)
                place(mus, hh, th, (0.025 if th < 5 else 0.04) * (1.3 if s == 2 else 1), pan=0.3)
    # 24 sn: büyük final akoru (F maj)
    d = 6.2
    fin = sum(saw(hz(m), d, det) for m in [53, 57, 60, 65, 69, 72] for det in (-0.005, 0, 0.005))
    fin = lp(fin, 3200) * env(len(fin), 0.02, 0.4, 0.7, 2.5)
    place(mus, fin, 24.0, 0.045)
    place(mus, np.sin(2 * np.pi * hz(29) * t_(d)) * env(int(d * SR), 0.01, 1.5, 0.5, 2), 24.0, 0.25)
    # logo vuruşu sonrası parlak notalar
    for i, m in enumerate([77, 81, 84, 89]):
        tt2 = t_(2.5); f = hz(m)
        x = (np.sin(2 * np.pi * f * tt2) + 0.3 * np.sin(2 * np.pi * f * 2.01 * tt2)) * np.exp(-tt2 * 2.2)
        place(mus, x, 26.6 + i * 0.16, 0.04, pan=-0.4 + i * 0.27)
    mus = reverb(mus[: N + SR * 2], 2.8, 0.28)[:N]
    # 0–0.5 giriş ve 29–30 sönüm
    mus *= np.minimum(1, np.arange(N) / (0.6 * SR))[:, None]
    mus[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))[:, None] ** 1.5
    return mus

# ---------------- SES EFEKTLERİ ----------------
def whoosh(d, f0, f1, pan0=-0.8, pan1=0.8):
    n = int(d * SR); x = rng.standard_normal(n); out = np.zeros(n)
    seg = 512; fr = np.geomspace(f0, f1, n // seg + 1)
    for i in range(0, n, seg):
        c = fr[i // seg]; out[i:i + seg] = bp(x[max(0, i - 2048):i + seg], c * 0.6, min(c * 1.6, 20000))[-len(out[i:i + seg]):]
    e = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    y = out * e
    p = np.linspace(pan0, pan1, n)
    return np.stack([y * np.sqrt((1 - p) / 2), y * np.sqrt((1 + p) / 2)], 1) * 1.414
def bell(fs, d=1.2, dec=4):
    tt = t_(d); return sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * dec * (1 + i * 0.5)) for i, f in enumerate(fs))
def sfx(events):
    s = np.zeros((N + SR * 3, 2))
    for e in events:
        t, k = e['t'], e['k']
        if k == 'whip': place(s, whoosh(0.32, 300, 6000), t - 0.16, 0.5)
        elif k == 'swish': place(s, whoosh(0.28, 800, 7000, 0.6, -0.6), t - 0.12, 0.28)
        elif k == 'spin': place(s, whoosh(0.62, 200, 5000, -0.9, 0.9), t - 0.31, 0.45)
        elif k == 'tap':
            c = np.sin(2 * np.pi * 2600 * t_(0.03)) * np.exp(-t_(0.03) * 160) + 0.6 * np.sin(2 * np.pi * 180 * t_(0.03)) * np.exp(-t_(0.03) * 80)
            place(s, c, t, 0.35)
        elif k == 'blip':
            tt = t_(0.09); f = np.linspace(1300, 2100, len(tt)); x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-tt * 30)
            place(s, lp(x, 5000), t, 0.05, pan=0.3)
        elif k == 'pop':
            tt = t_(0.12); f = np.linspace(500, 1400, len(tt)); place(s, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 28), t, 0.16, pan=-0.3)
        elif k == 'ding': place(s, bell([hz(88), hz(88) * 2.76]) * 0.6, t, 0.16); place(s, bell([hz(95), hz(95) * 2.76]) * 0.6, t + 0.11, 0.14)
        elif k == 'chime': place(s, bell([hz(76), hz(81), hz(86), hz(88)], 2.0, 2.2), t, 0.1)
        elif k == 'rise':
            d = 1.5; tt = t_(d); x = bp(rng.standard_normal(len(tt)), 400, 9000) * (tt / d) ** 2
            x = x * np.exp(-np.maximum(0, tt - 1.2) * 20); place(s, x, t, 0.18)
        elif k in ('boom', 'big', 'hit'):
            d = 2.5; tt = t_(d); fr = 32 + 70 * np.exp(-tt * 12)
            b = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * (2.2 if k != 'boom' else 3))
            nz = lp(rng.standard_normal(len(tt)), 2500) * np.exp(-tt * 9)
            g = {'boom': 0.55, 'big': 0.6, 'hit': 0.7}[k]
            place(s, np.tanh(b * 1.5) + nz * 0.25, t, g)
            if k == 'big': place(s, whoosh(0.9, 150, 4000), t - 0.6, 0.35)
    s = reverb(s[: N + SR], 1.6, 0.18)[:N]
    return s

def save(name, x):
    x = np.clip(x, -1, 1); wavfile.write(os.path.join(HERE, name), SR, (x * 32767).astype(np.int16))

def mix(vo_path):
    _, mus = wavfile.read(os.path.join(HERE, 'music.wav')); _, fx = wavfile.read(os.path.join(HERE, 'sfx.wav'))
    sr, vo = wavfile.read(vo_path); assert sr == SR
    mus = mus / 32767; fx = fx / 32767; vo = vo / 32767
    if vo.ndim == 1: vo = np.stack([vo, vo], 1)
    vo = np.pad(vo, ((0, max(0, N - len(vo))), (0, 0)))[:N]
    # seslendirme varken müziği yumuşakça kıs (-9 dB), efektleri hafif kıs
    e = np.abs(vo).max(1); e = lp(e, 4); e = np.clip(e / (np.percentile(e[e > 1e-4], 90) + 1e-9), 0, 1)
    w = int(0.25 * SR); e = np.convolve((e > 0.06).astype(float), np.ones(w) / w, 'same')
    g = 1 - 0.65 * np.clip(e * 1.5, 0, 1)
    out = mus * g[:, None] + fx * (1 - 0.3 * np.clip(e, 0, 1))[:, None] + vo * 1.0
    save('mix.wav', out * 0.9 / max(1.0, np.abs(out).max() / 0.89))

if __name__ == '__main__':
    if sys.argv[1] == 'music':
        save('music.wav', music() * 0.9)
        ev = json.load(open(os.path.join(HERE, 'sfx.json')))
        save('sfx.wav', sfx(ev))
    else:
        mix(sys.argv[2])
