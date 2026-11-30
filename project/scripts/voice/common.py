"""Shared helpers for the voice scripts: words.json I/O and snapping recognised words back onto the script text.

words.json format (everything in the picture and the sound is timed to it):
    [{"w": "Seventy-four", "s": 0.12, "e": 0.61}, ...]   # word as written in SCRIPT.md, start / end in seconds
"""
import difflib
import json
import re

WORD = re.compile(r"[A-Za-z0-9][A-Za-z0-9'’\-]*")


NOT_SPOKEN = ("#", ">", "<!--", "-", "*", "Facts", "Format", "Source", "Hook line", "Setting:")


def spoken_lines(text: str) -> list[str]:
    """the lines the narrator reads: everything except headings, bullet lists (facts, notes), quotes, comments,
    `Facts:` / `Format:` lines, and [stage directions] such as [CARD: 1 HOUR LATER] (removed wherever they are)"""
    out = []
    for l in text.splitlines():
        if not l.strip() or l.lstrip().startswith(NOT_SPOKEN):
            continue
        l = re.sub(r"\[[^\]]*\]", " ", l).strip()
        if l:
            out.append(l)
    return out


def script_words(text: str) -> list[str]:
    """the spoken words of a script, in order"""
    return WORD.findall("\n".join(spoken_lines(text)))


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9]", "", w.lower().replace("’", "'"))


def snap_to_script(recognised: list[dict], script: list[str]) -> list[dict]:
    """Align recognised words (with times) to the script's words, so words.json has the script's spelling and every
    script word gets a time. Unmatched script words get times interpolated between their matched neighbours."""
    a = [norm(r["w"]) for r in recognised]
    b = [norm(w) for w in script]
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    times: list[tuple[float, float] | None] = [None] * len(script)
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            for k in range(i2 - i1):
                times[j1 + k] = (recognised[i1 + k]["s"], recognised[i1 + k]["e"])
        elif op == "replace" and i2 > i1:
            # same span, different words (misheard / split / merged): spread the recognised span over the script words
            s0, e0 = recognised[i1]["s"], recognised[i2 - 1]["e"]
            n = j2 - j1
            for k in range(n):
                times[j1 + k] = (s0 + (e0 - s0) * k / n, s0 + (e0 - s0) * (k + 1) / n)
    # fill gaps (script words the recogniser dropped) by interpolation
    out = []
    for j, w in enumerate(script):
        if times[j] is None:
            prev = next((times[k][1] for k in range(j - 1, -1, -1) if times[k]), 0.0)
            nxt = next((times[k][0] for k in range(j + 1, len(script)) if times[k]), prev + 0.3)
            times[j] = (prev, max(prev + 0.05, min(nxt, prev + 0.3)))
        out.append({"w": w, "s": round(times[j][0], 3), "e": round(times[j][1], 3)})
    return out


def chars_to_words(chars: list[str], starts: list[float], ends: list[float]) -> list[dict]:
    """character-level alignment (ElevenLabs /with-timestamps) -> words"""
    words, cur, s, e = [], "", None, None
    for c, cs, ce in zip(chars, starts, ends):
        if WORD.match(c) or (cur and c in "'’-"):
            if not cur:
                s = cs
            cur += c
            e = ce
        else:
            if cur:
                words.append({"w": cur, "s": round(s, 3), "e": round(e, 3)})
            cur = ""
    if cur:
        words.append({"w": cur, "s": round(s, 3), "e": round(e, 3)})
    return words


def save(words: list[dict], path: str):
    with open(path, "w") as f:
        json.dump(words, f, indent=0)
    print(f"wrote {path}: {len(words)} words, {words[-1]['e']:.2f} s" if words else f"wrote {path}: empty")
