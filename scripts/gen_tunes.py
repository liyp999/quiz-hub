# -*- coding: utf-8 -*-
"""生成 16 首原创无版权轻音乐（数学合成，无第三方素材）。

依赖（仅生成时需要，运行时不需要）：
    pip install numpy lameenc

运行：
    PYTHONPATH=<上述依赖目录> python scripts/gen_tunes.py

输出到 public/audio/tune-*.mp3，单声道 32kHz / 64kbps，每首约 46 秒。
合成音色为程序化钢琴/电钢/氛围垫 + 轻打击，均为数学波形，不含任何现有录音。
"""
import math
import os
import struct
import sys

try:
    import numpy as np
    import lameenc
except ImportError as exc:  # pragma: no cover
    sys.stderr.write("需要 numpy 与 lameenc：pip install numpy lameenc\n")
    raise

SR = 32000
DURATION = 46.0  # 秒
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'audio')

# 每首的配方：调式根音(midi)、音阶、和弦级数、音色、速度(拍/秒)、编曲密度
# scale: major / minor / pentatonic(大调五声) / dorian
SCALE_INTERVALS = {
    'major': [0, 2, 4, 5, 7, 9, 11],
    'minor': [0, 2, 3, 5, 7, 8, 10],
    'pentatonic': [0, 2, 4, 7, 9],
    'dorian': [0, 2, 3, 5, 7, 9, 10],
}

# id, 文件名, 根音midi, 调式, 和弦级数(0-based), 音色, 拍速, 密度
SONGS = [
    ('a1', 'tune-morning-light',  60, 'major',      [0, 5, 3, 4], 'piano', 1.6, 0.9),
    ('a2', 'tune-rice-fragrance', 62, 'major',      [0, 4, 5, 3], 'piano', 1.8, 1.0),
    ('a3', 'tune-summer-breeze',  57, 'major',      [0, 3, 4, 5], 'piano', 1.5, 0.85),
    ('a4', 'tune-night-piano',    55, 'minor',      [0, 5, 3, 4], 'piano', 1.3, 0.75),
    ('a5', 'tune-deep-string',    53, 'minor',      [0, 4, 5, 2], 'strings', 1.2, 0.7),
    ('a6', 'tune-sweet-air',      64, 'major',      [0, 4, 3, 5], 'bell', 1.9, 1.0),
    ('a7', 'tune-slow-talk',      60, 'pentatonic', [0, 3, 4, 1], 'piano', 1.4, 0.8),
    ('a8', 'tune-latin-step',     62, 'dorian',     [0, 5, 2, 4], 'pluck', 2.1, 1.05),
    ('b1', 'tune-only-one',       59, 'minor',      [0, 4, 5, 3], 'piano', 1.5, 0.85),
    ('b2', 'tune-city-love',      61, 'major',      [0, 3, 4, 5], 'bell', 1.7, 0.9),
    ('b3', 'tune-untold',         57, 'minor',      [0, 5, 3, 4], 'piano', 1.3, 0.7),
    ('b4', 'tune-our-song',       60, 'major',      [0, 4, 5, 3], 'strings', 1.4, 0.8),
    ('b5', 'tune-hero-beat',      55, 'dorian',     [0, 2, 5, 4], 'pluck', 2.2, 1.05),
    ('b6', 'tune-fallen-leaves',  53, 'minor',      [0, 5, 2, 4], 'piano', 1.2, 0.7),
    ('b7', 'tune-bridge',         58, 'pentatonic', [0, 3, 4, 1], 'strings', 1.6, 0.9),
    ('b8', 'tune-sunshine',       63, 'major',      [0, 4, 3, 5], 'bell', 1.8, 0.95),
]

# 确定性伪随机（不依赖随机种子，保证每次生成一致）
def _hash01(*parts):
    h = 2166136261
    for p in parts:
        for ch in str(p):
            h ^= ord(ch)
            h = (h * 16777619) & 0xFFFFFFFF
    return h / 0xFFFFFFFF


def midi_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def adsr(n, attack, decay, sustain, release, sr=SR):
    a = max(1, int(attack * sr))
    d = max(1, int(decay * sr))
    r = max(1, int(release * sr))
    s = max(0, n - a - d - r)
    env = np.concatenate([
        np.linspace(0, 1, a, endpoint=False),
        np.linspace(1, sustain, d, endpoint=False),
        np.full(s, sustain),
        np.linspace(sustain, 0, r),
    ])
    if len(env) < n:
        env = np.pad(env, (0, n - len(env)))
    return env[:n]


def tone(freq, dur, timbre, seed):
    n = int(dur * SR)
    if n <= 0:
        return np.zeros(0, dtype=np.float32)
    t = np.arange(n, dtype=np.float32) / SR
    # 轻微失谐与颤音，避免电子味
    vib = 1.0 + 0.0015 * np.sin(2 * np.pi * 5.0 * t + seed)
    phase = 2 * np.pi * freq * t * vib
    if timbre == 'piano':
        wave = (np.sin(phase) + 0.42 * np.sin(2 * phase) * np.exp(-3.0 * t)
                + 0.18 * np.sin(3 * phase) * np.exp(-6.0 * t))
        env = adsr(n, 0.006, min(0.9, dur * 0.45), 0.12, min(0.7, dur * 0.5))
    elif timbre == 'strings':
        wave = (np.sin(phase) + 0.3 * np.sin(2 * phase) + 0.12 * np.sin(4 * phase))
        env = adsr(n, 0.35, 0.4, 0.85, 0.7)
    elif timbre == 'bell':
        wave = (np.sin(phase) + 0.5 * np.sin(2.76 * phase) * np.exp(-4.0 * t)
                + 0.22 * np.sin(5.4 * phase) * np.exp(-8.0 * t))
        env = adsr(n, 0.004, min(1.2, dur * 0.5), 0.05, min(1.0, dur * 0.6))
    else:  # pluck
        wave = (np.sin(phase) + 0.34 * np.sin(2 * phase) * np.exp(-5.0 * t)
                + 0.15 * np.sin(3 * phase) * np.exp(-9.0 * t))
        env = adsr(n, 0.003, min(0.7, dur * 0.4), 0.08, min(0.5, dur * 0.4))
    return (wave * env).astype(np.float32)


def build(song):
    key, fname, root, scale, prog, timbre, bps, density = song
    intervals = SCALE_INTERVALS[scale]
    rng = lambda a, b, tag: _hash01(key, tag, a, b)
    total = int(DURATION * SR)
    buf = np.zeros(total, dtype=np.float32)
    beat = 1.0 / bps
    bar = beat * 4

    # 和弦：每级取音阶内三音(根/三/五) + 上方八度根
    chords = []
    for deg in prog:
        base = root + intervals[deg % len(intervals)]
        chord = [base]
        idx = intervals.index(deg % len(intervals)) if deg % len(intervals) in intervals else 0
        chord.append(base + intervals[(idx + 2) % len(intervals)])
        chord.append(base + intervals[(idx + 4) % len(intervals)])
        chords.append(chord)

    # 1) 和弦垫（长音铺底）
    for bi, chord in enumerate(chords):
        start = bi * bar
        while start < DURATION:
            for j, note in enumerate(chord):
                seg = tone(midi_hz(note - 12), min(bar + 0.3, DURATION - start), 'strings', bi * 3 + j)
                i = int(start * SR)
                if i + len(seg) <= total:
                    buf[i:i + len(seg)] += seg * 0.09
            start += bar * len(chords)

    # 2) 分解和弦主旋律
    step = beat / 2  # 八分音符
    pos = 0.0
    k = 0
    while pos < DURATION - 1.0:
        chord = chords[(int(pos / bar)) % len(chords)]
        picked = chord[k % len(chord)] + (12 if (k // len(chord)) % 3 == 2 else 0)
        dur = min(step * 1.9, DURATION - pos)
        seg = tone(midi_hz(picked), dur, timbre, k)
        i = int(pos * SR)
        if i + len(seg) <= total:
            buf[i:i + len(seg)] += seg * (0.20 * density)
        # 偶尔加一个高音点缀
        if rng(k, 1, 'acc') < 0.16 * density:
            hi = chord[(k + 1) % len(chord)] + 12
            s2 = tone(midi_hz(hi), min(step, DURATION - pos - 0.05), 'bell', k + 97)
            j = int((pos + step * 0.5) * SR)
            if j + len(s2) <= total:
                buf[j:j + len(s2)] += s2 * 0.10
        pos += step
        k += 1

    # 3) 轻低音（每小节根音）
    pos = 0.0
    m = 0
    while pos < DURATION - 1.5:
        chord = chords[(int(pos / bar)) % len(chords)]
        seg = tone(midi_hz(chord[0] - 24), min(bar * 0.9, DURATION - pos), 'pluck', m + 200)
        i = int(pos * SR)
        if i + len(seg) <= total:
            buf[i:i + len(seg)] += seg * 0.16
        pos += bar
        m += 1

    # 4) 极轻的自噪声底噪（磁带感）
    noise = np.random.default_rng(abs(hash(key)) % (2 ** 32)).normal(0, 1, total).astype(np.float32)
    # 低通：滑动均值
    kernel = np.ones(24, dtype=np.float32) / 24.0
    noise_lp = np.convolve(noise, kernel, mode='same')
    buf += noise_lp * 0.006

    # 淡入淡出
    fi = int(1.2 * SR)
    fo = int(2.0 * SR)
    buf[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
    buf[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)

    # 归一化
    peak = float(np.max(np.abs(buf))) or 1.0
    buf = buf * (0.82 / peak)
    pcm = (buf * 32767).astype('<i2').tobytes()

    enc = lameenc.Encoder()
    enc.set_bit_rate(64)
    enc.set_in_sample_rate(SR)
    enc.set_channels(1)
    enc.set_quality(2)
    mp3 = enc.encode(pcm) + enc.flush()
    return mp3


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for song in SONGS:
        key, fname = song[0], song[1]
        data = build(song)
        path = os.path.join(OUT_DIR, fname + '.mp3')
        with open(path, 'wb') as f:
            f.write(data)
        print(f'{fname}.mp3  {len(data)/1024:.0f} KB')


if __name__ == '__main__':
    main()
