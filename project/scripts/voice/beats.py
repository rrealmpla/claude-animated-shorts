"""Read words.json the way story.ts needs it: frame numbers for every word, line by line.

    python scripts/voice/beats.py out/<name>/voice/words.json            # every word: frame, time, word
    python scripts/voice/beats.py words.json --find "bolt" --find "snaps" # where specific words land
    python scripts/voice/beats.py words.json --stats                      # length, words/s, longest pauses

Rules of thumb (SKILL.md): a reaction lands 0-3 frames BEFORE its word; a glide is centred on its word (start it
dur/2 earlier); cut on the first frame of the word that names the new thing.
"""
import argparse, json

ap = argparse.ArgumentParser()
ap.add_argument("words"); ap.add_argument("--fps", type=int, default=30)
ap.add_argument("--find", action="append", default=[]); ap.add_argument("--stats", action="store_true")
a = ap.parse_args()
W = json.load(open(a.words))
F = lambda s: round(s * a.fps)
if a.stats:
    dur = W[-1]["e"]
    gaps = sorted(((W[i + 1]["s"] - W[i]["e"], i) for i in range(len(W) - 1)), reverse=True)[:6]
    print(f"{len(W)} words, {dur:.2f} s ({F(dur)} f), {len(W) / dur:.2f} words/s (target ~3.7, 55-70 s)")
    for g, i in gaps:
        print(f"  pause {g:.2f} s after '{W[i]['w']}' (f{F(W[i]['e'])} -> f{F(W[i + 1]['s'])})")
elif a.find:
    for q in a.find:
        ql = q.lower().split()
        for i in range(len(W)):
            if [w["w"].lower().strip(".,!?") for w in W[i:i + len(ql)]] == ql:
                print(f"f{F(W[i]['s']):5d}  {W[i]['s']:7.2f}s  {q}")
else:
    for w in W:
        print(f"f{F(w['s']):5d}  {w['s']:7.2f}s  {w['w']}")
