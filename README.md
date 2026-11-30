# Cartoon 3D Shorts: a Claude Code skill

Make 55-70 s vertical animated story shorts: flat 2D cartoon characters in a colourful, ink-lined 3D world, with
lens blur, gliding cameras, narration, synthesized sound effects and an original score. Rendered with three.js
inside Remotion on your own machine, with no AI video generator.

![template short](docs/template_sheet.jpg)

This is a restructured fork of [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts).
The original shipped the source of ONE finished short plus notes. This version turns it into something you can run
a second time:

| | original | this |
|---|---|---|
| runnable project | no (bring your own Remotion setup, missing assets) | `project/`: `npm install` and render |
| 3D props | not included, path hard-coded | 26 Kenney CC0 models included, `add-kenney.mjs` for more |
| new short | fork 5,000 lines of bridge code and rip the story out | `new-short.mjs <name>`: a 3-shot template on a shared engine |
| engine | everything welded to the bridge story | `src/engine/` (look, camera grammar, cast, world) + per-short `story.ts` / `set.ts` |
| voice | "record or generate it, then get word timings somehow" | ElevenLabs / Kokoro / own recording -> `words.json`, `beats.py` frame finder |
| sound | 4 hand-written scripts for one film | one `sound.json` per short -> SFX + score + mix + cue sheet in seconds |
| QA | Windows paths, regex-scraped timeline | cross-platform scripts, compiled timeline, render + mux + QA in one command |

## Install
```bash
git clone <this repo> ~/.claude/skills/cartoon-3d-short
cp -r ~/.claude/skills/cartoon-3d-short/project ~/cartoon-shorts
cd ~/cartoon-shorts && npm install && pip install numpy scipy pillow
```
Needs Node 18+, Python 3.10+, ffmpeg and a GPU for final renders (stills work without one).
Optional for voice: an ElevenLabs key, or `pip install kokoro soundfile faster-whisper`.

Then in Claude Code, from `~/cartoon-shorts`: *"Use the cartoon short skill and make a short about ..."*.

## Try it by hand
```bash
node scripts/stills.mjs TemplateShort out/t/x_ 40,150,260 0.5   # stills of the template
python audio/sound.py work/template/sound.json                    # its soundtrack (the demo voice is synthetic babble)
node scripts/render.mjs template                                  # 2K render + mux + QA
npx remotion studio src/index.ts                                  # scrub it live
```

## Layout
- `SKILL.md`: the workflow Claude follows, with the measured look values, camera grammar, gotchas and readability traps.
- `project/src/engine/`: the shared look and renderer. `project/src/videos/template/`: start here. `.../bridge/`: the
  original 67 s short.
- `project/audio/`: synth library + `sound.py`. `project/scripts/`: stills, voice, render, QA, scaffolding.
- `references/`: the measured style reports and the look-match procedure. `examples/bridge/`: the original script
  and its hand-written sound scripts.

## Honest limits
- Every new short still means writing real code: camera keys and staging in `story.ts`/`set.ts`. Claude does that
  work, and it's a few hours of iterating on stills, not a one-prompt generator.
- New kinds of characters (a period, a job) mean drawing new hats and outfits in `toon.ts`.
- The TTS and alignment scripts were written against the ElevenLabs, Kokoro and faster-whisper APIs but couldn't be
  run end to end in the environment this was built in. The text alignment logic is tested, but the first real run
  is yours.
- Software rendering (no GPU) takes ~15-30 s a frame: fine for stills, hopeless for a 2,000-frame final.

MIT (see LICENSE and CREDITS.md).
