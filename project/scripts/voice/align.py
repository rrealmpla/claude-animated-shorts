"""Word timings for any voice.wav (your own recording, Kokoro, anything): faster-whisper word timestamps, snapped
onto the script's words so words.json carries the script's spelling and a time for every word.

    pip install faster-whisper        # first run downloads the model from Hugging Face
    python scripts/voice/align.py out/<name>/voice/voice.wav SCRIPT.md [--model small.en]

Then hand-check the hits that matter (`beats.py words.json`) and nudge any that are off: everything is timed to it.
"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import script_words, snap_to_script, save

ap = argparse.ArgumentParser()
ap.add_argument("wav"); ap.add_argument("script")
ap.add_argument("--model", default="small.en", help="tiny.en / base.en / small.en / medium.en (bigger = better timings, slower)")
ap.add_argument("--out", default=None)
a = ap.parse_args()
from faster_whisper import WhisperModel  # noqa: E402
script = script_words(open(a.script, encoding="utf-8").read())
model = WhisperModel(a.model, device="auto", compute_type="int8")
# decode ourselves (16 kHz mono float32): faster-whisper's PyAV decoder breaks across PyAV versions
import numpy as np, soundfile as sf  # noqa: E402
from scipy.signal import resample_poly  # noqa: E402
x, sr = sf.read(a.wav, dtype="float32", always_2d=True)
x = x.mean(1)
g = np.gcd(int(sr), 16000)
audio = resample_poly(x, 16000 // g, int(sr) // g).astype(np.float32)
segs, _info = model.transcribe(audio, word_timestamps=True, vad_filter=False, language="en",
                               initial_prompt=" ".join(script[:60]))  # prime with the script: names and numbers come out right
got = [{"w": w.word.strip(), "s": w.start, "e": w.end} for s in segs for w in (s.words or []) if w.word.strip()]
words = snap_to_script(got, script)
save(words, a.out or os.path.join(os.path.dirname(os.path.abspath(a.wav)), "words.json"))
