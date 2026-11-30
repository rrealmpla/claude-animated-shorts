// EVIL WI-FI: timeline, cameras, lens, cards. Every frame number below is a word onset from work/evil-wifi/voice/words.json
// (python scripts/voice/beats.py work/evil-wifi/voice/words.json --find "<word>").
import { Story, compileStory, creep, dolly, pushK, rolled, clamp01, smooth, V3, Shot } from "../../engine/camera";
import type { Card } from "../../engine/cards";

export const FPS = 30;
export const T = (f: number) => f / FPS;

// ---------------- places (metres, ground y = 0) ----------------
/** the monster floats behind the north row of houses; its card is MON_SIZE square, head centre 3.6 m below the middle */
export const MON: V3 = [0, 25, -48];
export const MON_SIZE = 18;
export const MON_HEAD: V3 = [MON[0], MON[1] - 0.2 * MON_SIZE, MON[2]];
export const HERO: V3 = [2, 0, 4];
/** the family's room, built far from the town (x 296..304, z -4..4, open toward +z) */
export const R = 1500; // far outside the town and its ring of hills
export const FRIDGE: V3 = [R - 2.8, 0, -3.3];
export const COUNTER_Y = 0.9;
export const MICRO: V3 = [R - 0.6, COUNTER_Y, -3.62];
export const SPEAKER: V3 = [R + 2.8, 0.7, -3.2];
export const ROUTER: V3 = [R + 3.1, 0.8, -0.3];
export const PARENT_FRIDGE: V3 = [R - 1.75, 0, -2.6];
export const PARENT_SPEAKER: V3 = [R + 1.65, 0, -3.25];
export const PARENT_ROUTER: V3 = [R + 2.35, 0, 0.15];

// ---------------- beats (frames) ----------------
export const F = {
  evil: 28, flash: 60, onPurpose: 140, takeover0: 200, yours: 286, locks: 339, chase0: 372, speakerOn: 466, skip: 553,
  sees: 677, catVideos: 742, angrier: 773, weakness: 839, microOn: 1000, scrambles: 1017, planet: 1081, chokes: 1157,
  cornered: 1201, switches: 1222, walk0: 1338, walk1: 1394, unplug: 1407, plugBack: 1464, bootOk: 1498, works: 1508,
  alwaysWorks: 1522, password: 1604, nobody: 1641, yearLater: 1694, almost: 1739, buffers: 1801, onPurpose2: 1843,
};

// cat + vacuum chase across the room (shot 6): the cat runs toward -x at 2.4 m/s, the vacuum 1.5 m behind and gaining
export const catX = (f: number) => R + 3.6 - 2.4 * T(Math.max(0, f - F.chase0));
export const vacX = (f: number) => catX(f) + 1.1 - 0.2 * T(Math.max(0, f - F.chase0));
// parent walk to the router (shot 14), side view, 0.8 m/s
export const parentWalkX = (f: number) => R + 0.4 + (PARENT_ROUTER[0] - R - 0.4) * smooth((f - F.walk0) / (F.walk1 - F.walk0));

// ---------------- cameras ----------------
const lookUpTown = (f0: number, o: { fov?: number; rate?: number; roll?: number } = {}) => creep([2, 1.7, 14], [0, 14.5, -40], f0, { fov: o.fov ?? 44, rate: o.rate ?? 0.0018, roll: o.roll });
const monsterCU = (f0: number, punch = 0, roll = 0) => (f: number): Shot =>
  dolly([3.5, MON_HEAD[1] - 1.0, -26], [MON_HEAD[0], MON_HEAD[1] + 0.6, MON_HEAD[2]], pushK(f, f0, 0.0025, punch, 30), { fov: 36, roll });
const room = (pos: V3, look: V3, f0: number, o: { fov?: number; rate?: number; roll?: number; punch?: number } = {}) => (f: number): Shot =>
  dolly(pos, look, pushK(f, f0, o.rate ?? 0.0025, o.punch ?? 0, 30), { fov: o.fov ?? 40, roll: o.roll ?? 0 });

const story: Story = {
  fps: FPS,
  total: 1915, // 63.8 s: TikTok Creator Rewards only pays for videos over a minute
  shots: [
    { id: 1, a: 0, b: 62, light: "day", sunAz: 120, noCull: true },
    { id: 2, a: 62, b: 138, light: "day" },
    { id: 3, a: 138, b: 187, light: "day", sunAz: 120 },
    { id: 4, a: 187, b: 327, light: "day", sunAz: 120, noCull: true },
    { id: 5, a: 327, b: 372, light: "day", sunAz: 150, sunEl: 68 },
    { id: 6, a: 372, b: 446, light: "day", sunAz: 150, sunEl: 68 },
    { id: 7, a: 446, b: 592, light: "day", sunAz: 150, sunEl: 68 },
    { id: 8, a: 592, b: 813, light: "day", sunAz: 120, noCull: true },
    { id: 9, a: 813, b: 858, light: "day" },
    { id: 10, a: 858, b: 1012, light: "day", sunAz: 150, sunEl: 68 },
    { id: 11, a: 1012, b: 1071, light: "day", sunAz: 120 },
    { id: 12, a: 1071, b: 1195, light: "day", sunAz: 120, noCull: true },
    { id: 13, a: 1195, b: 1329, light: "day", sunAz: 120, noCull: true },
    { id: 14, a: 1329, b: 1508, light: "golden", sunAz: 150, sunEl: 22 },
    { id: 15, a: 1508, b: 1563, light: "golden", noCull: true },
    { id: 16, a: 1563, b: 1641, light: "golden", sunAz: 150, sunEl: 22 },
    { id: 17, a: 1641, b: 1694, light: "golden", sunAz: 150, sunEl: 22 },
    { id: 18, a: 1694, b: 1772, light: "day", sunAz: 120, noCull: true },
    { id: 19, a: 1772, b: 1840, light: "day" },
    { id: 20, a: 1840, b: 1915, light: "day", sunAz: 120 },
  ],
  xfade: { 14: 8 },
  flashAt: F.flash,
  kicks: [[T(F.evil), 0.6], [T(F.angrier), 0.7], [T(F.chokes), 0.8], [T(F.switches), 1.0], [T(F.unplug), 0.35], [T(F.plugBack), 0.35], [T(F.onPurpose2 + 6), 0.7]],
  cams: {
    // hook: low in the square looking up past the rooftops at the (still friendly) Wi-Fi; it turns on "evil"
    1: [{ f: 0, s: lookUpTown(0, { rate: 0.0025 }) }, { f: F.evil - 6, dur: 18, s: rolled(lookUpTown(0, { rate: 0.0025 }), 0.04) }],
    // 0 SECONDS: the phone in the kid's hand, bar creeping to 99 %
    2: [{ f: 62, s: room([HERO[0] + 0.05, 1.1, HERO[2] + 1.0], [HERO[0], 1.05, HERO[2]], 62, { fov: 38, rate: 0.002 }) }],
    // "On purpose": the monster grins, close
    3: [{ f: 138, s: monsterCU(138, 0.006, -0.03) }],
    // 1 MINUTE LATER: high wide over the town, red takeover icons pop over every roof; push toward "yours"
    4: [
      { f: 187, s: creep([34, 30, 44], [0, 6, -6], 187, { fov: 46, rate: 0.0016 }) },
      { f: F.yours - 12, dur: 28, s: creep([22, 18, 30], [4, 6, 0], F.yours - 12, { fov: 42, rate: 0.002, roll: 0.03 }) },
    ],
    // the fridge locks itself
    5: [{ f: 327, s: room([R - 0.75, 1.45, 0.7], [R - 2.35, 1.05, -3.0], 327, { punch: 0.006, roll: 0.02 }) }],
    // the vacuum hunts the cat: low, tracking along with them
    6: [{ f: 372, s: (f) => ({ pos: [(catX(f) + vacX(f)) / 2 + 0.3, 0.65, 3.7], look: [(catX(f) + vacX(f)) / 2, 0.32, 0.3], fov: 44, roll: -0.03 }) }],
    // the speaker blasts; punch in on "skip"
    7: [
      { f: 446, s: room([R + 2.25, 1.35, 1.3], [R + 2.25, 1.1, -3.2], 446, { fov: 44, rate: 0.002 }) },
      { f: F.skip - 12, dur: 24, s: room([R + 1.95, 1.45, -0.6], [R + 1.95, 1.4, -3.2], F.skip - 12, { fov: 40, rate: 0.002, roll: 0.035 }) },
    ],
    // 1 HOUR LATER: data streams into the monster from below; close on "cat videos"; it swells on "angrier"
    8: [
      { f: 592, s: creep([-8, 2.2, 12], [0, 17, -40], 592, { fov: 44, rate: 0.0018 }) },
      { f: F.catVideos, cut: true, s: monsterCU(F.catVideos) },
      { f: F.angrier - 4, dur: 18, s: rolled(monsterCU(F.catVideos, 0.006), -0.05) },
    ],
    // 1 DAY LATER: the kid gets the idea
    9: [{ f: 813, s: room([HERO[0] + 0.4, 1.15, HERO[2] + 3.0], [HERO[0], 1.0, HERO[2]], 813, { punch: 0.005 }) }],
    // the microwave, 2.4 GHz sticker and all; it starts humming on "running"
    10: [{ f: 858, s: room([MICRO[0] - 0.1, 1.25, -1.6], [MICRO[0], 1.1, MICRO[2]], 858, { fov: 38, rate: 0.0018 }) }],
    // "scrambles it": the monster glitches
    11: [{ f: 1012, s: monsterCU(1012, 0.005, 0.03) }],
    // "the entire planet reheats leftovers": the square, every townsperson behind a microwave; then the monster chokes
    12: [
      { f: 1071, s: creep([0, 2.4, 17], [0, 12, -40], 1071, { fov: 48, rate: 0.0018 }) },
      { f: F.chokes - 10, cut: true, s: monsterCU(F.chokes - 10, 0.006, -0.04) },
    ],
    // 1 WEEK LATER: cornered, then the 5 GHz switch; wide on "where microwaves can't touch it"
    13: [
      { f: 1195, s: (f) => dolly([4, MON[1] - 3, -12], [MON[0], MON[1] + 3.5, MON[2]], pushK(f, 1195, 0.0025, 0, 30), { fov: 44 }) }, // monster low in frame: the card sits on top
      { f: 1258, cut: true, s: creep([3, 1.8, 11], [0, 11, -40], 1258, { fov: 46, rate: 0.002 }) },
    ],
    // 1 MONTH LATER (golden): the parent walks to the router; MS for unplug / count / plug back in
    14: [
      { f: 1325, s: room([R - 0.4, 1.6, 4.2], [R + 1.9, 1.0, -0.8], 1325, { fov: 44, rate: 0.0018 }) },
      { f: F.walk1 + 4, cut: true, s: room([R + 1.5, 1.4, 2.9], [R + 2.7, 1.15, -0.15], F.walk1 + 4, { fov: 40, rate: 0.0025 }) },
    ],
    // "It works": the sky over the town, the Wi-Fi friendly again
    15: [{ f: 1508, s: lookUpTown(1508, { fov: 42, rate: 0.002 }) }],
    // the phone asks for the password
    16: [{ f: 1563, s: room([PARENT_ROUTER[0] - 0.05, 1.22, PARENT_ROUTER[2] + 1.0], [PARENT_ROUTER[0], 1.18, PARENT_ROUTER[2]], 1563, { fov: 38, rate: 0.002 }) }],
    // "Nobody remembers it": the family, blank, holding still, slow creep to the end
    17: [{ f: 1641, s: room([R + 1.55, 1.3, 5.0], [R + 1.62, 0.95, 0.2], 1641, { fov: 44, rate: 0.0015 }) }],
    // 1 YEAR LATER: back to the square, all calm; slow push on "Well, almost"
    18: [
      { f: 1694, s: lookUpTown(1694, { fov: 44, rate: 0.0016 }) },
      { f: F.almost - 10, dur: 24, s: rolled(lookUpTown(1694, { fov: 44, rate: 0.0016 }), -0.035) },
    ],
    // "Every video still buffers right at the best part": the phone in a hand in the square
    19: [{ f: 1772, s: room([HERO[0] + 0.05, 1.1, HERO[2] + 1.0], [HERO[0], 1.05, HERO[2]], 1772, { fov: 38, rate: 0.002 }) }],
    // "On purpose.": the monster, friendly... then not. Punch in on the word, hold to the end
    20: [
      { f: 1840, s: monsterCU(1840) },
      { f: F.onPurpose2 - 2, dur: 20, s: rolled(monsterCU(1840, 0.006), 0.04) },
    ],
  },
  dof: [
    { f: 0, cInf: 0 },
    { f: 62, cInf: 16 }, // phone insert: town far behind, very soft
    { f: 138, cInf: 8, focus: () => MON_HEAD },
    { f: 187, cInf: 0 },
    { f: 327, cInf: 11, focus: () => [FRIDGE[0] + 0.3, 1.3, FRIDGE[2]] },
    { f: 372, cInf: 12, focus: (f) => [catX(f), 0.3, 0.3] },
    { f: 446, cInf: 11, focus: () => [PARENT_SPEAKER[0] + 0.5, 1.4, PARENT_SPEAKER[2]] },
    { f: 592, cInf: 0 },
    { f: F.catVideos, cInf: 8, focus: () => MON_HEAD },
    { f: 813, cInf: 12, focus: () => [HERO[0], 1.1, HERO[2]] },
    { f: 858, cInf: 14, focus: () => [MICRO[0], 1.07, MICRO[2]] },
    { f: 1012, cInf: 8, focus: () => MON_HEAD },
    { f: 1071, cInf: 0 },
    { f: F.chokes - 10, cInf: 8, focus: () => MON_HEAD },
    { f: 1258, cInf: 0 },
    { f: 1325, cInf: 6, focus: () => [R + 2.4, 1.2, 0] },
    { f: F.walk1 + 4, cInf: 11, focus: () => [ROUTER[0], 1.0, ROUTER[2]] },
    { f: 1508, cInf: 0 },
    { f: 1563, cInf: 15 },
    { f: 1641, cInf: 8, focus: () => [R + 1.9, 1.2, 0.2] },
    { f: 1694, cInf: 0 },
    { f: 1772, cInf: 16 },
    { f: 1840, cInf: 8, focus: () => MON_HEAD },
  ],
  foreground: [
    // a pot plant in the corner of the speaker shot and the final family shot
    { a: 450, b: 592, kit: "plant_bushDetailed", pos: [R + 1.0, 0, -1.1], s: 0.7, yaw: 0.3 },
  ],
};
export const C = compileStory(story);

// ---------------- on-screen timestamp cards ----------------
export const CARDS: Card[] = [
  { f: 62, text: "0 SECONDS" },
  { f: 187, text: "1 MINUTE LATER" },
  { f: 592, text: "1 HOUR LATER" },
  { f: 813, text: "1 DAY LATER" },
  { f: 1195, text: "1 WEEK LATER" },
  { f: 1329, text: "1 MONTH LATER" },
  { f: 1694, text: "1 YEAR LATER" },
];
export { clamp01 };
