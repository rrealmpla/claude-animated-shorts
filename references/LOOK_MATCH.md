# Look-match loop (how the bridge look was reached; reuse for any "make it look like X" pass)

Expensive: 5 agents x several rounds. Only when the user asks for a look change, not for every short.

1. **Measure the reference first.** One analysis agent per topic (motion, depth, textures, characters, lighting,
   outlines, grade), each writing numbers, not adjectives, to `references/reports/<topic>.md`. Shared brief:
   `references/reports/CONTEXT.md` (rewrite its "our current frames" part for your short). The reports are the
   source of truth for every agent after.
2. **Sandboxes, one owner per file.** Copy the short's folder to `src/videos/<name>_{cam,world,mat,char,post}` and
   give each an entry `src/sandboxes/<n>/index.tsx` registering just that copy (same composition id). Because the
   engine is shared, an agent that owns engine files works on its own copy of `src/engine/` too
   (`src/engine_<n>/`, imports re-pointed). Ownership:
   - cam: story.ts (camera keys, cuts, kicks, DOF table, foreground props)
   - world: lights.ts, shade.ts, grade.ts, world.ts (sun, sky, fog, water, colour, grade)
   - mat: paint.ts, build.ts, sets.ts, set.ts build() (painted textures, buildings, props)
   - char: toon.ts, cast.ts, cardshade.ts, set.ts stage() (character drawing, posing, card lighting, fx cards)
   - post: ink.ts, Short.tsx, lensblur.ts (outline pass, composer, lens blur, bloom)
   Agents edit only their own files in their own sandbox and render stills with
   `ENTRY=src/sandboxes/<n>/index.tsx node scripts/stills.mjs <Comp> out/<name>/<n>/x_ <frames> 0.5`.
   Sub-agents may not be able to write report files: ask for a <=150-word final message and save it yourself.
3. **Merge**: back up main, copy each owner's files back, `npx tsc --noEmit`, then re-sync every sandbox from main
   before the next round.
4. **Verify** with a fresh reviewer on the strongest model: side-by-side sheets
   (`python scripts/sbs_sheet.py out.jpg --ours a b --ref r1 r2`), a score per area out of 10 (colour day / golden,
   lighting, ink, textures, characters, depth, composition) plus a numbered fix list with frame numbers. Send each fix
   to its file's owner (resume that agent so it keeps its context).
   Bridge scores: 5/3/4/5/4/7/4/6 at the start, colour 7, golden 5-6, lighting 5-6, ink 6, textures 5-6,
   characters 7, depth 6-7, composition 6-7 after 4 rounds.
5. Contracts between owners live in exported constants (`NOINK` from ink.ts, `dofAt`/`foreground` from the story,
   `LIGHTS`/`LOOK` from lights.ts). Changing one means telling every owner that reads it.
