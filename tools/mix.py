# Soundtrack: Nicole's voice (+ the channel intro) over an original generated score and a generated storm bed → soundtrack.m4a (48 kHz stereo)
# python tools/mix.py <intro_at: start|tag> <total seconds>
# Score: felt-piano chords + soft pad in D major, 6-min loop made seamless by circular reverb; low-passed ~3.5 kHz, ~19 dB under the voice.
# Bed: rain on shingles, low wind gusts, distant surf, soft fire — all noise-built loops of different lengths, shaped by the story's beats.
import sys, json, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly
import imageio_ffmpeg

SR = 48000
INTRO_AT, TOTAL = sys.argv[1], float(sys.argv[2])
rng = np.random.default_rng(7)
db = lambda d: 10 ** (d / 20)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def rms(x): return np.sqrt(np.mean(x ** 2) + 1e-12)
def circ(x, n):   # make a filtered noise loop seamless: filter 3 copies, keep the middle one
    return x[n:2 * n]

# ——— voice + intro ———
tm = json.load(open('audio/timings.json'))
v, vsr = sf.read('audio/voice.wav', dtype='float32')
import os
if os.path.exists('audio/voice_b0.wav'):   # splice in the redone welcome (beat 0) and shift every later time
    v0, _ = sf.read('audio/voice_b0.wav', dtype='float32'); t0j = json.load(open('audio/timings_b0.json'))
    b1 = next(x['t'] for x in tm['marks'] if x.get('beat') == 1); d = len(v0) / vsr - b1
    v = np.concatenate([v0, v[int(b1 * vsr):]])
    tm['marks'] = [dict(x, t=round(x['t'] + d, 2)) for x in tm['marks'] if x.get('beat', 0) >= 1] + [dict(beat=0, t=0.0)]
    tm['paras'] = t0j['paras'] + [dict(p, a=round(p['a'] + d, 2), b=round(p['b'] + d, 2)) for p in tm['paras'] if p['beat'] >= 1]
v = resample_poly(v, SR, vsr).astype(np.float32)
it, isr = sf.read('audio/intro.wav', dtype='float32')
if it.ndim > 1: it = it.mean(1)
it = resample_poly(it, SR, isr).astype(np.float32)
v *= db(-20) / rms(v[v != 0] if np.any(v) else v); it *= db(-20) / rms(it[np.abs(it) > 1e-4])
LEAD = 3.0
tag = next((m['t'] for m in tm['marks'] if m.get('tag')), 0.0)
if INTRO_AT == 'start':
    voice = np.concatenate([np.zeros(int(LEAD * SR)), it, np.zeros(int(2.0 * SR)), v]); shift = LEAD + len(it) / SR + 2.0; ins = None
else:
    k = int(tag * SR); voice = np.concatenate([np.zeros(int(LEAD * SR)), v[:k], np.zeros(int(1.0 * SR)), it, np.zeros(int(2.0 * SR)), v[k:]]); shift = LEAD; ins = (tag, len(it) / SR + 3.0)
def T(t):   # voice-file time → soundtrack time
    return t + shift + (ins[1] if ins and t >= ins[0] else 0)
beats = {m['beat']: round(T(m['t']), 2) for m in tm['marks'] if 'beat' in m}
VEND = len(voice) / SR
json.dump(dict(beats=beats, voice_end=round(VEND, 2), total=TOTAL, intro=INTRO_AT, paras=[dict(p, a=round(T(p['a']), 2), b=round(T(p['b']), 2)) for p in tm['paras']]), open('audio/timeline.json', 'w'), indent=1)
print('beats', beats, 'voice ends', round(VEND / 60, 2), 'min')

# ——— score: 6-min loop ———
LOOP = 360; N = LOOP * SR; tt = np.arange(N) / SR
D = 293.66 / 2   # D3
def hz(semi): return D * 2 ** (semi / 12)
CH = [[0, 7, 12, 16, 19], [-3, 4, 9, 12, 16], [-7, 0, 5, 9, 12], [-5, 2, 7, 11, 14], [-10, 2, 5, 9, 14], [0, 7, 14, 16, 21]]   # D, Bm, G, A, Em9, Dadd9
score = np.zeros(N, np.float32)
def piano(f, dur, vel):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum((.6 ** h) * np.sin(2 * np.pi * f * (h + 1) * t * (1 + .0004 * h)) * np.exp(-t * (1.1 + h * .9)) for h in range(5))
    return (s * np.minimum(1, t / .012) * vel).astype(np.float32)
t0, ci = 1.0, 0
while t0 < LOOP:
    ch = CH[ci]; vel = .5 + .3 * rng.random()
    for j, s in enumerate(sorted(rng.choice(ch, size=rng.integers(2, 4), replace=False))):   # 2–3 notes, softly rolled
        a = int((t0 + j * (.08 + .1 * rng.random())) * SR) % N; p = piano(hz(s + 12), 7.0, vel * (.8 if j else 1)); idx = (a + np.arange(len(p))) % N; np.add.at(score, idx, p)
    if rng.random() < .4:   # a single high note answering
        a = int((t0 + 2.2 + rng.random()) * SR) % N; p = piano(hz(rng.choice(ch) + 24), 6.0, vel * .45); idx = (a + np.arange(len(p))) % N; np.add.at(score, idx, p)
    t0 += 4.5 + 2.5 * rng.random()
    if rng.random() < .45: ci = (ci + rng.choice([1, 2, 3])) % len(CH)
pad = np.zeros(N, np.float32); seg = LOOP / 18
for i in range(18):   # slow pad chord changes, each crossfading over 8 s, wrapping round the loop
    ch = CH[(i * 2) % len(CH)]; c = (i + .5) * seg; w = np.clip(1 - np.abs(((tt - c + LOOP / 2) % LOOP) - LOOP / 2) / (seg / 2 + 4), 0, 1) ** 1.5
    pad += w * sum(np.sin(2 * np.pi * hz(s) * tt * d) for s in ch[:3] for d in (1, 1.0035)).astype(np.float32) * .12
score = score * .6 + pad * .35
L3 = np.tile(score, 3); L3 = lp(L3, 3500, 4); score = circ(L3, N)
ir_n = int(4.5 * SR); ir = rng.standard_normal(ir_n) * np.exp(-np.arange(ir_n) / SR * 1.6); ir = lp(ir, 2500); ir /= np.sqrt(np.sum(ir ** 2))
def creverb(x, seed):   # circular convolution → the reverb tail wraps round, so the loop stays seamless
    r = np.random.default_rng(seed).permutation(len(ir)); h = np.zeros(N); h[:len(ir)] = ir * (1 + .05 * np.sin(r / 900))
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h), N).astype(np.float32)
scoreL = .55 * score + .45 * creverb(score, 1) * 1.6; scoreR = .55 * score + .45 * creverb(score, 2) * 1.6
sc = rms(scoreL); scoreL /= sc; scoreR /= sc

# ——— bed loops (prime-ish lengths so the layers never line up) ———
def noise_loop(sec, f, seed):
    n = int(sec * SR); x = np.random.default_rng(seed).standard_normal(3 * n).astype(np.float32); return circ(f(x), n)
def brown(x): return lp(np.cumsum(x) * .02 - lp(np.cumsum(x) * .02, 20), 600)
rainL = [noise_loop(173, lambda x: bp(x, 400, 6000) * .5 + lp(x, 1200) * .5, s) for s in (11, 12)]
for k, r in enumerate(rainL):   # drops on the shingles: soft, short, filtered ticks
    n = len(r); g = np.random.default_rng(30 + k); dr = np.zeros(n, np.float32); pos = g.integers(0, n, int(n / SR * 90)); dr[pos] = g.random(len(pos)) * 3
    dr = bp(np.tile(dr, 3), 900, 3500)[n:2 * n]; r += dr; r /= rms(r)
windL = [noise_loop(191, lambda x: lp(x, 380, 4), s) for s in (21, 22)]
for k, w in enumerate(windL):
    n = len(w); tt2 = np.arange(n) / SR; P = n / SR; gust = .55 + .45 * (.5 + .5 * np.sin(2 * np.pi * (3 * tt2 / P) + k)) * (.6 + .4 * np.sin(2 * np.pi * 7 * tt2 / P)); w *= gust.astype(np.float32); w /= rms(w)
surfL = []
for k, s in enumerate((31, 32)):
    x = noise_loop(211, lambda x: lp(x, 700, 2), s); n = len(x); tt2 = np.arange(n) / SR; ph = (tt2 / (211 / 17) + k * .3) % 1
    x *= (.35 + .65 * np.where(ph < .25, ph / .25, np.exp(-(ph - .25) * 3.5))).astype(np.float32); surfL.append(x / rms(x))
fireL = []
for k in range(2):
    n = int(157 * SR); g = np.random.default_rng(40 + k); c = np.zeros(n * 3, np.float32); pos = g.integers(0, n * 3, int(157 * 3 * 6)); c[pos] = g.random(len(pos)) ** 2
    c = bp(c, 600, 2500)[n:2 * n]; base = noise_loop(157, lambda x: lp(x, 250, 2), 50 + k); f = c / rms(c) * .5 + base / rms(base) * .5; fireL.append(f / rms(f))

# ——— envelopes (dB, keyed to the beats) ———
b = beats; VE = VEND
def env(keys):
    ks = np.array([k[0] for k in keys]); vs = np.array([k[1] for k in keys]); return lambda t: np.interp(t, ks, vs)
OFF = -90
e_rain = env([(0, -42), (b[2], -40), (b[2] + 60, -33), (b[6], -31), (b[7], -32), (VE, -32), (VE + 300, -30), (TOTAL - 30, -30), (TOTAL, OFF)])
e_wind = env([(0, -40), (b[1], -38), (b[6], -31), (b[7], -33), (b[7] + 240, -40), (VE + 120, -46), (TOTAL - 30, -47), (TOTAL, OFF)])
e_surf = env([(0, -36), (b[3], -40), (VE, -40), (VE + 300, -37), (TOTAL - 30, -37), (TOTAL, OFF)])
e_fire = env([(0, OFF), (b[3] - 10, OFF), (b[3] + 30, -44), (b[7], -45), (VE, -48), (VE + 600, -54), (VE + 1200, OFF), (TOTAL, OFF)])
e_score = env([(0, OFF), (6, -40), (VE, -40), (VE + 900, -62), (VE + 960, OFF), (TOTAL, OFF)])

# ——— render in 5-min blocks, pipe to ffmpeg ———
FF = imageio_ffmpeg.get_ffmpeg_exe()
p = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '192k', 'soundtrack.m4a'], stdin=subprocess.PIPE)
NT = int(TOTAL * SR); BL = 300 * SR
def take(loop, i0, n, off=0): return np.take(loop, np.arange(i0 + off, i0 + off + n), mode='wrap')
for i0 in range(0, NT, BL):
    n = min(BL, NT - i0); t = (i0 + np.arange(n)) / SR; out = np.zeros((n, 2), np.float32)
    vv = np.zeros(n, np.float32); a = min(len(voice), i0); bb = min(len(voice), i0 + n); vv[:bb - a] = voice[a:bb]
    for ch in (0, 1):
        out[:, ch] += vv
        out[:, ch] += take((scoreL, scoreR)[ch], i0, n) * db(e_score(t))
        out[:, ch] += take(rainL[ch], i0, n) * db(e_rain(t))
        out[:, ch] += take(windL[ch], i0, n) * db(e_wind(t))
        out[:, ch] += take(surfL[ch], i0, n) * db(e_surf(t))
        out[:, ch] += take(fireL[ch], i0, n) * db(e_fire(t))
    out = np.tanh(out * 1.4) / 1.4 * db(-1)   # soft limiter on the master
    p.stdin.write(out.astype('<f4').tobytes())
p.stdin.close(); p.wait()
print('soundtrack', TOTAL, 's')
