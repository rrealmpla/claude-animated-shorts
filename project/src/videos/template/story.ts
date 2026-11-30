// TEMPLATE SHORT: timeline, cameras, lens. Copy this folder to src/videos/<name>/ for a new short
// (scripts/new-short.mjs does it) and replace the shots, keys and beats with ones timed to YOUR words.json.
//
// Beats of this 12 s demo (word times would come from words.json; here they are just round numbers):
//   0.0  hook: close-up of the kid in the square            -> punch push on "WHAT" at 1.8 s, roll at 2.4 s
//   3.7  white flash, cut to the wide square: crowd cheers at 4.5-6.0 s, someone walks across
//   7.7  crossfade to golden hour: the kid and the parent; at 10.0 s the kid jumps (burst + kick)
import { Story, compileStory, creep, dolly, pushK, rolled, V3 } from "../../engine/camera";

export const FPS = 30;
export const T = (s: number) => Math.round(s * FPS); // seconds -> frame

// ---- places (world metres; ground at y = 0) ----
export const HERO: V3 = [2, 0, 4];      // where the kid stands
export const PARENT_AT: V3 = [-1.0, 0, 3.4];
export const KID_GOLD: V3 = [0.1, 0, 3.8];
export const CHEER: [number, number] = [4.5, 6.0];   // crowd cheers (s)
export const GROUP: V3 = [-3.2, 0, -7.2];            // the cheering group the MS in shot 2 is about
export const JUMP = 10.0;                            // kid jumps (s)

const story: Story = {
  fps: FPS,
  total: T(12),
  shots: [
    { id: 1, a: 0, b: T(3.7), light: "day" },
    { id: 2, a: T(3.7), b: T(7.7), light: "day", sunAz: 120 }, // front-light the wide (lighting.md)
    { id: 3, a: T(7.7), b: T(12), light: "golden" },
  ],
  xfade: { 3: 8 },          // place / time change -> crossfade; everything else cuts
  flashAt: T(3.7),          // white flash after the hook
  kicks: [[JUMP, 0.8]],
  cams: {
    1: [
      // eye-level MS of the kid, creeping in, then a punch push + roll on the beat
      { f: 0, s: creep([2.9, 1.45, 8.8], [2, 1.35, 4], 0, { fov: 40 }) },
      { f: T(1.8) - 12, dur: 24, s: (f) => dolly([2.5, 1.4, 6.9], [2, 1.4, 4], pushK(f, T(1.8) - 12, 0.002, 0.006, 30), { fov: 38 }) },
      { f: T(2.4), dur: 20, s: rolled((f) => dolly([2.5, 1.4, 6.9], [2, 1.4, 4], pushK(f, T(1.8) - 12, 0.002, 0.006, 30), { fov: 38 }), 0.04) },
    ],
    2: [
      // high wide establishing of the square: sharp, slow creep
      { f: T(3.7), s: creep([17, 10.5, 23], [0, 1.2, 0], T(3.7), { fov: 46, rate: 0.0016 }) },
      // MS across the square at the cheering crowd: the lens stands INSIDE the ring, looking out past the fountain
      { f: T(4.9), cut: true, s: creep([-0.6, 1.5, -1.6], [-3.2, 1.4, -7.2], T(4.9), { fov: 42, rate: 0.0022, roll: -0.03 }) },
    ],
    3: [
      { f: T(7.7) - 4, s: creep([-0.2, 1.5, 9.8], [-0.4, 1.35, 3.6], T(7.7) - 4, { fov: 40 }) },
      { f: T(JUMP), cut: true, s: creep([-0.1, 0.9, 7.4], [0.1, 1.5, 3.8], T(JUMP), { fov: 40, rate: 0.003, roll: 0.035 }) },
    ],
  },
  // lens blur: on for close / medium shots, off for wides. Focus on the eyes (~1.55 m for an adult card, ~1.1 kid)
  dof: [
    { f: 0, cInf: 14, focus: () => [HERO[0], 1.15, HERO[2]] },
    { f: T(3.7), cInf: 0 },
    { f: T(4.9), cInf: 10, focus: () => [GROUP[0], 1.5, GROUP[2]] },
    { f: T(7.7), cInf: 9, focus: () => [-0.4, 1.4, 3.6] },
  ],
  // near framing props: a bush in the corner of the golden two-shot
  foreground: [{ a: T(7.7) + 4, b: T(12), kit: "plant_bushDetailed", pos: [1.9, 0, 7.6], s: 1.1, yaw: 0.4 }],
};
export const C = compileStory(story);
