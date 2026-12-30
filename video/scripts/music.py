# يولّد الموسيقى الخلفية (عود هادي ونغمة ممتدة، مقام نهاوند على ري) من غير أي تسجيل خارجي، فمفيش حقوق لحد.
# python scripts/music.py <المدة بالثواني> <الملف.wav>
import sys, wave
import numpy as np

SR, DUR = 48000, float(sys.argv[1])
rng = np.random.default_rng(7)
N = int(SR * DUR)
dry, pad = np.zeros((N + SR * 6, 2)), np.zeros((N + SR * 6, 2))
hz = lambda semi: 146.83 * 2 ** (semi / 12)


def pluck(f, sec, bright=0.5):
    period = SR / f
    p, n = int(period), int(SR * sec)
    burst = rng.uniform(-1, 1, p)
    for _ in range(int(2 + 6 * (1 - bright))):
        burst = (burst + np.roll(burst, 1)) / 2
    burst -= burst.mean()
    burst /= np.abs(burst).max()
    out, line = np.empty(n), burst
    for i in range(0, n, p):
        out[i : i + p] = line[: min(p, n - i)]
        line = 0.996 * (0.5 * line + 0.5 * np.roll(line, 1))
    # ضبط النغمة للكسر اللي بيضيع في طول الموجة الصحيح (متوسط العينتين بيزوّد نص عينة)
    out = np.interp(np.arange(n) * (p + 0.5) / period, np.arange(n), out, right=0)
    out[-SR // 10 :] *= np.linspace(1, 0, SR // 10)
    out[:48] *= np.linspace(0, 1, 48)
    return out


def add(buf, at, x, gain, pan=0.0):
    i = int(at * SR)
    x = x[: max(0, len(buf) - i)]
    buf[i : i + len(x), 0] += x * gain * np.sqrt((1 - pan) / 2)
    buf[i : i + len(x), 1] += x * gain * np.sqrt((1 + pan) / 2)


BEAT = 0.9
CHORDS = [(0, 3, 7), (5, 8, 12), (-2, 2, 5), (0, 3, 7), (-4, 0, 3), (5, 8, 12), (7, 11, 14), (0, 3, 7)]
MELODY = [
    [(0, 12), (1.5, 14), (2, 15), (3, 14)], [(0, 12), (2, 8), (3, 10)],
    [(0, 10), (1, 8), (2, 7), (3, 5)], [(0, 7), (2.5, 3)],
    [(0, 8), (1.5, 10), (2, 12)], [(0, 17), (1, 15), (2, 14), (3, 12)],
    [(0, 11), (1.5, 14), (2.5, 12), (3, 11)], [(0, 12)],
]
bars = int(DUR / (4 * BEAT)) + 1
for b in range(bars):
    t0, chord = b * 4 * BEAT, CHORDS[b % 8]
    t = np.arange(int(SR * (4 * BEAT + 2.4))) / SR
    env = np.minimum(1, t / 1.6) * np.minimum(1, (t[-1] - t) / 2.2)
    for k, s in enumerate((chord[0] - 12, *chord)):
        for d, pan in ((-0.12, -0.6), (0.12, 0.6)):
            f = hz(s + d / 2)
            tone = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t) + 0.08 * np.sin(6 * np.pi * f * t)
            add(pad, t0, tone * env * (1 + 0.15 * np.sin(2 * np.pi * 0.17 * t + k)), 0.05, pan)
    for i, k in enumerate((0, 1, 2, 1)):
        add(dry, t0 + i * BEAT + rng.normal(0, 0.008), pluck(hz(chord[k] - (12 if i == 0 else 0)), 3, 0.3), 0.16, -0.25)
    if b % 16 >= 2:
        for at, s in MELODY[b % 8]:
            add(dry, t0 + at * BEAT + rng.normal(0, 0.012), pluck(hz(s), 3.2, 0.55), 0.24 * rng.uniform(0.85, 1), 0.2)

mix = dry + pad
n = SR * 3
ir = rng.normal(0, 1, (n, 2)) * np.exp(-np.arange(n) / SR * 2.4)[:, None]
size = 2 ** int(np.ceil(np.log2(len(mix) + n)))
freq = np.fft.rfftfreq(size, 1 / SR)
tilt = 1 / (1 + (freq / 2600) ** 2)
wet = np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], size) * np.fft.rfft(ir[:, c], size) * tilt, size)[: len(mix)] for c in (0, 1)], 1)
out = mix + wet * (0.45 * np.abs(mix).max() / np.abs(wet).max())
soft = 1 / (1 + (freq / 5200) ** 2)
out = np.stack([np.fft.irfft(np.fft.rfft(out[:, c], size) * soft, size)[:N] for c in (0, 1)], 1)
out[: SR * 2] *= np.linspace(0, 1, SR * 2)[:, None]
out[-SR * 4 :] *= np.linspace(1, 0, SR * 4)[:, None] ** 1.5
out = out / np.abs(out).max() * 0.8
with wave.open(sys.argv[2], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
