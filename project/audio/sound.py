#!/usr/bin/env python3
"""Render a short's whole soundtrack from one data file: original SFX + an original score + the final mix.

    python audio/sound.py work/<name>/sound.json            # -> work/<name>/audio/mix.wav, stems, cues.md
    python audio/sound.py work/<name>/sound.json --only sfx  # re-render one part (sfx | music), reuse the cached other

Everything is synthesized in numpy/scipy (dsp.py, instruments.py, sfx_gen.py): no samples, no licences, no AI audio.
The voice is gain only. Music is ducked under the words (keyed from words.json, not the audio), levelled per section
relative to the voice, and the master is brought to the target loudness through a 4x-oversampled look-ahead limiter.

sound.json (paths relative to the json file):
{
  "duration": 12.0,                                   # seconds: the composition's frames / 30
  "voice": "voice/voice.wav", "words": "voice/words.json",   # optional (no voice -> music + sfx only)
  "mix": {"lufs": -15, "music_db": 3, "sfx_db": -6, "duck_db": -3},
  "music": {
    "bpm": 116, "key": "Bb", "seed": 3,
    "sections": [ {"start": 0, "end": 3.7, "style": "march", "level": 0}, {"start": 3.7, "end": 7.7, "style": "bouncy"}, ... ],
    "hits": [ {"t": 3.7, "kind": "sting"}, {"t": 10.0, "kind": "cymbal"} ]
  },
  "sfx": [ {"t": 3.7, "kind": "whoosh", "dur": 0.7}, {"t": 4.5, "kind": "cheer", "dur": 1.6, "pan": 0.2}, ... ]
}
Music styles: march, bouncy, tension, gentle, hold, silence. Hits: stab, sting, button, cymbal, timpani, triangle.
SFX kinds and their parameters: see REG below (python audio/sound.py --list prints them).
Levels: every SFX kind has a default level in LU relative to the voice (an event's loudest 400 ms, a bed's
integrated loudness); "level" on an event overrides it; mix.sfx_db is added on top of all of them.
"""
import argparse
import json
import os
import subprocess
import sys
import time

import numpy as np
from scipy import ndimage, signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dsp import (SR, ns, tt, st, dbg, rng, lp, hp, bp, pan, place, fades, widen, make_ir, convolve_st, colored,  # noqa: E402
                 read_wav, write_wav, integrated, momentary, momentary_max, short_term, lra, true_peak)
import sfx_gen as G  # noqa: E402
import instruments as I  # noqa: E402


def log(*a):
    print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)


# ====================================================================== SFX
# each generator: (event dict, rng) -> (signal mono or stereo, anchor in s = the moment inside the sound that lands on t)
def _whoosh(e, r):
    d = e.get("dur", 0.6); pk = e.get("peak", d * 0.5)
    return widen(G.whoosh(d, r, pk, e.get("lo", 350), e.get("hi", 2200), 0.8, 0.2, 0.15), r, 11, 0.8), pk


def _flash(e, r):
    d = 0.75
    y = G.whoosh(d, r, 0.33, 500, 4200, 0.9, 0.09, 0.4)
    t = tt(d)
    boom = np.where(t > 0.33, np.exp(-(t - 0.33) / 0.12) * np.sin(2 * np.pi * 62 * (t - 0.33)), 0) * 0.8
    return widen(y + boom, r, 12, 0.9), 0.33


def _cheer(e, r):
    d = e.get("dur", 2.0); n = ns(d); t = np.arange(n) / SR
    out = np.zeros((2, n))
    for v in range(e.get("people", 20)):
        kid = v % 6 == 5
        base = r.uniform(270, 340) if kid else (r.uniform(105, 160) if v % 2 else r.uniform(180, 250))
        h = G.hurrah(r, base * r.uniform(0.97, 1.05), 1.3 if kid else (1.0 if v % 2 else 1.15), kid)
        place(out, pan(lp(h, 4000, 1) * r.uniform(0.35, 1.0), r.uniform(-0.9, 0.9)), r.uniform(0.05, max(0.1, d * 0.45)))
    env = np.interp(t, [0, 0.2 * d, 0.5 * d, d], [0.0, 1.0, 0.75, 0.0])
    out += G.applause(d, r, 36, env) * 0.9
    return fades(out, 0.03, 0.4), 0.0


def _applause(e, r):
    d = e.get("dur", 2.0); t = tt(d)
    return G.applause(d, r, e.get("people", 30), np.interp(t, [0, 0.15 * d, 0.6 * d, d], [0, 1, 0.8, 0])), 0.0


def _murmur(e, r):
    d = e.get("dur", 4.0); n = ns(d); out = np.zeros((2, n))
    for v in range(e.get("voices", 12)):
        k = r.uniform()
        base, sc = ((r.uniform(95, 140), r.uniform(0.95, 1.05)) if k < 0.45 else
                    (r.uniform(175, 235), r.uniform(1.12, 1.2)) if k < 0.85 else (r.uniform(260, 330), r.uniform(1.25, 1.35)))
        y = G.babble(d, r, base, sc, r.uniform(3.6, 4.8), r.uniform(0.55, 0.8), fmax=3400)
        out += pan(lp(y, r.uniform(2200, 3600), 1) * r.uniform(0.3, 1.0), r.uniform(-0.85, 0.85))
    return fades(out, 0.25, 0.6), 0.0


def _crowd_vox(kinds, spread):
    def g(e, r):
        out = np.zeros((2, ns(1.0)))
        for k in kinds[: e.get("n", len(kinds))]:
            o = G.oof(r, k) if k != "whoa" else G.whoa(r, dur=r.uniform(0.35, 0.5))
            place(out, pan(o * r.uniform(0.45, 1.0), r.uniform(-0.85, 0.85)), min(abs(r.normal(0.04, spread)), 0.45))
        return out, 0.0
    return g


def _steps(e, r):
    """footsteps from t for dur s at rate steps/s (a person ~1.6-2/s); hard = boots on wood (0..1)"""
    d = e.get("dur", 2.0); rate = e.get("rate", 1.8); out = np.zeros((2, ns(d + 0.4)))
    k = 0
    while k / rate < d:
        s = G.boot(r, e.get("hard", 0.6)) if e.get("boots") else G.stroll_step(r, r.uniform(0.3, 0.8))
        place(out, pan(s * r.uniform(0.8, 1.0), e.get("pan", 0.0) + r.uniform(-0.1, 0.1)), k / rate + r.normal(0, 0.008))
        k += 1
    return out, 0.0


def _bed(fn):
    def g(e, r):
        d = e.get("dur", 4.0)
        return fades(fn(d, r, e), min(0.5, d / 4), min(0.8, d / 4)), 0.0
    return g


def _pop(e, r):
    d = 0.12; t = tt(d); f = e.get("f", 900)
    y = np.sin(2 * np.pi * f * t * (1 + 1.5 * np.exp(-t / 0.01))) * np.exp(-t / 0.025)
    return fades(y + 0.3 * bp(r.standard_normal(len(t)), 1500, 6000, 1) * np.exp(-t / 0.004), 0.0005, 0.02), 0.0


def _boing(e, r):
    d = e.get("dur", 0.55); t = tt(d); f0 = e.get("f", 180)
    f = f0 * (1 + 0.9 * np.exp(-t / 0.06)) * (1 + 0.05 * np.sin(2 * np.pi * 14 * t) * np.exp(-t / 0.25))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * 0.35))
    return fades(y, 0.001, 0.05), 0.0


def _thud(e, r):
    d = 0.5; t = tt(d)
    y = np.sin(2 * np.pi * 70 * t * (1 + 0.6 * np.exp(-t / 0.02))) * np.exp(-t / 0.09)
    y += 0.35 * lp(r.standard_normal(len(t)), 900) * np.exp(-t / 0.03)
    return fades(y, 0.0005, 0.05), 0.0


def _hum(e, r):
    """mains/motor hum with a fan hiss (microwave, fridge, server): f = fundamental, dur, wobble"""
    d = e.get("dur", 2.0); t = tt(d); f0 = e.get("f", 120.0)
    y = sum(np.sin(2 * np.pi * f0 * k * t + r.uniform(0, 6.28)) / k ** 1.3 for k in range(1, 7))
    y *= 1 + 0.08 * np.sin(2 * np.pi * e.get("wobble", 0.7) * t)
    y = y * 0.5 + 0.25 * bp(r.standard_normal(len(t)), 600, 3500, 1)
    return fades(y, 0.06, 0.15), 0.0


def _beep(e, r):
    """electronic beeps: n beeps of f Hz, gap s apart (phones, routers, microwaves finishing)"""
    n, f0, gap, L = e.get("n", 1), e.get("f", 1800.0), e.get("gap", 0.16), e.get("len", 0.09)
    out = np.zeros(ns(n * gap + L + 0.05))
    for k in range(n):
        t = tt(L); y = np.sign(np.sin(2 * np.pi * f0 * t)) * 0.35 + 0.65 * np.sin(2 * np.pi * f0 * t)
        y = lp(y * np.minimum(1, np.minimum(t / 0.004, (L - t) / 0.01)), 5000, 1)
        out[ns(k * gap): ns(k * gap) + len(y)] += y[: len(out) - ns(k * gap)]
    return out, 0.0


def _glitch(e, r):
    """digital stutter: chopped, bit-crushed bursts and pitch-jumping tones (a broken signal). dur, density"""
    d = e.get("dur", 0.8); n = ns(d); out = np.zeros(n); t = 0.0
    while t < d - 0.02:
        L = r.uniform(0.015, 0.07); k = ns(L); i = ns(t)
        kind = r.uniform()
        if kind < 0.45:
            seg = np.sign(np.sin(2 * np.pi * r.choice([220, 440, 880, 1320, 2640]) * np.arange(k) / SR))
        else:
            seg = np.round(r.standard_normal(k) * 2) / 2      # bit-crushed noise
        seg = seg * r.uniform(0.3, 1.0)
        out[i: i + k] += seg[: max(0, n - i)]
        t += L * r.uniform(1.0, 1.0 + 1.0 / max(0.2, e.get("density", 1.0)))
    return fades(lp(out, 7000, 1), 0.002, 0.03), 0.0


def _note(fn):
    def g(e, r):
        return fn(e, r), 0.0
    return g


# kind: (generator, default level LU vs voice, "event" | "bed", description)
REG = {
    "whoosh": (_whoosh, -14, "event", "camera move / crossfade swish. dur, peak (s into the sound that lands on t), lo, hi"),
    "flash": (_flash, -10, "event", "reverse swell + low whoomp into a white flash (t = the flash frame)"),
    "cheer": (_cheer, -8, "event", "a crowd's hurrahs + applause. dur, people"),
    "applause": (_applause, -12, "event", "clapping. dur, people"),
    "murmur": (_murmur, -24, "bed", "crowd chatter under a scene. dur, voices"),
    "oofs": (_crowd_vox(["oof", "oof", "ugh", "oh", "oof", "ow", "ugh", "oof", "oh", "oof"], 0.08), -12, "event", "people landing / getting hit. n"),
    "whoas": (_crowd_vox(["whoa"] * 9, 0.06), -12, "event", "people startled. n"),
    "oof": (lambda e, r: (G.oof(r, e.get("v", "oof")), 0.0), -12, "event", "one person: v = oof | ugh | oh | ow"),
    "steps": (_steps, -20, "bed", "footsteps. dur, rate (steps/s), boots (bool), hard, pan"),
    "breeze": (_bed(lambda d, r, e: G.breeze(d, r, e.get("amount", 1.0), 0.18, 900)), -28, "bed", "outdoor air. dur, amount"),
    "birds": (_bed(lambda d, r, e: pan(G.bird_chirps(d, r, e.get("density", 0.5), e.get("bird", "sparrow")), e.get("pan", -0.3))), -30, "bed", "birdsong. dur, density, bird = sparrow | blackbird"),
    "crickets": (_bed(lambda d, r, e: widen(G.crickets(d, r, 3), r, 9, 1.0)), -32, "bed", "evening crickets. dur"),
    "water": (_bed(lambda d, r, e: G.water_bed(d, r, e.get("close", 1.0))), -22, "bed", "river / lapping water. dur, close (0..1)"),
    "bubbles": (_bed(lambda d, r, e: G.bubbles(d, r, e.get("rate", 20))), -20, "bed", "bubbling. dur, rate"),
    "creak": (lambda e, r: (G.creak(e.get("dur", 0.8), r), 0.0), -14, "event", "wood creak. dur"),
    "clink": (lambda e, r: (G.clink(r), 0.0), -18, "event", "small metal clink"),
    "rattle": (lambda e, r: (G.rattle(e.get("dur", 0.6), r, heavy=e.get("heavy", False)), 0.0), -16, "event", "chain / metal rattle. dur, heavy"),
    "snap": (lambda e, r: (G.bolt_snap(r), 0.0), -6, "event", "something metal snapping (crack + ringing halves)"),
    "wood_crack": (lambda e, r: (G.wood_crack(r), 0.0), -6, "event", "timber splintering crack + boom"),
    "timber_tear": (lambda e, r: (G.timber_tear(r, e.get("dur", 0.8)), e.get("dur", 0.8)), -8, "event", "huge creak + splintering that PEAKS on t. dur"),
    "splash": (lambda e, r: (G.splash_big(r), 0.0), -4, "event", "big splash into water"),
    "hammer": (lambda e, r: (G.hammer_hit(r, e.get("big", 1.0)), 0.0), -8, "event", "hammer blow on wood. big"),
    "thump": (lambda e, r: (G.push_thump(r), 0.0), -16, "event", "soft body push / pat"),
    "thud": (_thud, -10, "event", "heavy low thud (a fall, a door, a landing)"),
    "squeak": (lambda e, r: (G.swing_squeak(r, e.get("a", 1.0)), 0.0), -18, "event", "rusty hinge / swing squeak"),
    "flag": (_bed(lambda d, r, e: G.flag_flutter(d, r)), -28, "bed", "cloth flapping. dur"),
    "pop": (_pop, -14, "event", "cartoon pop (a reveal, an idea). f"),
    "boing": (_boing, -12, "event", "cartoon boing (a jump, a bounce). dur, f"),
    "hum": (_hum, -18, "bed", "electric hum + fan hiss (microwave, fridge, machine). dur, f (Hz), wobble"),
    "beep": (_beep, -16, "event", "electronic beeps (phone, router, microwave done). n, f, gap, len"),
    "glitch": (_glitch, -12, "event", "digital stutter / broken signal (tech going wrong). dur, density"),
    "cymbal": (_note(lambda e, r: I.cymbal(0.7, r)), -12, "event", "cymbal crash"),
    "triangle": (_note(lambda e, r: I.triangle(0.6, r)), -18, "event", "triangle ting (an idea, a sparkle)"),
    "timpani": (_note(lambda e, r: I.timpani(I.m2f(e.get("midi", 41)), 0.8, r)), -10, "event", "timpani hit. midi"),
}


def render_sfx(events, dur, v_ref, sfx_db, cue_log):
    N = ns(dur)
    out, send = np.zeros((2, N)), np.zeros(N)
    for i, e in enumerate(sorted(events, key=lambda e: e["t"])):
        if e["kind"] not in REG:
            raise SystemExit(f"sfx: unknown kind '{e['kind']}' (python audio/sound.py --list)")
        fn, lvl, kind, _ = REG[e["kind"]]
        r = rng(int(e.get("seed", 1000 + i * 17)))
        x, anchor = fn(e, r)
        x = np.asarray(x, float)
        x = pan(x, e.get("pan", 0.0)) if x.ndim == 1 else x
        level = e.get("level", lvl) + sfx_db
        cur = momentary_max(x) if kind == "event" and x.shape[1] >= ns(0.4) else (
            momentary_max(np.pad(x, ((0, 0), (0, ns(0.45))))) if kind == "event" else integrated(x))
        if np.isfinite(cur):
            x = x * dbg(v_ref + level - cur)
        if e.get("lpf"):
            x = lp(x, e["lpf"], 1)
        t0 = e["t"] - anchor
        place(out, x, t0)
        if e.get("reverb", 0.15) > 0:
            G._place_mono(send, e.get("reverb", 0.15) * x.mean(0), t0)
        cue_log.append((e["t"], e["kind"], level, e.get("note", "")))
    out += 0.55 * convolve_st(send, make_ir(1.1, 77, pre=0.01, hf=1.6, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6)]))[:, :N]
    out = hp(out, 25, 2)
    end = ns(dur - 0.12)
    out[:, end:] *= np.linspace(1, 0, N - end)[None, :] ** 2
    return out


# ====================================================================== MUSIC
KEYS = {"C": 0, "Db": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "Gb": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}
MAJ = [0, 2, 4, 5, 7, 9, 11]
DEG = {"I": 0, "ii": 1, "iii": 2, "IV": 3, "V": 4, "vi": 5}
PROG = {"march": ["I", "IV", "V", "I"], "bouncy": ["I", "vi", "IV", "V"], "gentle": ["I", "iii", "IV", "I"],
        "tension": ["V", "V", "V", "V"], "hold": ["I", "IV", "I", "V"]}
F = I.m2f


class Score:
    def __init__(self, dur, cfg):
        self.N = ns(dur)
        self.out = np.zeros((2, self.N))
        self.bpm = cfg.get("bpm", 116)
        self.Q = 60.0 / self.bpm
        self.root = 46 + KEYS[cfg.get("key", "Bb")] - 10   # tonic near Bb2 (MIDI 46), so any key sits in tuba range
        self.R = rng(cfg.get("seed", 3))
        self.cues = []
        self.motif = self._motif()

    def r(self):
        return rng(int(self.R.integers(1 << 30)))

    def add(self, x, t, p=0.0, g=1.0):
        x = np.asarray(x, float)
        place(self.out, pan(x, p) if x.ndim == 1 else x, t, g)

    def chord(self, deg):
        d = DEG[deg]
        return [self.root + MAJ[(d + k) % 7] + 12 * ((d + k) // 7) for k in (0, 2, 4)]

    def _motif(self):
        """a 2-bar tune: rhythm cells of eighths, pitches walk the scale and land on chord tones on strong beats"""
        cells = [[1, 1, 2], [2, 2], [1, 1, 1, 1], [3, 1], [2, 1, 1], [4]]
        notes, deg = [], 4
        for bar in range(2):
            beat = 0
            while beat < 8:
                cell = cells[int(self.R.integers(len(cells)))]
                for L in cell:
                    if beat >= 8:
                        break
                    step = int(self.R.choice([-2, -1, -1, 1, 1, 2, 0]))
                    deg = int(np.clip(deg + step, 0, 9))
                    if beat % 4 == 0:
                        deg = min((0, 2, 4, 7, 9), key=lambda c: abs(c - deg))
                    notes.append((bar * 8 + beat, min(L, 8 - beat), deg))
                    beat += L
        notes[-1] = (notes[-1][0], notes[-1][1], 0)   # end on the tonic
        return notes

    def melody(self, t_bar, bars, fn, vel, octave=24, transpose=0):
        for b0 in range(0, bars, 2):
            for (e8, L, deg) in self.motif:
                if b0 + e8 // 8 >= bars:
                    continue
                m = self.root + octave + MAJ[deg % 7] + 12 * (deg // 7) + transpose
                t = t_bar + (b0 * 8 + e8) * self.Q / 2
                if fn == "glock":
                    self.add(I.glock(F(m), vel * self.R.uniform(0.9, 1.05), self.r()), t, 0.25)
                elif fn == "musicbox":
                    self.add(I.musicbox(F(m), vel * self.R.uniform(0.9, 1.05), self.r()), t, 0.2)
                elif fn == "fife":
                    self.add(I.fife(F(m), L * self.Q / 2 * 0.9, vel, self.r()), t, 0.15)
                else:
                    self.add(I.vibes(F(m), vel, self.r()), t, 0.2)

    def section(self, a, b, style, gain=1.0):
        if style == "silence":
            return
        Q, bar = self.Q, 4 * self.Q
        bars = max(1, int(round((b - a) / bar)))
        prog = PROG.get(style, PROG["march"])
        mark = self.out.copy()
        for k in range(bars):
            t, c = a + k * bar, self.chord(prog[k % 4])
            if style == "march":
                for beat in range(4):
                    self.add(I.brass(F(c[0] - 12 if beat % 2 == 0 else c[2] - 12 - (12 if c[2] - 12 > 50 else 0)), 0.28, 0.6, self.r(), "tuba"), t + beat * Q, -0.1)
                    for j, m in enumerate(c):
                        self.add(I.brass(F(m + 12), 0.14, 0.38, self.r(), "horn", scoop=-12), t + beat * Q + Q / 2 + 0.004 * j, 0.3 - 0.12 * j)
                for s, v in enumerate([3, 0, 1, 1, 2, 0, 1, 0, 3, 0, 1, 1, 2, 0, 1, 0]):
                    if v:
                        self.add(I.snare({1: 0.3, 2: 0.55, 3: 0.6}[v] * self.R.uniform(0.93, 1.05), self.r()), t + s * Q / 4, 0.05, 0.8)
            elif style == "bouncy":
                for beat in range(4):
                    self.add(I.pluck(F(c[0] - 12 + (7 if beat % 2 else 0)), 0.7, self.r(), 0.5), t + beat * Q, -0.15)
                    if beat % 2:
                        self.add(I.brush(0.5, self.r()), t + beat * Q, 0.1)
            elif style == "gentle":
                self.add(I.pad([F(m + 12) for m in c], bar + 0.3, 0.45, self.r()), t)
                for s in range(8):
                    self.add(I.vibes(F(c[s % 3] + 24 + (12 if s % 4 == 3 else 0)), 0.35, self.r()), t + s * Q / 2, 0.3 if s % 2 else -0.3)
            elif style == "tension":
                self.add(I.timpani(F(self.root + 7 - 12), 0.75, self.r()), t)
                self.add(I.brass(F(c[0]), bar * 0.95, 0.35, self.r(), "soft"), t, 0.0)
            elif style == "hold":
                self.add(I.pad([F(m + 12) for m in c], bar + 0.3, 0.4, self.r(), att=1.0), t)
        if style == "tension":
            for tt_, v in I.snare_roll(a, b - 0.05, 0.15, 0.7, self.r()):
                self.add(I.snare(v, self.r(), dur=0.14, buzz=True), tt_, 0.05)
        if style in ("march", "bouncy"):
            self.melody(a, bars, "glock" if style == "march" else "musicbox", 0.5)
        # hard edges: whatever this section rang past its end is cut with a short fade (no smear into the next)
        e = ns(b)
        if e < self.N:
            tail = self.out[:, e:] - mark[:, e:]
            k = min(ns(0.08), tail.shape[1])
            tail[:, :k] *= np.linspace(1, 0, k)[None, :]
            tail[:, k:] = 0
            self.out[:, e:] = mark[:, e:] + tail
        if gain != 1.0:
            s0 = ns(a)
            self.out[:, s0:e] = mark[:, s0:e] + (self.out[:, s0:e] - mark[:, s0:e]) * gain
        self.cues.append((a, f"{style} ({bars} bars at {self.bpm} bpm)"))

    def hit(self, t, kind):
        c = self.chord("I")
        if kind in ("stab", "sting"):
            for j, m in enumerate(c + [c[0] + 12]):
                self.add(I.brass(F(m + 12), 0.22, 0.8, self.r(), "stab", scoop=-15), t, (j - 1.5) / 4)
            self.add(I.brass(F(c[0] - 12), 0.3, 0.8, self.r(), "tuba"), t, -0.1)
        if kind in ("sting", "cymbal"):
            self.add(I.cymbal(0.5, self.r(), dur=1.4), t, 0.0)
        if kind == "button":
            self.add(I.brass(F(c[0] - 12), 0.25, 0.8, self.r(), "tuba"), t, -0.1)
            self.add(I.glock(F(c[0] + 36), 0.6, self.r()), t, 0.3)
        if kind == "timpani":
            self.add(I.timpani(F(self.root - 12), 0.85, self.r()), t)
        if kind == "triangle":
            self.add(I.triangle(0.6, self.r()), t, 0.3)
        self.cues.append((t, f"hit: {kind}"))


# ====================================================================== MIX
def speech_spans(words, merge=0.3):
    sp = []
    for w in words:
        s, e = float(w["s"]), float(w["e"])
        if sp and s - sp[-1][1] < merge:
            sp[-1][1] = max(sp[-1][1], e)
        else:
            sp.append([s, e])
    return sp


def duck_curve(spans, N, depth, pre=0.08, post=0.12, att=0.07, rel=0.45):
    ctrl = 1000
    nc = int(N / SR * ctrl) + 2
    va = np.zeros(nc)
    for s, e in spans:
        va[max(0, int((s - pre) * ctrl)): int((e + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    env, e = np.zeros(nc), 0.0
    for i in range(nc):
        e += (va[i] - e) * (ka if va[i] > e else kr)
        env[i] = e
    return np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, depth * env)


def limiter(x, ceil_db=-1.2, look=0.003, rel=0.08):
    """4x-oversampled peak detection, look-ahead min filter, one-pole release, centred smoothing"""
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g1 = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    g2 = g1.copy()
    idx = np.flatnonzero(g1 < 1.0)
    if len(idx):
        kr = 1 - np.exp(-1 / (rel * SR))
        gap = ns(rel * 8)
        brk = np.flatnonzero(np.diff(idx) > gap)
        for a, b_ in zip(np.concatenate([[idx[0]], idx[brk + 1]]), np.concatenate([idx[brk], [idx[-1]]])):
            e = min(n, b_ + gap)
            seg, out, g = g1[a:e], np.empty(e - a), 1.0
            for k in range(len(seg)):
                g = min(seg[k], g + (1 - g) * kr)
                out[k] = g
            g2[a:e] = out
    g3 = np.minimum(ndimage.uniform_filter1d(g2, 2 * La + 1, mode="nearest"), 1.0)
    return x * g3[None, :], g3


def lufs(x):
    v = integrated(x)
    return float(v) if np.isfinite(v) else -99.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec", nargs="?")
    ap.add_argument("--only", choices=["sfx", "music"])
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    if a.list or not a.spec:
        print("SFX kinds (default level LU vs voice, type):")
        for k, (_, lvl, kind, desc) in REG.items():
            print(f"  {k:<12} {lvl:+4d} {kind:<5}  {desc}")
        print("music styles: march, bouncy, tension, gentle, hold, silence; hits: stab, sting, button, cymbal, timpani, triangle")
        return
    t0 = time.time()
    base = os.path.dirname(os.path.abspath(a.spec))
    S = json.load(open(a.spec))
    dur = float(S["duration"])
    N = ns(dur)
    mx = {"lufs": -15.0, "music_db": 3.0, "sfx_db": -6.0, "duck_db": -3.0, "music_under_voice": -13.0, **S.get("mix", {})}
    out_dir = os.path.join(base, S.get("out", "audio"))
    cache = os.path.join(out_dir, "_cache")
    os.makedirs(cache, exist_ok=True)

    # ---- voice
    words = json.load(open(os.path.join(base, S["words"]))) if S.get("words") else []
    if S.get("voice"):
        x, sr = read_wav(os.path.join(base, S["voice"]))
        if sr != SR:
            raise SystemExit(f"voice must be {SR} Hz (got {sr}): ffmpeg -i in.wav -ar {SR} -ac 1 voice.wav")
        v1 = x[0] if x.shape[0] == 1 else x.mean(0)
        v = np.zeros(N); v[: min(N, len(v1))] = v1[:N]
        if len(v1) > N + ns(0.05):
            log(f"WARNING: voice is {len(v1) / SR:.2f} s but duration is {dur:.2f} s: the end is cut")
        v = st(v)
        v_ref = lufs(v)
    else:
        v, v_ref = np.zeros((2, N)), -23.0
    log(f"voice {v_ref:.1f} LUFS, {len(words)} words")

    def cached(name, fn):
        p = os.path.join(cache, name + ".npy")
        if os.path.exists(p) and a.only and a.only != name:
            log("cache", name)
            return np.load(p).astype(np.float64)
        y = fn()
        np.save(p, np.asarray(y, np.float32))
        return y

    # ---- music
    M = S.get("music")
    cues_music = []

    def mk_music():
        sc = Score(dur, M)
        for s in M.get("sections", []):
            sc.section(float(s["start"]), float(s["end"]), s.get("style", "march"))
        for h in M.get("hits", []):
            sc.hit(float(h["t"]), h["kind"])
        cues_music.extend(sc.cues)
        return sc.out
    m = cached("music", mk_music) if M else np.zeros((2, N))
    if M:
        spans = speech_spans(words)
        m = m * dbg(duck_curve(spans, N, mx["duck_db"]))[None, :]
        # level each section to (voice + music_under_voice + music_db + section level) LU
        curve = np.zeros(N)
        for s in M.get("sections", []):
            seg = slice(ns(s["start"]), ns(s["end"]))
            Lm, Lv = lufs(m[:, seg]), lufs(v[:, seg]) if S.get("voice") else v_ref
            Lv = Lv if Lv > -70 else v_ref
            curve[seg] = (Lv + mx["music_under_voice"] + mx["music_db"] + s.get("level", 0.0) - Lm) if Lm > -70 else 0.0
        curve = ndimage.uniform_filter1d(curve, ns(0.15), mode="nearest")
        m = m * dbg(curve)[None, :]
        end = ns(dur - 0.03)
        m[:, end:] *= np.linspace(1, 0, N - end)[None, :]
        # music-bus peak control: stings and section downbeats may sit up to 15 dB over the music's loudness, no more
        # (otherwise the master limiter ducks the voice on every hit)
        m, _ = limiter(m, ceil_db=lufs(m) + 15.0, look=0.002, rel=0.12)

    # ---- sfx
    cues_sfx = []
    s_st = cached("sfx", lambda: render_sfx(S.get("sfx", []), dur, v_ref, mx["sfx_db"], cues_sfx))

    # ---- master
    mix0 = v + m + s_st
    G_ = mx["lufs"] - lufs(mix0)
    for it in range(6):
        y, g3 = limiter(mix0 * dbg(G_))
        L = lufs(y)
        if abs(L - mx["lufs"]) < 0.03:
            break
        G_ += mx["lufs"] - L
    y = fades(y, 0.0, 0.03)
    write_wav(os.path.join(out_dir, "mix.wav"), y)
    for nm, st_ in (("voice", v), ("music", m), ("sfx", s_st)):
        write_wav(os.path.join(out_dir, f"stem_{nm}.wav"), st_ * dbg(G_))
    I_, TP, LRA_ = lufs(y), true_peak(y), lra(y)
    grdb = -20 * np.log10(g3)
    gr = float(grdb.max())
    gr1, gr2 = float((grdb > 1).mean() * 100), float((grdb > 2).mean() * 100)
    log(f"mix: {I_:.1f} LUFS, true peak {TP:.1f} dBTP, LRA {LRA_:.1f} LU, max limiter GR {gr:.1f} dB, {N / SR:.3f} s")

    # ---- cue sheet
    L_ = [f"# Soundtrack cue sheet ({os.path.basename(base)})", "",
          f"- mix.wav: {I_:.1f} LUFS integrated, {TP:.1f} dBTP, LRA {LRA_:.1f}, {dur:.3f} s, 48 kHz stereo 24-bit",
          f"- stems at mix gain: voice {lufs(v * dbg(G_)):.1f}, music {lufs(m * dbg(G_)):.1f}, sfx {lufs(s_st * dbg(G_)):.1f} LUFS; "
          f"master gain {G_:+.1f} dB, limiter max GR {gr:.1f} dB; GR > 1 dB on {gr1:.2f} % and > 2 dB on {gr2:.2f} % of the time "
          f"({'fine: brief transients' if gr2 < 0.5 else 'TOO HOT: find the stem that peaks there and lower it at the source'})",
          f"- mix rules: music {mx['music_under_voice'] + mx['music_db']:+.0f} LU under the voice (ducked {mx['duck_db']} dB while words play), "
          f"SFX defaults {mx['sfx_db']:+.0f} dB", "", "| time s | frame | cue |", "|---|---|---|"]
    rows = [(t, f"music: {d}") for t, d in cues_music] + [(t, f"sfx: {k} ({lv:+.0f} LU){' - ' + n if n else ''}") for t, k, lv, n in cues_sfx]
    for t, d in sorted(rows):
        L_.append(f"| {t:.2f} | {round(t * 30)} | {d} |")
    if not cues_music and M:
        L_.append("| | | (music from cache: run without --only to list its cues) |")
    open(os.path.join(out_dir, "cues.md"), "w").write("\n".join(L_) + "\n")
    log(f"wrote {out_dir}/mix.wav, stems, cues.md in {time.time() - t0:.0f} s")


if __name__ == "__main__":
    main()
