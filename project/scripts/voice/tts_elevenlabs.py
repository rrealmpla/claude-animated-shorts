"""Text to speech with ElevenLabs, one call: voice.wav + words.json (no separate alignment needed).

    ELEVENLABS_API_KEY=... python scripts/voice/tts_elevenlabs.py SCRIPT.md out/<name>/voice --voice <voice_id>

Picks one steady narrator delivery (stability 0.55). Writes voice.mp3 -> voice.wav (48 kHz mono, via ffmpeg),
words.json and alignment.json (the raw character timings). Needs Python 3.10+, ffmpeg; no pip packages.
"""
import argparse, base64, json, os, subprocess, sys, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from common import script_words, chars_to_words, snap_to_script, save

ap = argparse.ArgumentParser()
ap.add_argument("script"); ap.add_argument("outdir")
ap.add_argument("--voice", required=True, help="ElevenLabs voice id")
ap.add_argument("--model", default="eleven_multilingual_v2")
ap.add_argument("--stability", type=float, default=0.55)
ap.add_argument("--speed", type=float, default=1.0, help="0.7-1.2; the format wants ~3.7 words/s")
a = ap.parse_args()
key = os.environ.get("ELEVENLABS_API_KEY") or sys.exit("set ELEVENLABS_API_KEY")
words = script_words(open(a.script, encoding="utf-8").read())
# keep sentence punctuation for natural delivery: re-read the prose lines instead of the bare word list
from common import spoken_lines  # noqa: E402
prose = "\n".join(spoken_lines(open(a.script, encoding="utf-8").read()))
body = json.dumps({"text": prose, "model_id": a.model,
                   "voice_settings": {"stability": a.stability, "similarity_boost": 0.75, "style": 0.0, "speed": a.speed}}).encode()
req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{a.voice}/with-timestamps?output_format=mp3_44100_192",
                             data=body, headers={"xi-api-key": key, "Content-Type": "application/json"})
with urllib.request.urlopen(req, timeout=300) as r:
    res = json.load(r)
os.makedirs(a.outdir, exist_ok=True)
mp3 = os.path.join(a.outdir, "voice.mp3")
open(mp3, "wb").write(base64.b64decode(res["audio_base64"]))
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", mp3, "-ar", "48000", "-ac", "1", os.path.join(a.outdir, "voice.wav")], check=True)
al = res.get("normalized_alignment") or res["alignment"]
json.dump(al, open(os.path.join(a.outdir, "alignment.json"), "w"))
got = chars_to_words(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"])
save(snap_to_script(got, words), os.path.join(a.outdir, "words.json"))
