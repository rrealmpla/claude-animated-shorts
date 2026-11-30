---
name: cartoon-3d-short
description: Make a 55-70 s vertical animated story short in the "flat 2D cartoon characters in a colourful 3D world" style (bean-head cartoon cards with ink outlines, a painted 3D town with black ink lines, saturated sky, lens blur, gliding cameras, narration, synthesized SFX and an original score), rendered with three.js inside Remotion on the user's own machine, with no AI video generator. Use when the user asks for a cartoon short / animated short / story short "in that style", "like the bridge video", a history or science story told with cartoon characters in 3D, or says "use the cartoon short skill".
---

# Cartoon 3D story short (three.js + Remotion)

The pipeline: **facts -> script -> voice + word timings -> shot plan (story.ts) -> set + cast (set.ts) -> stills and
look checks -> sound (sound.json) -> final render + QA**. Everything in the picture and the sound is timed to the
voice's `words.json`.

Two working examples ship with the project:
- `src/videos/template/`: a 12 s, 3-shot demo on the shared engine. **Every new short starts as a copy of this.**
- `src/videos/bridge/`: "The Bridge That Fell for a Song", the original 67 s short (self-contained, pre-engine
  code). Read it for how a full-length short handles a crowd marching in step, a collapsing set piece, 15 shots
  and 20 camera keys. Don't copy its story or shots.

## Preferences (the user's standing rules: edit this block to change them)
- No captions, subtitles or text labels burned into the video. Signs inside the world are fine.
  Exception: the timestamp cards of a what-if short ("1 HOUR LATER"), and nothing else.
- English narration, one steady narrator tone.
- Jokes are researched real facts, never invented ones.
- Mix: music +3 dB and SFX -6 dB from the engine defaults (already the defaults in `sound.json`), voice gain only.
- Final export: 2K vertical, 1440x2560 (`--scale 1.3333`), 30 fps, h264 CRF 16, AAC 320k.
- Length 62-70 s, never 60 or under: TikTok's Creator Rewards Program only pays for videos over one minute.
  Hit it with content (an extra beat, a callback), not by slowing the voice down.
- Once the user approves the script, carry on to the finished video without asking at each step ("just do it").
- Look checks go to a fresh reviewer subagent on the strongest model available (see step 7).
- Save (commit) after every step.

## 0. Project setup (once per machine)
The Remotion project lives in this skill's `project/` folder. If the user has no copy yet:
```bash
cp -r <skill dir>/project ~/cartoon-shorts && cd ~/cartoon-shorts && npm install
pip install numpy scipy pillow        # sound + QA
```
Needs Node 18+, Python 3.10+ and ffmpeg. 26 Kenney CC0 models are already in `public/kenney/`. More can be added
with `node scripts/add-kenney.mjs <unzipped kit>` (kenney.nl: Nature Kit, Fantasy Town Kit, City Kit...).
Rendering wants a real GPU (Chrome with ANGLE): about 4 fps at 2K on a desktop GPU, so ~10 min for 67 s. Without a
GPU set `GL=swangle`, which takes ~15-30 s a frame: fine for stills, not for finals.
Set `REMOTION_TMP` to a folder on a big drive: every bundle copies `public/` into the temp folder and Remotion
never cleans up. Delete old `remotion-webpack-bundle-*` folders there when nothing is rendering.

## 1. Topic and facts
Pick one surprising **true** story with a physical cause and effect (it has to be visual) and one everyday analogy
that explains it. Write the facts and their sources at the top of `work/<name>/SCRIPT.md`. Verify every number. A
wrong fact in a "true story" short is the whole video's credibility gone.

Scaffold first: `node scripts/new-short.mjs <name>` creates `src/videos/<name>/`, registers `<Name>Short` in
`src/Root.tsx`, and creates `work/<name>/` (SCRIPT.md skeleton, sound.json, voice/).

## 1b. Format: true story (default) or what-if
- **True story** (the bridge): a real event, told with the beat formula in step 2.
- **What-if** ("what if your Wi-Fi turned evil?"): a fictional premise whose consequences rest on REAL facts.
  1. **Hook** = the question, readable in a second.
  2. **0 SECONDS**: the instant, absurd first consequence.
  3. **3-5 time jumps** (1 MINUTE / 1 HOUR / 1 DAY / 1 WEEK / 1 MONTH LATER), each bigger than the last. Each
     jump hangs on one real, checkable fact (a number, a piece of physics).
  4. **A twist** that uses a real fact against the premise (Wi-Fi beaten by microwaves, then dodging to 5 GHz).
  5. **The ending**: a deadpan punchline, then silence (crickets) and a button.
  The cards are on screen and NOT spoken: write them as `[CARD: 1 HOUR LATER]` lines in SCRIPT.md and as
  `CARDS` in story.ts (`makeShort(C, world, { cards: CARDS })`). With Kokoro am_puck at speed 1.25, ~190 spoken
  words lands at ~63 s (171 words was 56 s: too short for Creator Rewards). A callback ending ("1 YEAR LATER... on
  purpose") is a good way to add the last beat.
  Facts still need sources: the fiction is the premise, never the numbers. A recurring villain or set makes the
  next episode mostly script and sound (see `examples/evil-wifi` on the `episode/evil-wifi` branch).

## 2. Script (62-70 s at ~3.7 words/s = 210-260 words)
Beat formula (proven on the bridge short, see `examples/bridge/SCRIPT.md`):
1. **Hook**: the absurd fact in one line ("Seventy-four soldiers knocked down an iron bridge just by walking across it.")
2. **Setting**: year, place, pride.
3. **Action**: escalation in 3-4 beats, each a little bigger.
4. **Snap**: the moment it breaks.
5. **Deadpan double line**: "Luckily ... / Unluckily ..." (the same fact, both ways, is the strongest version).
6. **Explanation**: one idea through one everyday analogy (the kid on a swing).
7. **Consequence**: the rule or change it caused.
8. **Callback twist**: an ending that pays off the hook.

Never narrate what the viewer already sees. Every line must give the picture something to DO. Show the script to
the user and get approval before the voice.

## 3. Voice and word timings -> work/<name>/voice/{voice.wav, words.json}
Pick one route (all produce the same `words.json`: `[{"w": "word", "s": start, "e": end}, ...]`):
- **ElevenLabs** (best): `ELEVENLABS_API_KEY=... python scripts/voice/tts_elevenlabs.py work/<name>/SCRIPT.md work/<name>/voice --voice <id>`.
  One call returns audio + character timings, so no alignment step.
- **Kokoro** (free, local, Apache-2.0): `python scripts/voice/tts_kokoro.py work/<name>/SCRIPT.md work/<name>/voice --voice am_puck --speed 1.25`.
  Word times come straight from the synthesizer (exact), so there's no alignment step. Measured at speed 1.0:
  am_puck 3.7 words/s in speech (light, playful), am_fenrir 3.6, af_heart 3.4 (best quality), am_michael and
  bm_george 2.9 (too slow for this format). Sentence pauses add up: speed 1.25 brings a 171-word script to 56 s.
  Setup gotchas: use Python 3.10-3.12 (spaCy doesn't build on 3.13). If the pronunciation step tries to
  auto-install `en_core_web_sm` and fails, install that wheel yourself. On a locked-down network set
  `HF_HUB_DISABLE_XET=1` and allow huggingface.co plus its CDN (us.aws.cdn.hf.co).
  **Check every take**: `align.py` on the result is a free intelligibility test. Kokoro swallowed a
  sentence-initial "So" (Whisper heard "but"), and "So..." fixed it. Fix delivery with punctuation, never by
  changing an approved word.
  **Adding lines to an approved take**: Kokoro's word timings are deterministic, but its audio is not (a re-run
  differs by ~-16 dB of noise). Keep the approved audio up to a pause and splice the new lines in there, so the
  approved delivery and every existing timing stay exactly as they were.
- **The user's own recording**: save as `voice.wav` (48 kHz mono), then
  `python scripts/voice/align.py work/<name>/voice/voice.wav work/<name>/SCRIPT.md` (faster-whisper word times,
  snapped onto the script's words).

Whisper's word times (align.py) can drift ~1 s on a line: for a TTS voice, always prefer the synthesizer's own timings.
Lines in SCRIPT.md that are NOT read aloud: headings, `-` bullet lists (facts, notes), `Facts:`/`Format:` lines, and
`[stage directions]` such as `[CARD: 1 HOUR LATER]`.

Then `python scripts/voice/beats.py work/<name>/voice/words.json --stats`: check the length (62-70 s), the pace
(~3.7 words/s) and the pauses. Spot-check the words that carry hits (`--find "snaps"`) by listening, and fix any
that are off by hand. **Lock the voice before timing anything.** Every change after this point means re-timing.

## 4. Shot plan: src/videos/<name>/story.ts
A short is data (`Story`, compiled by `compileStory` in `src/engine/camera.ts`):
- `total` = voice length rounded up + ~0.5 s, in frames. `fps` = 30.
- `shots`: `{id, a, b, light: "day" | "golden", sunAz?, sunEl?}`, back to back, frame ranges.
- `cams[id]`: keys `{f, dur?, cut?, s: f => {pos, look, fov?, roll?}}`. Use `creep()` for holds, `dolly()`/`zoom()`
  with `pushK()` for pushes, and `rolled()` for roll moves.
- `xfade`: crossfade frames INTO a shot, only at place or time changes. Everything else is a hard cut.
- `flashAt`: a 4-frame white flash after the hook. `kicks`: `[[t, gain]]` impact shakes.
- `dof`: lens blur table `{f, dur?, cInf, focus?}`. `foreground`: near framing props `{a, b, kit, pos, s, yaw}`.
- Export the compiled story as `C`, plus the named places and beat times that `set.ts` uses.

**Timing rules**, using `beats.py` for the frame numbers:
- A cut lands on the first frame of the word that names the new thing.
- A glide is centred on its word: start it `dur/2` frames earlier.
- Every visual reaction (expression change, action, effect) lands 0-3 frames BEFORE its word: `t >= word - LEAD`.

**Camera grammar** (measured from the reference, `references/reports/motion.md`):
- Reframes bigger than half a frame or 40 % zoom are CUTS.
- Everything else is a symmetric smootherstep glide of 18-40 f, peak ≤ 25 px/f at 720p.
- Every hold creeps in 0.15-0.35 %/f (`pushK(f, f0, 0.0015-0.0035)`), with ~0.6 %/f for ~35 f on punch words.
  No static hold ≥ 4 f: QA flags ≥ 12 f as a freeze.
- Rolls of 4-5° (0.035-0.08 rad) over ≥ 18 f on emphasis beats.
- No hand-held float. Impacts are kicks: the offset flips sign every frame and decays over 7 f (1 = a bolt snapping,
  1.6 = a deck hitting water, 0.5 = a hammer blow).
- Lens ~1.4-1.6 m high for eye-level medium shots. Put the camera ~2.5 m up when a rail or fence would otherwise
  cross the torsos.

**Lens blur**: on for about 1/3 of screen time (close-ups, mediums, inserts), off for establishing and wide shots.
cInf in px at 1080 wide: CU 14-16, close 12-14, MS 10-12, gentle 5-7, wides 0. Focus on the eyes of the front row
(adult eyes ~1.55 m, a kid card at scale 0.72 ~1.1 m).

**Foreground props**: in ~1/3 of shots, at 0.3-0.5 x the focus distance, covering 10-25 % of one frame edge. Never
over a face, and always recognisable (a cut-off bush reads as a "green ball").

## 5. World + cast: src/videos/<name>/set.ts
Subclass `StageWorld` (`src/engine/world.ts`):
- `build()`: the static set, once. `const b = new Batch()`, ground with `quadUp()`, then `house()`, `houseRow()`,
  `prop(b, this.kit, name, x, y, z, height, yaw)`, `scatter()`, `hills()`, then `boxGeo()`/three geometries with
  `lam(key, () => ({ map: paintedTexture() }))` materials, and finally `b.build(this.root)`. Extras:
  `this.addWater(x0, x1, z0, z1, y)`, `this.addSmoke([x, y, z])`, `this.addSign(...)` (unlit, readable). Anything
  standing in front of a lens is left out automatically (sight-line culler), so put things where you want them and
  check stills.
- `pose(id, f, t)`: optional, for moving set pieces (doors, a deck that bounces, a flag).
- `stage(id, f, t, cam)`: who stands where. `const out = newStage(); beginStage(C.shot(id).light, cam);` then
  for each character `out.places.push(person(cam, who, x, y, z, view, frontOpts, sideOpts, scale))` and
  `blob(out, x, y, z, scale)` (contact shadow; skip it for someone in the air or water). Add effects with
  `fx(out, key, cw, ch, draw, x, y, z, w, h, {flat?, rot?})`. Return `out`.
- **Put the people a shot is about at named spots exported from story.ts, and aim that shot's camera at the spot.**
  Don't place a crowd at random and hope a framing catches someone (the template's crowd shot needed exactly this fix).

Props are flat painted cards too, which keeps them on-style: `cardPlace(cam, key, draw, cw, ch, baseY, heightM,
x, y, z, {yaw?, mirror?, roll?, near?})` maps your own `cw x ch` drawing (base line at `baseY`) onto a card of real
height. Draw a new short's props and villain in `src/videos/<name>/art.ts` with the `Pen` API, then check them on a
2D-only art-sheet composition (every asset in every state on one page, about 1 s a still, no WebGL; see
`EvilWifiArt`) before putting them in 3D. Make props ~1.3-1.5x real size: a real 42 cm cat reads as a speck.
Unlit things that ARE lights (a glowing villain, a screen) go in as `fx()` cards, with a soft glow card behind.

Characters (`src/engine/toon.ts`, a 600x1000 design canvas, soles at y = 975, 1000 units = 2.16 m):
- `Outfit`: `{jacket, pants, boots, hat?, hair?, cap?, dress?, moustache?, skin?, build?: "adult"|"stout"|"kid", belt?, buttons?, sash?, rifle?, sword?}`.
  Hats: `shako`, `shako_tall`, `cap`, `hair`, `tophat`, `bonnet`, `null`. Presets: `KID`, `PARENT`, `OFFICER`,
  `soldier(v)`, `townsfolk(v)`, `SKINS`. Kids at `scale` 0.72.
- `FrontOpts`: `mode` = `stand | march | stroll | sit | fall`, `phase` (walk cycle 0..1), `expr`, `look` (-1/0/1),
  `blink` (from `lidAt`), `wave`, `prop` (`icecream | shako | phone | plug | ["hammer", 0..1]`), `ears` (hands over
  the ears), `screen` + `screenKey` (what a held phone shows; the key MUST change when the screen does), `tilt`,
  `facing` (-1/0/1).
- `SideOpts` (walkers seen side-on, via `viewOf(cam, x, z, dirX, dirZ)`): `mode` = `march | stand | push`, `phase`,
  `stride` (= 0.875 x view.fs for a stroll), `stomp`.
- Expressions: `neutral stern grin laugh whistle nervous shock relief relief_open dazed pained smile smile_closed lick`.
- Effects: `fxNote fxBurst fxSplash fxPuff fxStars fxCreak fxRing fxCloud fxPlank fxDrum` (animated ones take u 0..1:
  put `q(u, 30)` in the key, or every frame draws a new canvas).
- A new period or job needs new hats or outfits: add them to `toon.ts` (`hatOn()` draws hats) in the same plum ink
  and flat-fill style, then check a close-up still.
- Life: blinks every 0.5-2.3 s (`lidAt(t, i, swaps)`; pass expression-swap times as `swaps` so a blink hides the
  swap). Extras hold still and only react on cue. Walkers: bob 3-7 %, lean 1-7°, planted feet.

## 6. Stills, then look checks
```bash
npx tsc --noEmit
node scripts/stills.mjs <Name>Short out/<name>/x_ 30,120,240,400 0.5      # bundle once, then ~3-30 s a still
python scripts/sheet.py out/<name>/x_ 30,120,240,400                       # one contact sheet to look at
```
Look at every still yourself first. Check each shot at its first, middle and last frame, and both sides of every
cut and crossfade. Go through the readability traps below every time.

**Framing math for 9:16**: the horizontal half-width you see at distance d is ~0.23 x d at fov 44 (~0.2 x d at fov
40). At 4 m that's ±0.9 m, so two subjects 1.6 m apart need the lens ≥ 4 m back, or move them closer together.
Check this before rendering: most "subject cut by the edge" stills come from skipping it.

## 7. Review round (fresh eyes)
Send 1-3 contact sheets to a fresh reviewer subagent on the strongest model available, with this brief: "Score
out of 10: colour, lighting, ink, textures, characters, depth, composition, readability. Then a numbered fix list
with frame numbers. ≤ 200 words." If the user keeps reference frames (`references/frames/`), add side-by-sides with
`python scripts/sbs_sheet.py out.jpg --ours a.jpg b.jpg --ref r1.jpg r2.jpg` and compare against the measured
targets below. Fix, re-render those stills, repeat until no fix is about readability or a broken frame.

For a big "make it look like X" pass, follow `references/LOOK_MATCH.md`: measure the reference into numbers first,
then one agent per area (camera / world / materials / characters / post), each in its own copy, merged after every
review round. Only when the user asks for a look change: it is expensive.

## 8. Sound: work/<name>/sound.json -> work/<name>/audio/
Lock the picture timing first (any later change to a time constant means re-running the sound). Then write
`sound.json` (see `work/template/sound.json` and `python audio/sound.py --list`):
- `duration` = total frames / 30. `voice` and `words` paths.
- `music.sections`: back-to-back `{start, end, style, level?}`. Styles: `march` (oompah + snare + glock tune),
  `bouncy` (plucked bass + music box), `tension` (snare roll crescendo + timpani pedal), `gentle` (pad + vibes),
  `hold`, `silence`. Change style where the story changes place, mood or time. `level` ±dB per section.
  A `silence` section under the punchline, with `crickets`, then a `button` hit, is the what-if ending.
  `music.hits`: `stab | sting | button | cymbal | timpani | triangle` on flashes, snaps, punchlines and the last word.
- `sfx`: events `{t, kind, ...}`:
  - beds per place: `breeze`, `birds`, `murmur`, `water`, `crickets` (golden hour).
  - a `whoosh` at every glide centre and crossfade, and `flash` on the white flash.
  - every on-screen action: `steps` for walkers, `cheer`/`applause`, `oofs`/`whoas`, `snap`, `wood_crack`,
    `splash`, `hammer`, `thud`, `boing`, `pop`, and for tech stories `hum`, `beep`, `glitch`.
  - each event's default level (LU vs the voice) is in `--list`. Override with `level`.
- `python audio/sound.py work/<name>/sound.json` takes seconds and writes `mix.wav` (-15 LUFS, ≤ -1 dBTP), the
  stems and `cues.md`. Read the limiter line in `cues.md`: what matters is how much of the time it works (over
  2 dB on < 0.5 % of the time = brief transients, fine), not its single worst moment. If it's too hot, find the
  stem that peaks there. If it's the voice's own transients (TTS voices can peak 14-15 dB over their loudness),
  lower `mix.lufs` to -16: the platforms normalise loudness anyway, and the voice stays untouched.

## 9. Final render + QA
```bash
node scripts/render.mjs <name>                 # 1440x2560 video.mp4 -> + mix.wav = final.mp4 -> qa/report.md
node scripts/render.mjs <name> --scale 0.5 --frames 300-420   # quick partial preview with its own audio
```
`qa/report.md` checks specs, loudness and every frame for black, unplanned white, frozen spans and pops (planned
cuts, crossfades, flashes and kicks are excluded via `shots.json`), plus per-shot colour stats and 2 s contact
sheets. Fix everything it flags, then do one last full review round on the contact sheets.

## 10. Deliver
Send the user `out/<name>/final.mp4` and a few lines: length, what was checked, anything deliberately left as is.
Commit. Write `work/<name>/NOTES.md` with what was hard and what you'd do differently, and copy anything
reusable into this skill (the gotchas list, toon.ts outfits, engine fixes).

## Look values (the bridge after 4 review rounds; they live in the engine, so change them there)
- **Light** (`lights.ts`, the sun is camera-relative and frozen per shot):
  - day: az 75 / el 48, cool tint ONLY in shade, sky #3e7fd2 -> horizon #b8d0ec, fog = horizon colour 25->300 m.
  - golden: az 6 / el 7 (backlit low sun), key toward #FFB36B, violet-blue shade (never brown), peach horizon, sun
    disc + bloom, real card shadows.
  - Front-light wides with `sunAz: 120` on the shot.
- **Albedos**: muted brick / cream / ochre / terracotta houses; warm grey stone; never lemon, never lavender on lit
  faces (the two-tone shade multiplies by blue-violet, so near-neutral albedos turn lilac).
- **Ink** (`ink.ts`): #030303, 5.1 px near -> 3.3 px far at 1080x1920, silhouettes + depth jumps + creases. Character
  cards carry their own plum ink (#241726) and sit on the `NOINK` layer.
- **Post** (`Short.tsx`): ink -> lens blur -> bloom (emissive only, threshold 1.0) -> NEUTRAL tone map -> grade, MSAA
  4. No film grain (the reference has none and it quadruples the file size).
- **Characters**: bean heads h/w .94, ~3.5 head-heights tall, stick limbs, ink-dot hands, no blush.

## Look targets (measured from the reference shorts: references/reports/)
- Day median luma ~.57, non-ink p5 ~.23 (no crushed blacks), lit chroma C* p90 ~55.
- DOF on ~1/3 of screen time. Fog = horizon colour. Bloom only on HDR emissives.
- Camera: cuts on big jumps, glides 18-40 f, creeping holds, 4-5° rolls, flip kicks.
- Characters: ~3.5 head-heights, legs 1.4 HH, limbs ~0.055 head width, blinks every 0.5-2.3 s lasting 4 f.

## Gotchas
- **A missing model is silent**: `loadKit` warns in the console (`kit: kenney/x.glb missing`) and the prop just isn't
  there. Read the stills script's console output. A Git LFS pointer instead of a .glb is the classic cause.
- Newer Kenney kits reference `Textures/colormap.png` outside the .glb: copy the `Textures/` folder too
  (`add-kenney.mjs` does).
- Kenney nature-kit materials are teal: `build.ts` recolours them by material name, and turns trees and hedges into
  rounded cartoon vegetation.
- Cameras end up inside houses: the sight-line culler removes scenery blocking any lens, but only scenery placed
  through `house()`/`prop()`. Your own geometry in `build()` isn't culled.
- A character card closer than ~1.2 m to the lens is dropped by the engine (it would be a giant cut-off blob). If
  someone vanishes in a close-up, the lens is too close.
- Ink in the same effect pass as the DOF gets overwritten: ink stays its own pass before the blur.
- Pixel-sized post parameters scale with output height / 1920. R3F clamps dpr to ≥ 1, so stills pass `post.dpr`
  (the scripts do it).
- Remotion writes a silent audio track: mux with `-map 0:v:0 -map 1:a:0` (render.mjs does).
- In JS strings write `"D:/remotion-tmp"`, never `"D:\remotion-tmp"` (`\r` becomes a carriage return).
- Scratch `.ts` files inside `src/` or `out/` break `tsc`: name them `.txt`.
- Never use `Math.random()` in the picture: every frame must be reproducible (`hh(i, k)`, `rng(seed)`).

- **The sight-line culler removes scenery that stands in front of a lens.** That's right for a house blocking a
  close-up and wrong for rooftops meant to frame a sky shot. Mark those shots `noCull: true`.
- **Cards closer than ~1.2 m to the lens are dropped** (they'd be giant cut-off blobs). For a deliberate insert (a
  phone filling the frame) pass `near: true` to `cardPlace`.
- On-screen cards sit ~15 % from the top: frame the subject of that moment below them (a reveal hidden under
  "1 WEEK LATER" is wasted).
- Software rendering (`GL=swangle`, no GPU) takes ~8 s a frame at any resolution, and parallel tabs don't help on a
  4-core box (1700 frames came out at ~7.5 h at `--concurrency 3`). The shadow map size isn't the bottleneck
  (tested). Without a GPU, check timing with an animatic instead (`scripts/animatic.mjs`: every Nth frame, cut to
  the mix) and render the real thing on a GPU machine.

## Readability traps (check every new prop and shot)
- A swing with one rope that disappears behind the kid reads as a HANGING. Use two ropes to a wide plank, with the
  kid between them.
- Props closer than ~2 m to a lens become huge cut-off blobs at the frame edge. When a camera moves, re-check every
  prop near its new position.
- A foreground bush cut by the frame edge reads as a "green ball". A foreground prop must be recognisable or gone.
- Flags and symbols: use period-correct ones and check for unintended meanings (red with a yellow star reads as
  Vietnam's flag).
- Painted signs lit by a side sun go grey-blue and unreadable: use `addSign()` (unlit).
- Golden rim light done as an offset outer copy turns every hat into a picture frame: inner rim only.
- Rails at chest height through characters: lens ~2.5 m up, so rails cross legs, not torsos.
- Flat holds read as freezes: every hold needs a creeping push-in.
- A sparse crowd in a medium shot reads as "one lonely person": put a tight group at a named spot for that shot.
- "Emitting" marks (sound or heat waves) must start OUTSIDE the object and travel outward. Arcs above a box read as
  eyebrows, and arcs hugging its sides read as handles.
- An effect icon 6 m wide right next to an aerial lens reads as a red blob in the corner: skip effects near the lens.
