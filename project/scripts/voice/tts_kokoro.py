"""Free local text to speech with Kokoro (82M, Apache-2.0, runs on CPU): voice.wav AND words.json in one go.
Word times come from the synthesizer itself (exact), so no alignment step is needed for this route.

    pip install kokoro soundfile          # Python 3.10-3.12; first run downloads the model from Hugging Face
    python scripts/voice/tts_kokoro.py work/<name>/SCRIPT.md work/<name>/voice --voice am_puck --speed 1.25

Voices (measured at speed 1.0): am_puck 3.7 words/s (light, playful), am_fenrir 3.6, af_heart 3.4 (Kokoro's best
quality), am_michael / bm_george 2.9 (slow for this format). Check `beats.py --stats` and adjust --speed.
"""
import argparse, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))

ap = argparse.ArgumentParser()
ap.add_argument("script"); ap.add_argument("outdir")
ap.add_argument("--voice", default="am_puck"); ap.add_argument("--speed", type=float, default=1.0)
a = ap.parse_args()
from kokoro import KPipeline  # noqa: E402
import soundfile as sf  # noqa: E402
from common import spoken_lines  # noqa: E402
prose = spoken_lines(open(a.script, encoding="utf-8").read())
pipe = KPipeline(lang_code=a.voice[0], repo_id="hexgrad/Kokoro-82M")
SR_K, GAP = 24000, 0.18                       # Kokoro's rate, breath between script lines (s)
parts, toks, t0 = [], [], 0.0
for line in prose:
    for r in pipe(line, voice=a.voice, speed=a.speed):
        audio = np.asarray(r.audio, dtype=np.float32)
        for t in r.tokens or []:
            if t.start_ts is not None and t.end_ts is not None and any(c.isalnum() for c in t.text):
                # tokens without whitespace after them belong to the next one ("Wi" "-" "Fi" -> "Wi-Fi")
                if toks and toks[-1]["glue"]:
                    toks[-1].update(w=toks[-1]["w"] + t.text, e=t0 + t.end_ts, glue=not t.whitespace)
                else:
                    toks.append({"w": t.text, "s": t0 + t.start_ts, "e": t0 + t.end_ts, "glue": not t.whitespace})
            elif toks and t.text in "-'\u2019" and not t.whitespace:
                toks[-1]["w"] += t.text; toks[-1]["glue"] = True
            elif toks:
                toks[-1]["glue"] = False   # sentence punctuation ends the word: never glue across it
        parts.append(audio); t0 += len(audio) / SR_K
    parts.append(np.zeros(int(SR_K * GAP), np.float32)); t0 += GAP
os.makedirs(a.outdir, exist_ok=True)
raw = os.path.join(a.outdir, "voice_24k.wav")
sf.write(raw, np.concatenate(parts), SR_K)
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-ar", "48000", "-ac", "1", os.path.join(a.outdir, "voice.wav")], check=True)
from common import script_words, snap_to_script, save  # noqa: E402
got = [{"w": t["w"], "s": t["s"], "e": t["e"]} for t in toks]
save(snap_to_script(got, script_words(open(a.script, encoding="utf-8").read())), os.path.join(a.outdir, "words.json"))
print("wrote", os.path.join(a.outdir, "voice.wav"))
